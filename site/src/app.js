/* Drivora — interactions navigateur : devises, filtres, réservation WhatsApp, suivi des demandes. */
(() => {
  const P = window.PAGE, L = window.Core.T[P.lang];
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } }, del(k) { try { localStorage.removeItem(k); } catch (e) { /* idem */ } } };
  const [SB_URL, SB_KEY] = P.sb;
  const sb = (path, opt = {}) => fetch(`${SB_URL}/rest/v1/${path}`, { ...opt, headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
  const fmtNum = (n) => Number(n).toLocaleString(L.locale, { maximumFractionDigits: 0 });
  const localDate = (plus = 0) => { const d = new Date(); d.setDate(d.getDate() + plus); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  store.set('dv_lang', P.lang);

  // ---------- Devises ----------
  let rates = P.rates || {}, cur = store.get('dv_cur') || '';
  const convert = (a, from, to) => (rates[from] && rates[to] ? (a / rates[from]) * rates[to] : null);
  const show = (a, from) => { const v = cur && cur !== from ? convert(a, from, cur) : null; return v == null ? `${from} ${fmtNum(a)}` : `≈ ${cur} ${fmtNum(v < 20 ? Math.round(v * 10) / 10 : v)}`; };
  function applyCurrency(scope = document) {
    $$('.pr', scope).forEach((e) => { e.textContent = show(+e.dataset.a, e.dataset.c); });
    const note = $('#curNote'); if (note) note.hidden = !cur || cur === P.cur;
  }
  const sel = $('#curSel');
  if (sel) {
    if (cur && [...sel.options].some((o) => o.value === cur || o.text === cur)) sel.value = cur; else cur = '';
    sel.addEventListener('change', () => { cur = sel.value; cur ? store.set('dv_cur', cur) : store.del('dv_cur'); applyCurrency(); updateSummary && updateSummary(); });
  }
  applyCurrency();

  // ---------- WhatsApp + suivi des demandes ----------
  let waNumbers = {};
  const waHref = (code, text) => (waNumbers[code] ? `https://wa.me/${waNumbers[code]}?text=${encodeURIComponent(text)}` : null);
  function refreshWa(scope = document) { $$('a[data-wa]', scope).forEach((a) => { const h = waHref(a.dataset.wa, a.dataset.text); if (h) a.href = h; }); }
  function setWa(a, text, extra) { a.dataset.text = text; if (extra) a.dataset.lead = JSON.stringify({ ...JSON.parse(a.dataset.lead || '{}'), ...extra }); a.href = waHref(a.dataset.wa, text) || `${a.href.split('?')[0]}?text=${encodeURIComponent(text)}`; }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-wa]'); if (!a) return;
    let lead = {}; try { lead = JSON.parse(a.dataset.lead || '{}'); } catch (err) { /* attribut absent */ }
    const body = { lang: P.lang, page: location.pathname, message: (a.dataset.text || '').slice(0, 1000), source: lead.source || 'link', car_id: lead.car_id || null, city_slug: lead.city_slug || null, name: lead.name || null, phone: lead.phone || null, date_from: lead.date_from || null, date_to: lead.date_to || null, days: lead.days || null, est_total: lead.est_total || null, currency: lead.currency || null };
    sb('leads', { method: 'POST', body: JSON.stringify(body), keepalive: true, headers: { Prefer: 'return=minimal' } }).catch(() => {});
  });
  // Numéros et taux à jour depuis l'administration
  Promise.all([sb('countries?select=code,whatsapp').then((r) => r.json()), sb('settings?select=key,value&key=eq.rates').then((r) => r.json())]).then(([cs, st]) => {
    if (Array.isArray(cs)) { cs.forEach((c) => { if (c.whatsapp) waNumbers[c.code] = c.whatsapp; }); refreshWa(); }
    if (Array.isArray(st) && st[0]) { rates = st[0].value; applyCurrency(); }
  }).catch(() => {});

  // ---------- Menus, cookies ----------
  $('#burger')?.addEventListener('click', () => $('#nav').classList.toggle('open'));
  if (matchMedia('(max-width:560px)').matches) document.querySelectorAll('.seo-d').forEach((d) => d.removeAttribute('open'));
  document.addEventListener('click', (e) => $$('details.dd[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }));
  const ck = $('#cookie');
  if (ck && !store.get('dv_cookie')) ck.hidden = false;
  $$('[data-cookie]').forEach((b) => b.addEventListener('click', () => { store.set('dv_cookie', b.dataset.cookie); ck.hidden = true; }));
  $('#resetCookies')?.addEventListener('click', () => { store.del('dv_cookie'); ck.hidden = false; });

  // ---------- Recherche d'accueil ----------
  const dates = { get from() { return sessionGet('dv_from') || localDate(1); }, get to() { return sessionGet('dv_to') || localDate(4); } };
  function sessionGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sessionSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* idem */ } }
  const sf = $('#searchForm');
  if (sf) {
    $('#s-from').value = dates.from; $('#s-to').value = dates.to; $('#s-from').min = localDate();
    sf.addEventListener('submit', (e) => {
      e.preventDefault();
      sessionSet('dv_from', $('#s-from').value); sessionSet('dv_to', $('#s-to').value);
      const o = $('#s-city').selectedOptions[0], cat = $('#s-cat').value;
      location.href = cat ? o.dataset.cat.replace('__', cat) : o.value;
    });
  }
  // Suggestion du pays selon le fuseau horaire (page d'accueil générale)
  if (P.type === 'home') {
    const TZ = { 'Asia/Dubai': 'ae', 'Asia/Riyadh': 'sa', 'Asia/Muscat': 'om', 'Africa/Casablanca': 'ma' };
    let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { /* non pris en charge */ }
    const code = TZ[tz], link = code && $(`.dd-menu.wide a.cm-t[href*="/"]`) && $$('.dd-menu.wide a.cm-t')[['ae', 'sa', 'om', 'ma'].indexOf(code)];
    if (link && code !== 'ae') { const h = $('#geoHint'); const a = document.createElement('a'); a.href = link.href; a.textContent = L.geo_hint.replace('{country}', link.textContent.replace(/^\S+\s/, '')); h.append(a); h.hidden = false; }
  }

  // ---------- Liste avec filtres ----------
  const box = $('#listing');
  if (box) {
    const cfg = JSON.parse(box.dataset.cfg);
    const state = { ...cfg.fixed, period: cfg.period, sort: cfg.sort, limit: 24 };
    let core = null, loading = null;
    const load = () => loading || (loading = (async () => {
      const base = await fetch('/data/base.json').then((r) => r.json());
      let cars;
      try {
        const cities = cfg.scope.city ? [cfg.scope.city] : base.cities.filter((c) => c.country_code === cfg.scope.country).map((c) => c.slug);
        const r = await sb(`cars?select=*&active=eq.true&city_slug=in.(${cities.join(',')})&limit=2000`);
        if (!r.ok) throw new Error(r.status); cars = await r.json();
      } catch (e) { cars = await fetch(`/data/cars-${P.country}.json`).then((r) => r.json()); if (cfg.scope.city) cars = cars.filter((c) => c.city_slug === cfg.scope.city); }
      const [co, st] = await Promise.all([sb('countries?select=*').then((r) => r.json()).catch(() => null), null]);
      core = window.Core.create({ countries: Array.isArray(co) ? co : base.countries, cities: base.cities, cars, settings: base.settings, photos: base.photos });
    })());
    const sorters = { reco: (a, b) => (b.featured - a.featured) || a.price_day - b.price_day, asc: (a, b) => a.price_day - b.price_day, desc: (a, b) => b.price_day - a.price_day, month: (a, b) => a.price_month - b.price_month };
    async function draw() {
      await load();
      const s = state, pk = `price_${s.period}`;
      let list = core.cars.filter((c) => (!s.city || c.city_slug === s.city) && (!s.cat || c.category === s.cat) && (!s.make || c.make === s.make) && (!s.gear || c.transmission === s.gear) && (!s.seats || c.seats >= +s.seats) && (!s.fuel || c.fuel === s.fuel) && (!s.nodep || +c.deposit === 0) && (!s.delivery || (c.perks || []).includes('delivery')) && (!s.q || `${c.make} ${c.model}`.toLowerCase().includes(s.q.toLowerCase())) && (!s.min || c[pk] >= +s.min) && (!s.max || c[pk] <= +s.max));
      list.sort(sorters[s.sort] || sorters.reco);
      const grid = $('#grid');
      grid.innerHTML = list.slice(0, s.limit).map((c) => core.card(P.lang, c, s.period)).join('');
      $('#count').textContent = L.cars_n.replace('{n}', list.length);
      $('#more').hidden = list.length <= s.limit; $('#moreBtn').textContent = L.more.replace('{n}', list.length - s.limit);
      $('#empty').hidden = list.length > 0;
      applyCurrency(grid); refreshWa(grid);
    }
    $$('[data-f]', box).forEach((el) => el.addEventListener(el.type === 'search' ? 'input' : 'change', () => { state[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; state.limit = 24; draw(); }));
    $$('[data-period]', box).forEach((b) => b.addEventListener('click', () => { state.period = b.dataset.period; $$('[data-period]', box).forEach((x) => x.classList.toggle('on', x === b)); draw(); }));
    $('#moreBtn').addEventListener('click', () => { state.limit += 24; draw(); });
    $('#f-reset').addEventListener('click', () => { $$('[data-f]', box).forEach((el) => { if (el.type === 'checkbox') el.checked = false; else if (el.id !== 'f-sort') el.value = ''; }); Object.keys(state).forEach((k) => { if (!['period', 'sort', 'limit'].includes(k) && !(k in cfg.fixed)) delete state[k]; }); draw(); });
    $('#f-toggle').addEventListener('click', () => $('#filters').classList.toggle('open'));
    draw(); // affiche les prix et disponibilités à jour
  }

  // ---------- Fiche voiture ----------
  var updateSummary = null;
  const carBox = $('#car');
  if (carBox) {
    const c = JSON.parse(carBox.dataset.car), f = $('#bookForm'), wa = $('#bookWa');
    $('#b-from').value = dates.from; $('#b-to').value = dates.to; $('#b-from').min = localDate();
    const row = (k, v, cls = '') => `<div class="${cls}"><span>${k}</span><b>${v}</b></div>`;
    updateSummary = () => {
      const from = $('#b-from').value, to = $('#b-to').value;
      const days = Math.max(1, Math.round((new Date(to) - new Date(from)) / 86400000) || 1);
      const [total, rate] = days >= 28 ? [Math.round(c.month / 30 * days), L.rate_month] : days >= 7 ? [Math.round(c.week / 7 * days), L.rate_week] : [c.day * days, L.rate_day];
      const km = days >= 28 ? Math.round(c.kmm / 30 * days) : c.kmd * days;
      $('#summary').innerHTML = row(L.b_days, L.b_days_v.replace('{n}', days)) + row(L.b_rate, rate) + row(L.b_km, `${fmtNum(km)} km`) + row(L.b_dep, c.dep ? show(c.dep, c.cur) : L.b_none) + row(L.b_total, show(total, c.cur), 'tot');
      const B = L.wa_book, name = $('#b-name').value.trim(), phone = $('#b-phone').value.trim();
      const lines = [B[0], '', `${B[1]} : ${c.name}${c.color ? ` (${c.color})` : ''} — ${c.ref}`, `${B[2]} : ${c.city} — ${$('#b-place').value}`, `${B[3]} : ${from} → ${to} (${L.b_days_v.replace('{n}', days)})`, `${B[4]} : ${c.cur} ${fmtNum(total)} (${rate})`];
      if (name) lines.push(`${B[5]} : ${name}`); if (phone) lines.push(`${B[6]} : ${phone}`);
      lines.push('', B[7]);
      setWa(wa, lines.join('\n'), { name: name || null, phone: phone || null, date_from: from || null, date_to: to || null, days, est_total: total, currency: c.cur });
      sessionSet('dv_from', from); sessionSet('dv_to', to);
    };
    f.addEventListener('input', updateSummary); f.addEventListener('change', updateSummary); updateSummary();
    f.addEventListener('submit', (e) => { e.preventDefault(); wa.click(); });
  }

  // ---------- Formulaires partenaire et contact ----------
  function liveForm(formSel, linkSel, build) {
    const f = $(formSel), a = $(linkSel); if (!f) return;
    const u = () => { const d = Object.fromEntries(new FormData(f)); setWa(a, build(d), { name: d.name || d.contact || d.agency || null }); };
    f.addEventListener('input', u); f.addEventListener('change', u); u();
    f.addEventListener('submit', (e) => { e.preventDefault(); a.click(); });
  }
  liveForm('#partnerForm', '#partnerWa', (d) => { const B = L.wa_partner; return [B[0], `${B[1]} : ${d.agency || '-'}`, `${B[2]} : ${d.city}`, `${B[3]} : ${d.fleet || '-'}`, `${B[4]} : ${d.cats || '-'}`, `${B[5]} : ${d.contact || '-'}`].join('\n'); });
  liveForm('#contactForm', '#contactWa', (d) => `${L.wa_question}\n${d.name || ''} (${d.city})\n${d.msg || ''}`);
})();
