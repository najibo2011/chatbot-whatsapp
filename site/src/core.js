/* Drivora — moteur de rendu partagé entre le build (Node) et le navigateur. */
(function (root) {
  const I18N = typeof module !== 'undefined' && module.exports ? require('./i18n.js') : root.I18N;
  const { T, LEGAL, LANGS } = I18N;
  const CATS = ['economy', 'suv', 'luxury', 'sports', 'convertible', 'electric', 'van'];
  const CAT_BG = { economy: '#E6EFEA', suv: '#ECE5D8', luxury: '#1B2436', sports: '#FFE0D6', convertible: '#DFE9F5', electric: '#DDF2E6', van: '#ECE4F3' };
  const CURRENCIES = ['USD', 'EUR', 'GBP', 'AED', 'SAR', 'OMR', 'MAD'];
  const PAGES = ['how-it-works', 'partners', 'faq', 'contact', 'about', 'legal', 'terms', 'privacy', 'cookies', 'credits'];
  const REGION = { ae: 'AE', sa: 'SA', om: 'OM', ma: 'MA' };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slugify = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));

  function create(D, opts) {
    opts = opts || {};
    const BASE = (opts.base || '').replace(/\/$/, '');
    const today = opts.today || new Date().toISOString().slice(0, 10);
    const countries = D.countries.filter((c) => c.active !== false).sort((a, b) => a.sort - b.sort);
    const cityList = D.cities.filter((c) => c.active !== false).sort((a, b) => a.sort - b.sort);
    countries.forEach((c) => (c.cities = cityList.filter((ci) => ci.country_code === c.code)));
    const countryBy = Object.fromEntries(countries.map((c) => [c.code, c]));
    const cityBy = Object.fromEntries(cityList.map((c) => [c.slug, c]));
    const cars = D.cars.filter((c) => c.active !== false && cityBy[c.city_slug]);
    cars.forEach((c) => (c.country = cityBy[c.city_slug].country_code));
    const carBy = Object.fromEntries(cars.map((c) => [c.id, c]));
    const S = D.settings || {};
    const company = S.company || {};
    const defCountry = (S.site && S.site.defaultCountry) || 'ae';
    const photos = D.photos || {};
    const photoOf = (c) => (c.photo_url ? { file: c.photo_url } : photos[slugify(`${c.make} ${c.model}`)] || null);
    const media = (c, eager) => { const ph = photoOf(c); return ph ? `<img src="${esc(ph.file)}" alt="${esc(`${c.make} ${c.model}`)}"${ph.w ? ` width="${ph.w}" height="${ph.h}"` : ''}${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>` : carSVG(c); };

    const t = (lang, key, v) => fill(T[lang][key], v);
    const nm = (o, lang) => (o.name && (o.name[lang] || o.name.en)) || '';
    const num = (lang, n) => Number(n).toLocaleString(T[lang].locale, { maximumFractionDigits: 0 });
    const money = (lang, a, cur) => `${cur} ${num(lang, a)}`;
    const price = (lang, a, cur) => `<span class="pr" data-a="${a}" data-c="${cur}">${money(lang, a, cur)}</span>`;
    const carName = (c) => `${c.make} ${c.model}`;
    const inCountry = (code) => cars.filter((c) => c.country === code);
    const inCity = (slug) => cars.filter((c) => c.city_slug === slug);
    const minDay = (list) => (list.length ? Math.min(...list.map((c) => +c.price_day)) : 0);
    const minMonth = (list) => (list.length ? Math.min(...list.map((c) => +c.price_month)) : 0);

    // ---------- URLs ----------
    function url(lang, r) {
      const c = r.country ? countryBy[r.country].slug : '';
      const p = {
        home: '', country: `${c}/`, city: `${c}/${r.city}/`, citycat: `${c}/${r.city}/${r.cat}/`,
        car: r.car ? `${countryBy[carBy[r.car].country].slug}/${carBy[r.car].city_slug}/${r.car}/` : '',
        cat: `${c}/c/${r.cat}/`, brand: `${c}/brand/${slugify(r.make || '')}/`, cars: `${c}/cars/`, monthly: `${c}/monthly/`, brands: `${c}/brands/`, page: `${r.page}/`,
      }[r.type];
      return `/${lang}/${p}`;
    }
    const abs = (lang, r) => BASE + url(lang, r);
    const waNum = (code) => (countryBy[code] && countryBy[code].whatsapp) || countryBy[defCountry].whatsapp;
    const waHref = (code, text) => `https://wa.me/${waNum(code)}?text=${encodeURIComponent(text)}`;
    const waAttrs = (code, text, lead) => `href="${esc(waHref(code, text))}" target="_blank" rel="noopener" data-wa="${code}" data-text="${esc(text)}"${lead ? ` data-lead="${esc(JSON.stringify(lead))}"` : ''}`;

    // ---------- Illustration ----------
    const BODIES = {
      sedan: ['M22 112Q22 92 48 88L112 81Q142 52 177 48L250 48Q284 50 310 79L362 87Q384 91 384 109L384 118Q384 125 377 125L28 125Q22 125 22 118Z', 'M128 81Q152 58 180 56L246 56Q272 58 294 81Z'],
      hatch: ['M28 113Q28 92 52 88L108 81Q138 50 172 46L282 46Q302 48 316 76L350 88Q372 93 372 111L372 119Q372 125 365 125L34 125Q28 125 28 119Z', 'M124 81Q148 56 175 54L280 54Q296 56 306 80Z'],
      suv: ['M20 114L20 94Q22 81 46 78L98 73Q124 40 154 36L318 36Q342 38 354 70L374 78Q388 84 388 104L388 119Q388 125 381 125L27 125Q20 125 20 119Z', 'M112 73Q134 45 158 44L314 44Q333 46 343 72Z'],
      offroad: ['M24 116L24 78Q24 70 34 68L92 66L118 36Q122 32 130 32L330 32Q342 32 346 42L356 66L376 70Q388 73 388 90L388 119Q388 125 381 125L30 125Q24 125 24 119Z', 'M106 66L128 40L222 40L222 66Z M232 40L336 40L346 66L232 66Z'],
      coupe: ['M18 112Q20 97 52 91L136 82Q176 56 214 54L252 56Q302 64 338 85L372 91Q388 95 388 110L388 119Q388 125 381 125L25 125Q18 125 18 119Z', 'M150 82Q182 62 214 61L248 62Q284 68 310 84Z'],
      convertible: ['M18 112Q20 97 52 91L150 86L176 84L330 86L372 92Q388 96 388 110L388 119Q388 125 381 125L25 125Q18 125 18 119Z', 'M150 86L182 62L188 63L166 86Z'],
      van: ['M22 119L22 58Q24 36 52 34L332 32Q352 32 362 58L380 82Q390 88 390 104L390 119Q390 125 383 125L28 125Q22 125 22 119Z', 'M44 46L44 76L118 76L118 44Z M128 44L128 76L210 76L210 44Z M220 44L220 76L300 76L300 42Z M310 42L310 76L366 80L350 50Q344 42 330 42Z'],
    };
    function carSVG(c, o) {
      const B = BODIES[c.body] || BODIES.sedan;
      const col = (o && o.color) || c.color_hex || '#C8CCD2';
      const wheel = (x) => `<circle cx="${x}" cy="124" r="25" fill="#11151C"/><circle cx="${x}" cy="124" r="14" fill="#C9CED6"/><circle cx="${x}" cy="124" r="5" fill="#11151C"/>`;
      return `<svg viewBox="0 0 400 165" role="img" aria-label="${esc(carName(c))}"><ellipse cx="203" cy="150" rx="185" ry="9" fill="rgba(0,0,0,.18)"/><g${o && o.flip ? ' transform="translate(400 0) scale(-1 1)"' : ''}><path d="${B[0]}" fill="${col}" stroke="rgba(0,0,0,.22)" stroke-width="1.5"/><path d="${B[1]}" fill="#1E2A3D" opacity=".88"/><rect x="367" y="92" width="14" height="7" rx="3" fill="#FFE9A8"/><rect x="22" y="96" width="10" height="7" rx="3" fill="#E23B2E"/>${wheel(98)}${wheel(310)}</g></svg>`;
    }

    // ---------- Blocs ----------
    function card(lang, c, period) {
      const L = T[lang], ci = cityBy[c.city_slug];
      const tag = +c.deposit === 0 ? `<span class="card-tag hot">${L.nodeposit_tag}</span>` : (c.featured ? `<span class="card-tag">${L.featured_tag}</span>` : '');
      const msg = t(lang, 'wa_car', { name: carName(c), ref: c.ref, city: nm(ci, lang), price: money(lang, c.price_day, c.currency) });
      const u = url(lang, { type: 'car', car: c.id });
      const pc = (k, a) => `<div class="${period === k ? 'main' : ''}"><b>${price(lang, a, c.currency)}</b><small>${L['per_' + k]}</small></div>`;
      return `<article class="card"><a class="card-media" href="${u}" style="background:${CAT_BG[c.category]}">${tag}${media(c)}</a><div class="card-body">
<div class="card-title"><h3><a href="${u}">${esc(carName(c))}</a></h3><small>${L.cat[c.category]}${photoOf(c) ? '' : ' · ' + (L.color[c.color] || '')} · ${esc(nm(ci, lang))}</small></div>
<div class="specs"><span>${t(lang, 'seats', { n: c.seats })}</span><span>${L.gear[c.transmission]}</span><span>${t(lang, 'bags', { n: c.bags })}</span><span>${L.fuel[c.fuel]}</span></div>
<div class="prices">${pc('day', c.price_day)}${pc('week', c.price_week)}${pc('month', c.price_month)}</div>
<div class="perks">${(c.perks || []).slice(0, 3).map((p) => `<span>${L.perk[p] || ''}</span>`).join('')}<span>${t(lang, 'km_day', { n: c.km_day })}</span></div>
<div class="card-actions"><a class="btn ghost" href="${u}">${L.details}</a><a class="btn btn-wa" ${waAttrs(c.country, msg, { source: 'card', car_id: c.id, city_slug: c.city_slug })}>${L.whatsapp}</a></div></div></article>`;
    }
    const faqHTML = (items) => `<div class="faq">${items.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`;
    const ctaBand = (lang, code) => `<div class="cta-band"><div><h2>${T[lang].cta_h}</h2><p>${T[lang].cta_p}</p></div><a class="btn lg" ${waAttrs(code, T[lang].wa_help, { source: 'cta' })}>${T[lang].cta_b}</a></div>`;
    const crumbs = (lang, items) => `<nav class="crumbs" aria-label="breadcrumb">${items.map(([label, u]) => (u ? `<a href="${u}">${esc(label)}</a>` : `<span>${esc(label)}</span>`)).join(' / ')}</nav>`;
    function topMakes(list, n) {
      const m = {}; list.forEach((c) => (m[c.make] = (m[c.make] || 0) + 1));
      return Object.entries(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
    }
    function picks(list) {
      const seen = new Set(), out = [], pools = {};
      [...list].sort((a, b) => b.price_day - a.price_day).forEach((c) => (pools[c.category] = pools[c.category] || []).push(c));
      if (pools.economy) pools.economy.reverse();
      for (const k of ['luxury', 'sports', 'suv', 'economy', 'luxury', 'sports', 'suv', 'economy', 'van', 'electric', 'convertible']) {
        const c = (pools[k] || []).find((x) => !seen.has(x.model)); if (c) { seen.add(c.model); out.push(c); } if (out.length === 8) break;
      }
      return out;
    }
    function searchBox(lang, selCity) {
      const L = T[lang];
      return `<form class="search" id="searchForm"><label><span>${L.s_city}</span><select name="city" id="s-city">${countries.map((co) => `<optgroup label="${esc(nm(co, lang))}">${co.cities.map((ci) => `<option value="${url(lang, { type: 'city', country: co.code, city: ci.slug })}" data-cat="${url(lang, { type: 'citycat', country: co.code, city: ci.slug, cat: '__' })}"${selCity === ci.slug ? ' selected' : ''}>${esc(nm(ci, lang))}</option>`).join('')}</optgroup>`).join('')}</select></label>
<label><span>${L.s_from}</span><input type="date" name="from" id="s-from"></label><label><span>${L.s_to}</span><input type="date" name="to" id="s-to"></label>
<label><span>${L.s_cat}</span><select name="cat" id="s-cat"><option value="">${L.s_all}</option>${CATS.map((k) => `<option value="${k}">${L.cat[k]}</option>`).join('')}</select></label><button class="btn lg" type="submit">${L.s_go}</button></form>`;
    }
    function factsTable(lang, ci, list) {
      const L = T[lang], cur = list[0].currency;
      const rows = CATS.map((k) => [k, list.filter((c) => c.category === k)]).filter(([, l]) => l.length);
      return `<section class="sec facts"><div class="wrap"><h2>${t(lang, 'facts_h', { city: nm(ci, lang) })}</h2><div class="scroll"><table><thead><tr><th>${L.facts_cat}</th><th>${L.facts_day}</th><th>${L.facts_month}</th><th>${L.facts_n}</th></tr></thead><tbody>${rows.map(([k, l]) => `<tr><td><a href="${url(lang, { type: 'citycat', country: ci.country_code, city: ci.slug, cat: k })}">${L.cat[k]}</a></td><td>${price(lang, minDay(l), cur)}</td><td>${price(lang, minMonth(l), cur)}</td><td>${l.length}</td></tr>`).join('')}</tbody></table></div><p class="muted small">${t(lang, 'facts_note', { date: today })}</p></div></section>`;
    }
    function cityFaq(lang, ci, list) {
      const cur = list[0].currency, m = (k) => { const l = list.filter((c) => c.category === k); return l.length ? money(lang, minDay(l), cur) : '—'; };
      const v = { city: nm(ci, lang), min: money(lang, minDay(list), cur), suv: m('suv'), lux: m('luxury'), month: money(lang, minMonth(list), cur), nodep: list.filter((c) => +c.deposit === 0).length, areas: (ci.areas || []).join(', ') };
      return T[lang].cfaq.map(([q, a]) => [fill(q, v), fill(a, v)]);
    }

    // ---------- Vues ----------
    function listing(lang, o) {
      const L = T[lang], list = o.list, cur = list.length ? list[0].currency : '';
      const sorted = [...list].sort(o.monthly ? (a, b) => a.price_month - b.price_month : (a, b) => (b.featured - a.featured) || a.price_day - b.price_day);
      const period = o.monthly ? 'month' : 'day';
      const opt = (v, l) => `<option value="${esc(v)}">${esc(l)}</option>`;
      const makes = [...new Set(list.map((c) => c.make))].sort();
      const citiesIn = [...new Set(list.map((c) => c.city_slug))];
      const cfg = { scope: o.scope, fixed: o.fixed || {}, period, sort: o.monthly ? 'month' : 'reco' };
      return `<section class="wrap page-head">${o.crumbs}<h1>${esc(o.title)}</h1><p class="lead-p">${esc(o.sub)}</p></section>
<section class="wrap listing" id="listing" data-cfg="${esc(JSON.stringify(cfg))}"><aside class="filters" id="filters">
${citiesIn.length > 1 ? `<div><h4>${L.f_city}</h4><select id="f-city" data-f="city"><option value="">${L.f_all_cities}</option>${citiesIn.map((s) => opt(s, nm(cityBy[s], lang))).join('')}</select></div>` : ''}
<div><h4>${L.f_search}</h4><input type="search" id="f-q" data-f="q" placeholder="${L.f_search_ph}"></div>
${o.fixed && o.fixed.cat ? '' : `<div><h4>${L.f_cat}</h4><select id="f-cat" data-f="cat"><option value="">${L.s_all}</option>${CATS.filter((k) => list.some((c) => c.category === k)).map((k) => opt(k, L.cat[k])).join('')}</select></div>`}
${o.fixed && o.fixed.make ? '' : `<div><h4>${L.f_make}</h4><select id="f-make" data-f="make"><option value="">${L.f_all_makes}</option>${makes.map((m) => opt(m, m)).join('')}</select></div>`}
<div><h4>${L.f_price} (${cur})</h4><div class="row2"><input type="number" id="f-min" data-f="min" placeholder="${L.f_min}"><input type="number" id="f-max" data-f="max" placeholder="${L.f_max}"></div></div>
<div><h4>${L.f_gear}</h4><select id="f-gear" data-f="gear"><option value="">${L.f_any}</option>${opt('auto', L.gear.auto)}${opt('manual', L.gear.manual)}</select></div>
<div><h4>${L.f_seats}</h4><select id="f-seats" data-f="seats"><option value="">${L.f_any}</option>${[4, 5, 7, 9].map((s) => opt(s, t(lang, 'f_seats_n', { n: s }))).join('')}</select></div>
<div><h4>${L.f_fuel}</h4><select id="f-fuel" data-f="fuel"><option value="">${L.f_any}</option>${[...new Set(list.map((c) => c.fuel))].map((f) => opt(f, L.fuel[f])).join('')}</select></div>
<div><h4>${L.f_opts}</h4><label class="check"><input type="checkbox" id="f-nodep" data-f="nodep"> ${L.perk.nodeposit}</label><label class="check"><input type="checkbox" id="f-delivery" data-f="delivery"> ${L.perk.delivery}</label></div>
<button class="btn ghost sm" type="button" id="f-reset">${L.f_reset}</button></aside>
<div><div class="toolbar"><div class="tb-l"><button class="btn dark sm filter-toggle" type="button" id="f-toggle">${L.filters}</button><b id="count">${t(lang, 'cars_n', { n: list.length })}</b></div>
<div class="tb-r"><div class="period" id="period">${['day', 'week', 'month'].map((k) => `<button type="button" data-period="${k}" class="${period === k ? 'on' : ''}">${L[k]}</button>`).join('')}</div>
<select id="f-sort" data-f="sort" aria-label="sort">${[['reco', L.sort_reco], ['asc', L.sort_asc], ['desc', L.sort_desc], ['month', L.sort_month]].map(([v, l]) => `<option value="${v}"${cfg.sort === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div></div>
<div class="grid" id="grid">${sorted.slice(0, 24).map((c) => card(lang, c, period)).join('')}</div>
<div class="more" id="more"${sorted.length > 24 ? '' : ' hidden'}><button class="btn dark" type="button" id="moreBtn">${t(lang, 'more', { n: Math.max(0, sorted.length - 24) })}</button></div>
<div class="empty" id="empty" hidden><h3>${L.empty_h}</h3><p>${L.empty_p}</p><a class="btn btn-wa" ${waAttrs(o.country, L.wa_help, { source: 'empty' })}>${L.empty_b}</a></div></div></section>
${o.after || ''}<section class="wrap">${ctaBand(lang, o.country)}</section>`;
    }

    function viewHome(lang, code, global) {
      const L = T[lang], co = countryBy[code], list = inCountry(code), cur = co.currency;
      const hero = list.find((c) => c.category === 'sports') || list[0];
      const nCities = cityList.length;
      const lead = global ? t(lang, 'hero_lead_global', { n: num(lang, cars.length) }) : t(lang, 'hero_lead', { n: num(lang, list.length), cities: co.cities.slice(0, 3).map((c) => nm(c, lang)).join(', '), price: money(lang, minDay(list), cur) });
      const dest = global ? cityList : co.cities;
      return `<section class="hero"><div class="wrap hero-in"><div><span class="eyebrow">${L.hero_eyebrow}${global ? '' : ' · ' + esc(nm(co, lang))}</span><h1>${L.hero_h1}</h1><p class="lead">${lead}</p>
<div class="hero-btns"><a class="btn lg" href="${url(lang, { type: 'cars', country: code })}">${L.hero_cta}</a><a class="btn btn-wa lg" ${waAttrs(code, t(lang, 'wa_general', { country: nm(co, lang) }), { source: 'hero' })}>${L.book_wa}</a></div>
<div class="stats"><div><b>${num(lang, global ? cars.length : list.length)}</b><span>${L.stat_cars}</span></div><div><b>${global ? nCities : co.cities.length}</b><span>${global ? t(lang, 'stat_cities', { n: nCities, c: countries.length }) : L.s_city}</span></div><div><b>0</b><span>${L.stat_fee}</span></div></div></div>
<div class="hero-car">${hero ? carSVG(hero, { color: '#FF5A36' }) : ''}</div></div></section>
<div class="wrap">${searchBox(lang, co.cities[0] && co.cities[0].slug)}<div id="geoHint" hidden></div></div>
<section class="sec"><div class="wrap"><div class="sec-head"><h2>${L.h_cats}</h2><p>${L.h_cats_p}</p></div><div class="cats">${CATS.filter((k) => list.some((c) => c.category === k)).map((k, i) => { const l = list.filter((c) => c.category === k); return `<a class="cat${k === 'luxury' ? ' dark' : ''}${i === 3 ? ' coral' : ''}" href="${url(lang, { type: 'cat', country: code, cat: k })}"><div><h3>${L.cat[k]}</h3><small>${L.from} ${price(lang, minDay(l), cur)} ${L.per_day} · ${t(lang, 'cars_n', { n: l.length })}</small></div><div class="cat-car">${carSVG(l[0])}</div></a>`; }).join('')}</div></div></section>
<section class="sec pt0"><div class="wrap"><div class="sec-head"><h2>${t(lang, 'h_featured', { country: nm(co, lang) })}</h2><a class="btn ghost" href="${url(lang, { type: 'cars', country: code })}">${L.see_all}</a></div><div class="grid hscroll">${picks(list).map((c) => card(lang, c, 'day')).join('')}</div></div></section>
<section class="sec dark-sec"><div class="wrap"><div class="sec-head"><h2>${L.h_how}</h2><p>${L.h_how_p}</p></div><ol class="steps">${L.steps.map(([a, b]) => `<li class="step"><h3>${a}</h3><p>${b}</p></li>`).join('')}</ol><div class="why">${L.why.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div></div></section>
<section class="sec"><div class="wrap"><div class="sec-head"><h2>${L.h_dest}</h2></div><div class="cities">${dest.map((ci) => { const l = inCity(ci.slug); return l.length ? `<a class="city" href="${url(lang, { type: 'city', country: ci.country_code, city: ci.slug })}"><div><b>${esc(nm(ci, lang))}</b><small>${t(lang, 'cars_n', { n: l.length })} · ${L.from} ${price(lang, minDay(l), l[0].currency)}</small></div><span class="fl">${countryBy[ci.country_code].flag || ''}</span></a>` : ''; }).join('')}</div></div></section>
<section class="sec pt0"><div class="wrap"><div class="sec-head"><h2>${L.h_brands}</h2><a class="btn ghost" href="${url(lang, { type: 'brands', country: code })}">${L.all_brands}</a></div><div class="brands">${topMakes(list, 12).map(([m, n]) => `<a class="brand" href="${url(lang, { type: 'brand', country: code, make: m })}">${esc(m)}<small>${t(lang, 'cars_n', { n })}</small></a>`).join('')}</div></div></section>
<section class="sec pt0"><div class="wrap two"><div><h2>${L.h_faq}</h2><p class="muted">${L.faq_p}</p><a class="btn btn-wa" ${waAttrs(code, L.wa_question, { source: 'faq' })}>${L.ask}</a></div>${faqHTML(L.faq.slice(0, 6))}</div></section>
<section class="wrap">${ctaBand(lang, code)}</section>
<section class="sec"><div class="wrap"><details class="seo-d" open><summary><h3>${L.popular}</h3></summary><div class="seo">${(global ? cityList : co.cities).map((ci) => `<a href="${url(lang, { type: 'city', country: ci.country_code, city: ci.slug })}">${t(lang, 'l_title_city', { city: nm(ci, lang) })}</a>` + ['luxury', 'suv', 'economy'].filter((k) => inCity(ci.slug).some((c) => c.category === k)).map((k) => `<a href="${url(lang, { type: 'citycat', country: ci.country_code, city: ci.slug, cat: k })}">${t(lang, 'l_title_citycat', { cat: L.catp[k], city: nm(ci, lang) })}</a>`).join('')).join('')}</div></details></div></section>`;
    }

    function viewCar(lang, c) {
      const L = T[lang], ci = cityBy[c.city_slug], co = countryBy[c.country], cur = c.currency;
      const similar = inCity(c.city_slug).filter((x) => x.category === c.category && x.id !== c.id).slice(0, 4);
      const specs = [[L.sp_make, c.make], [L.sp_model, c.model], [L.sp_cat, L.cat[c.category]], [L.sp_engine, c.engine], [L.sp_hp, t(lang, 'sp_hp_v', { n: c.hp })], [L.sp_fuel, L.fuel[c.fuel]], [L.sp_gear, L.gear[c.transmission]], [L.sp_seats, c.seats], [L.sp_doors, c.doors], [L.sp_bags, c.bags], [L.sp_color, L.color[c.color]], [L.sp_pickup, c.pickup]].filter(([k]) => !(k === L.sp_color && photoOf(c)));
      const age = ['luxury', 'sports'].includes(c.category) ? 25 : 21;
      const data = { id: c.id, ref: c.ref, name: carName(c), color: photoOf(c) ? '' : L.color[c.color], city: nm(ci, lang), city_slug: c.city_slug, country: c.country, cur, day: +c.price_day, week: +c.price_week, month: +c.price_month, kmd: c.km_day, kmm: c.km_month, dep: +c.deposit };
      return `<section class="wrap page-head">${crumbs(lang, [[L.home, url(lang, { type: 'home' })], [nm(co, lang), url(lang, { type: 'country', country: co.code })], [nm(ci, lang), url(lang, { type: 'city', country: co.code, city: ci.slug })], [L.cat[c.category], url(lang, { type: 'citycat', country: co.code, city: ci.slug, cat: c.category })], [carName(c)]])}
<h1>${esc(carName(c))}</h1><p class="lead-p">${L.cat[c.category]} · ${esc(nm(ci, lang))} · ${L.ref} ${c.ref}</p><div class="perks">${(c.perks || []).map((p) => `<span>${L.perk[p] || ''}</span>`).join('')}</div></section>
<section class="wrap detail" id="car" data-car="${esc(JSON.stringify(data))}"><div>
<div class="gallery${photoOf(c) ? ' has-photo' : ''}" style="background:${CAT_BG[c.category]}">${media(c, true)}</div>${photoOf(c) && photoOf(c).author ? `<p class="muted small credit">${L.photo_note} <a href="${url(lang, { type: 'page', page: 'credits' })}">${L.p_credits}</a></p>` : ''}
<div class="panel"><h2>${L.specs}</h2><dl class="spec-table">${specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>
<div class="panel"><h2>${L.terms_h}</h2><div class="prices big"><div class="main"><b>${price(lang, c.price_day, cur)}</b><small>${L.per_day}</small></div><div><b>${price(lang, c.price_week, cur)}</b><small>${L.per_week}</small></div><div><b>${price(lang, c.price_month, cur)}</b><small>${L.per_month}</small></div></div>
<ul class="list-check"><li>${t(lang, 'tc_km', { d: c.km_day, m: num(lang, c.km_month) })}</li><li>${t(lang, 'tc_extra', { p: price(lang, c.extra_km, cur) })}</li><li>${+c.deposit ? t(lang, 'tc_dep', { p: price(lang, c.deposit, cur) }) : L.tc_nodep}</li><li>${t(lang, 'tc_min', { n: c.min_days })}</li><li>${t(lang, 'tc_age', { n: age })}</li><li>${L.tc_ins}</li><li>${L.tc_pay}</li></ul></div>
<div class="panel"><h2>${L.docs_h}</h2><div class="two"><div><b>${L.docs_res}</b><ul class="list-check"><li>${L.docs_res_1}</li><li>${L.docs_res_2}</li></ul></div><div><b>${L.docs_tour}</b><ul class="list-check"><li>${L.docs_tour_1}</li><li>${L.docs_tour_2}</li></ul></div></div></div></div>
<aside class="book"><div class="panel"><div class="muted small">${L.b_from}</div><div class="big-price">${price(lang, c.price_day, cur)} <small>${L.per_day}</small></div>
<form id="bookForm"><div class="row2"><div class="field"><label for="b-from">${L.b_start}</label><input type="date" id="b-from" name="from" required></div><div class="field"><label for="b-to">${L.b_end}</label><input type="date" id="b-to" name="to" required></div></div>
<div class="field"><label for="b-place">${L.b_place}</label><select id="b-place" name="place"><option>${L.b_deliver}</option>${(ci.areas || []).map((a) => `<option>${esc(a)}</option>`).join('')}</select></div>
<div class="row2"><div class="field"><label for="b-name">${L.b_name}</label><input id="b-name" name="name" autocomplete="name"></div><div class="field"><label for="b-phone">${L.b_phone}</label><input id="b-phone" name="phone" autocomplete="tel" inputmode="tel"></div></div>
<div class="summary" id="summary"></div><a class="btn btn-wa lg full" id="bookWa" ${waAttrs(c.country, t(lang, 'wa_car', { name: carName(c), ref: c.ref, city: nm(ci, lang), price: money(lang, c.price_day, cur) }), { source: 'book', car_id: c.id, city_slug: c.city_slug })}>${L.book_wa}</a><p class="muted small center">${L.b_note}</p></form></div>
<div class="panel verified"><b>${L.verified_h}</b><span class="muted small">${L.verified_p}</span></div></aside></section>
<div class="mbar"><div><small>${L.b_from}</small><b>${price(lang, c.price_day, cur)} <i>${L.per_day}</i></b></div><a class="btn btn-wa" href="#bookForm">${L.book_wa}</a></div>
${similar.length ? `<section class="wrap sec pt0"><div class="sec-head"><h2>${t(lang, 'similar', { city: nm(ci, lang) })}</h2><a class="btn ghost" href="${url(lang, { type: 'citycat', country: co.code, city: ci.slug, cat: c.category })}">${L.see_all}</a></div><div class="grid hscroll">${similar.map((s) => card(lang, s, 'day')).join('')}</div></section>` : ''}`;
    }

    const pageWrap = (lang, title, body, eyebrow) => `<section class="wrap page-head">${crumbs(lang, [[T[lang].home, url(lang, { type: 'home' })], [title]])}${eyebrow ? `<span class="eyebrow">${eyebrow}</span>` : ''}<h1>${esc(title)}</h1></section><section class="wrap prose">${body}</section>`;
    function viewPage(lang, page) {
      const L = T[lang], code = defCountry;
      const cityOpts = cityList.map((ci) => `<option>${esc(nm(ci, lang))}</option>`).join('');
      if (page === 'how-it-works') return pageWrap(lang, L.p_how, `<p class="big-p">${L.p_how_lead}</p><ol class="steps light">${L.steps.map(([a, b]) => `<li class="step"><h3>${a}</h3><p>${b}</p></li>`).join('')}</ol><h2>${L.p_how_why}</h2><ul class="list-check">${L.p_how_list.map((x) => `<li>${x}</li>`).join('')}</ul><h2>${L.p_how_pay}</h2><p>${L.p_how_pay_p}</p><p><a class="btn btn-wa lg" ${waAttrs(code, L.wa_help, { source: 'how' })}>${L.book_wa}</a></p>`);
      if (page === 'partners') return pageWrap(lang, L.p_partner, `<p class="big-p">${L.p_partner_lead}</p><div class="why light">${L.p_partner_why.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div><div class="panel"><h2>${L.pf_h}</h2><form id="partnerForm" data-labels="${esc(JSON.stringify(L.wa_partner))}"><div class="two"><div class="field"><label for="p-agency">${L.pf_agency}</label><input id="p-agency" name="agency"></div><div class="field"><label for="p-city">${L.pf_city}</label><select id="p-city" name="city">${cityOpts}</select></div></div><div class="two"><div class="field"><label for="p-fleet">${L.pf_fleet}</label><input id="p-fleet" name="fleet" type="number" min="1"></div><div class="field"><label for="p-contact">${L.pf_contact}</label><input id="p-contact" name="contact"></div></div><div class="field"><label for="p-cats">${L.pf_cats}</label><input id="p-cats" name="cats"></div><a class="btn btn-wa lg" id="partnerWa" ${waAttrs(code, L.wa_partner[0], { source: 'partner' })}>${L.pf_send}</a></form></div>`);
      if (page === 'faq') return pageWrap(lang, L.p_faq, `${faqHTML(L.faq)}<p><a class="btn btn-wa" ${waAttrs(code, L.wa_question, { source: 'faq' })}>${L.ask}</a></p>`);
      if (page === 'contact') return pageWrap(lang, L.p_contact, `<div class="two"><div class="panel"><h2>${L.c_wa_h}</h2><p class="muted">${L.c_wa_p}</p><div class="wa-list">${countries.map((c) => `<a class="btn btn-wa sm" ${waAttrs(c.code, t(lang, 'wa_general', { country: nm(c, lang) }), { source: 'contact' })}>${esc(nm(c, lang))}</a>`).join('')}</div></div><div class="panel"><h2>${L.c_company}</h2><p><b>${esc(company.name)}</b><br>${esc(company.address)}<br>${esc(company.registration)}</p><p>${L.c_email} : ${esc(company.email)}<br>${L.c_phone} : <span dir="ltr">${esc(company.phone)}</span></p></div></div><div class="panel"><h2>${L.c_form}</h2><form id="contactForm"><div class="two"><div class="field"><label for="c-name">${L.b_name}</label><input id="c-name" name="name"></div><div class="field"><label for="c-city">${L.s_city}</label><select id="c-city" name="city">${cityOpts}</select></div></div><div class="field"><label for="c-msg">${L.c_msg}</label><textarea id="c-msg" name="msg" rows="4"></textarea></div><a class="btn btn-wa" id="contactWa" ${waAttrs(code, L.wa_question, { source: 'contact' })}>${L.c_send}</a></form></div>`);
      if (page === 'about') return pageWrap(lang, L.p_about, `<p class="big-p">${L.about_1}</p><p>${t(lang, 'about_2', { c: countries.length, n: cityList.length })}</p><div class="cities c2">${countries.map((c) => `<a class="city" href="${url(lang, { type: 'country', country: c.code })}"><div><b>${esc(nm(c, lang))}</b><small>${c.cities.map((x) => esc(nm(x, lang))).join(' · ')}</small></div><span class="fl">${c.flag || ''}</span></a>`).join('')}</div>`);
      if (page === 'credits') return pageWrap(lang, L.p_credits, `<p>${L.credits_p}</p><div class="scroll"><table class="credits"><tbody>${Object.values(photos).sort((a, b) => a.title.localeCompare(b.title)).map((ph) => `<tr><td>${esc(ph.title)}</td><td>${esc(ph.author)}</td><td>${ph.licenseUrl ? `<a href="${esc(ph.licenseUrl)}" rel="nofollow noopener" target="_blank">${esc(ph.license)}</a>` : esc(ph.license)}</td><td><a href="${esc(ph.source)}" rel="nofollow noopener" target="_blank">Wikimedia Commons</a></td></tr>`).join('')}</tbody></table></div>`, L.legal_eyebrow);
      const key = { legal: 'p_legal', terms: 'p_terms', privacy: 'p_privacy', cookies: 'p_cookies' }[page];
      const body = LEGAL[lang][page].map(([h, p]) => `<h2>${esc(h)}</h2><p>${esc(fill(p, company))}</p>`).join('') + (page === 'cookies' ? `<p><button class="btn ghost" type="button" id="resetCookies">${L.ck_reset}</button></p>` : '');
      return pageWrap(lang, L[key], body, L.legal_eyebrow);
    }

    // ---------- Méta + données structurées ----------
    const org = () => ({ '@type': 'Organization', '@id': BASE + '/#org', name: 'Drivora', url: BASE + '/', logo: BASE + '/assets/logo.png', areaServed: countries.map((c) => nm(c, 'en')), contactPoint: countries.map((c) => ({ '@type': 'ContactPoint', contactType: 'reservations', telephone: '+' + c.whatsapp, areaServed: REGION[c.code], availableLanguage: ['fr', 'en', 'ar'] })) });
    const bcLD = (items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: u ? BASE + u : undefined })) });
    const faqLD = (items) => ({ '@type': 'FAQPage', mainEntity: items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
    const offerLD = (lang, c) => ({ '@type': 'Offer', url: abs(lang, { type: 'car', car: c.id }), price: +c.price_day, priceCurrency: c.currency, availability: 'https://schema.org/InStock', priceSpecification: [['DAY', c.price_day], ['WEEK', c.price_week], ['MON', c.price_month]].map(([u, p]) => ({ '@type': 'UnitPriceSpecification', price: +p, priceCurrency: c.currency, unitCode: u })), seller: { '@id': BASE + '/#org' } });
    const itemsLD = (lang, list) => ({ '@type': 'ItemList', numberOfItems: list.length, itemListElement: list.slice(0, 24).map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(lang, { type: 'car', car: c.id }), name: carName(c) })) });

    function render(lang, r) {
      const L = T[lang];
      let main, title, desc, ld = [], geo = null, code = r.country || defCountry, noindex = false, ogImg = null;
      const co = countryBy[code];
      const H = [L.home, url(lang, { type: 'home' })];
      if (r.type === 'home' || r.type === 'country') {
        const g = r.type === 'home', list = inCountry(code);
        main = viewHome(lang, code, g);
        title = g ? L.m_home_t : t(lang, 'm_country_t', { country: nm(co, lang), price: money(lang, minDay(list), co.currency) });
        desc = g ? L.m_home_d : t(lang, 'hero_lead', { n: list.length, cities: co.cities.slice(0, 3).map((c) => nm(c, lang)).join(', '), price: money(lang, minDay(list), co.currency) });
        ld = [org(), { '@type': 'WebSite', '@id': BASE + '/#site', url: BASE + '/', name: 'Drivora', inLanguage: lang, publisher: { '@id': BASE + '/#org' } }, faqLD(L.faq.slice(0, 6))];
        if (!g) { ld.push(bcLD([H, [nm(co, lang)]])); geo = { region: REGION[code], place: nm(co, lang) }; }
      } else if (r.type === 'city' || r.type === 'citycat') {
        const ci = cityBy[r.city], all = inCity(r.city), list = r.cat ? all.filter((c) => c.category === r.cat) : all;
        const v = { city: nm(ci, lang), n: list.length, price: money(lang, minDay(list), co.currency), areas: (ci.areas || []).slice(0, 4).join(', '), cat: r.cat ? L.catp[r.cat] : '' };
        const cf = cityFaq(lang, ci, all);
        const bc = [H, [nm(co, lang), url(lang, { type: 'country', country: code })], r.cat ? [nm(ci, lang), url(lang, { type: 'city', country: code, city: ci.slug })] : [nm(ci, lang)]]; if (r.cat) bc.push([L.cat[r.cat]]);
        const intro = ci.intro && ci.intro[lang];
        main = listing(lang, { list, country: code, scope: { city: r.city }, fixed: r.cat ? { cat: r.cat } : {}, crumbs: crumbs(lang, bc), title: r.cat ? t(lang, 'l_title_citycat', v) : t(lang, 'l_title_city', v), sub: intro && !r.cat ? intro : t(lang, r.cat ? 'l_sub_generic' : 'l_sub_city', v),
          after: r.cat ? '' : factsTable(lang, ci, all) + `<section class="sec pt0"><div class="wrap narrow"><h2>${L.h_faq}</h2>${faqHTML(cf)}</div></section>` });
        title = t(lang, r.cat ? 'm_citycat_t' : 'm_city_t', v); desc = t(lang, r.cat ? 'm_list_d' : 'm_city_d', v);
        ld = [bcLD(bc), itemsLD(lang, list)]; if (!r.cat) ld.push(faqLD(cf));
        geo = { region: REGION[code], place: nm(ci, lang), lat: ci.lat, lng: ci.lng };
      } else if (['cars', 'monthly', 'cat', 'brand'].includes(r.type)) {
        let list = inCountry(code), tt, fixed = {};
        if (r.type === 'cat') { list = list.filter((c) => c.category === r.cat); fixed = { cat: r.cat }; tt = t(lang, 'l_title_cat', { cat: L.catp[r.cat], country: nm(co, lang) }); }
        else if (r.type === 'brand') { list = list.filter((c) => slugify(c.make) === slugify(r.make)); r.make = list[0] ? list[0].make : r.make; fixed = { make: r.make }; tt = t(lang, 'l_title_brand', { make: r.make, country: nm(co, lang) }); }
        else tt = t(lang, r.type === 'monthly' ? 'l_title_monthly' : 'l_title_country', { country: nm(co, lang) });
        const v = { n: list.length, price: money(lang, r.type === 'monthly' ? minMonth(list) : minDay(list), co.currency) };
        const bc = [H, [nm(co, lang), url(lang, { type: 'country', country: code })], [r.type === 'cat' ? L.cat[r.cat] : r.type === 'brand' ? r.make : r.type === 'monthly' ? L.nav_monthly : L.nav_all]];
        main = listing(lang, { list, country: code, scope: { country: code }, fixed, monthly: r.type === 'monthly', crumbs: crumbs(lang, bc), title: tt, sub: (r.type === 'cat' ? L.catd[r.cat] + ' ' : '') + t(lang, r.type === 'monthly' ? 'l_sub_monthly' : 'l_sub_generic', v) });
        title = `${tt} | Drivora`; desc = t(lang, 'm_list_d', { n: list.length, price: money(lang, minDay(list), co.currency) });
        ld = [bcLD(bc), itemsLD(lang, list)]; geo = { region: REGION[code], place: nm(co, lang) };
      } else if (r.type === 'brands') {
        const list = inCountry(code); title = t(lang, 'p_brands', { country: nm(co, lang) });
        main = pageWrap(lang, title, `<div class="brands auto">${topMakes(list, 99).map(([m, n]) => `<a class="brand" href="${url(lang, { type: 'brand', country: code, make: m })}">${esc(m)}<small>${t(lang, 'cars_n', { n })}</small></a>`).join('')}</div>`);
        desc = t(lang, 'm_list_d', { n: list.length, price: money(lang, minDay(list), co.currency) }); title += ' | Drivora';
      } else if (r.type === 'car') {
        const c = carBy[r.car], ci = cityBy[c.city_slug]; code = c.country;
        const v = { name: carName(c), city: nm(ci, lang), price: money(lang, c.price_day, c.currency), week: money(lang, c.price_week, c.currency), month: money(lang, c.price_month, c.currency), cat: L.cat[c.category], seats: c.seats, gear: L.gear[c.transmission], fuel: L.fuel[c.fuel], dep: +c.deposit ? t(lang, 'tc_dep', { p: money(lang, c.deposit, c.currency) }) + '.' : L.tc_nodep + '.' };
        main = viewCar(lang, c); title = t(lang, 'm_car_t', v); desc = t(lang, 'car_desc', v);
        ld = [bcLD([H, [nm(countryBy[code], lang), url(lang, { type: 'country', country: code })], [nm(ci, lang), url(lang, { type: 'city', country: code, city: ci.slug })], [carName(c)]]),
          { '@type': 'Product', name: carName(c), description: desc, sku: c.ref, category: L.cat[c.category], color: L.color[c.color], brand: { '@type': 'Brand', name: c.make }, image: photoOf(c) ? (/^https?:/.test(photoOf(c).file) ? photoOf(c).file : BASE + photoOf(c).file) : BASE + '/assets/og.png', offers: offerLD(lang, c) }];
        ogImg = photoOf(c) ? (/^https?:/.test(photoOf(c).file) ? photoOf(c).file : BASE + photoOf(c).file) : null;
        geo = { region: REGION[code], place: nm(ci, lang), lat: ci.lat, lng: ci.lng };
      } else if (r.type === 'page') {
        const key = { 'how-it-works': 'p_how', partners: 'p_partner', faq: 'p_faq', contact: 'p_contact', about: 'p_about', legal: 'p_legal', terms: 'p_terms', privacy: 'p_privacy', cookies: 'p_cookies', credits: 'p_credits' }[r.page];
        main = viewPage(lang, r.page); title = `${L[key]} | Drivora`;
        desc = { 'how-it-works': L.p_how_lead, partners: L.p_partner_lead, about: L.about_1 }[r.page] || L.m_home_d;
        if (r.page === 'faq') ld = [faqLD(L.faq)];
      } else { main = pageWrap(lang, L.nf_h, `<p>${L.nf_p}</p><a class="btn" href="${url(lang, { type: 'home' })}">${L.home}</a>`); title = L.nf_h; desc = ''; noindex = true; }
      return { main, title, desc: String(desc).slice(0, 300), ld, geo, code, noindex, ogImg };
    }

    function head(lang, r, m) {
      const canon = abs(lang, r), alt = LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${abs(l, r)}">`).join('') + `<link rel="alternate" hreflang="x-default" href="${abs('en', r)}">`;
      const g = m.geo ? `<meta name="geo.region" content="${m.geo.region}"><meta name="geo.placename" content="${esc(m.geo.place)}">${m.geo.lat ? `<meta name="geo.position" content="${m.geo.lat};${m.geo.lng}"><meta name="ICBM" content="${m.geo.lat}, ${m.geo.lng}">` : ''}` : '';
      const ld = m.ld.length ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': m.ld }).replace(/</g, '\\u003c')}</script>` : '';
      return `<title>${esc(m.title)}</title><meta name="description" content="${esc(m.desc)}">${m.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${canon}">${alt}`}
<meta property="og:type" content="website"><meta property="og:site_name" content="Drivora"><meta property="og:title" content="${esc(m.title)}"><meta property="og:description" content="${esc(m.desc)}"><meta property="og:url" content="${canon}"><meta property="og:locale" content="${T[lang].og}"><meta property="og:image" content="${m.ogImg || BASE + '/assets/og.png'}"><meta name="twitter:card" content="summary_large_image">${g}${ld}`;
    }

    const LOGO = '<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#0B1320"/><path d="M11 28V12h8c6 0 10 3.4 10 8s-4 8-10 8z" fill="none" stroke="#FF5A36" stroke-width="4"/><circle cx="19" cy="20" r="2.6" fill="#F5EFE6"/></svg>';
    function chrome(lang, r, code) {
      const L = T[lang], co = countryBy[code];
      const header = `<a class="skip" href="#main">${L.skip}</a><header class="topbar"><div class="wrap topbar-in"><a href="${url(lang, { type: 'home' })}" class="logo" aria-label="Drivora">${LOGO}<span>Drivora</span></a>
<nav class="nav" id="nav"><a href="${url(lang, { type: 'cars', country: code })}">${L.nav_all}</a>${['luxury', 'sports', 'suv'].map((k) => `<a href="${url(lang, { type: 'cat', country: code, cat: k })}">${L.cat[k]}</a>`).join('')}<a href="${url(lang, { type: 'monthly', country: code })}">${L.nav_monthly}</a><a href="${url(lang, { type: 'page', page: 'how-it-works' })}">${L.nav_how}</a><a href="${url(lang, { type: 'page', page: 'partners' })}">${L.nav_partner}</a></nav>
<div class="top-actions"><details class="dd"><summary aria-label="${L.country}">${co.flag || ''} <span>${esc(nm(co, lang))}</span></summary><div class="dd-menu wide">${countries.map((c) => `<div class="cm"><a class="cm-t" href="${url(lang, { type: 'country', country: c.code })}">${c.flag || ''} ${esc(nm(c, lang))}</a><div>${c.cities.map((ci) => `<a href="${url(lang, { type: 'city', country: c.code, city: ci.slug })}">${esc(nm(ci, lang))}</a>`).join('')}</div></div>`).join('')}</div></details>
<details class="dd"><summary aria-label="${L.language}">${lang.toUpperCase()}</summary><div class="dd-menu">${LANGS.map((l) => `<a href="${url(l, r)}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="true"' : ''}>${T[l].langName}</a>`).join('')}</div></details>
<label class="cur"><span class="sr">${L.currency}</span><select id="curSel" aria-label="${L.currency}"><option value="">${co.currency}</option>${CURRENCIES.filter((c) => c !== co.currency).map((c) => `<option>${c}</option>`).join('')}</select></label>
<button class="burger" id="burger" type="button" aria-label="${L.menu}"><span></span><span></span><span></span></button></div></div></header>`;
      const footer = `<footer class="footer"><div class="wrap footer-grid"><div><a class="logo" href="${url(lang, { type: 'home' })}">${LOGO}<span>Drivora</span></a><p>${t(lang, 'ft_tag', { c: countries.length })}</p><a class="btn btn-wa sm" ${waAttrs(code, t(lang, 'wa_general', { country: nm(co, lang) }), { source: 'footer' })}><span dir="ltr">+${esc(waNum(code))}</span></a></div>
${countries.map((c) => `<div><h4>${c.flag || ''} ${esc(nm(c, lang))}</h4>${c.cities.map((ci) => `<a href="${url(lang, { type: 'city', country: c.code, city: ci.slug })}">${t(lang, 'ft_rent', { city: nm(ci, lang) })}</a>`).join('')}</div>`).join('')}
<div><h4>${L.ft_company}</h4>${[['about', L.p_about], ['how-it-works', L.p_how], ['partners', L.nav_partner], ['faq', L.p_faq], ['contact', L.p_contact]].map(([p, l]) => `<a href="${url(lang, { type: 'page', page: p })}">${l}</a>`).join('')}</div>
<div><h4>${L.ft_legal}</h4>${[['legal', L.p_legal], ['terms', L.p_terms], ['privacy', L.p_privacy], ['cookies', L.p_cookies], ['credits', L.p_credits]].map(([p, l]) => `<a href="${url(lang, { type: 'page', page: p })}">${l}</a>`).join('')}</div></div>
<div class="wrap footer-bottom"><p>© ${today.slice(0, 4)} Drivora — ${esc(company.name)}. ${L.rights}</p><p class="muted">${L.ft_note}</p><p class="muted" id="curNote" hidden>${t(lang, 'approx', { cur: co.currency })}</p></div></footer>
<a class="wa-float" aria-label="WhatsApp" ${waAttrs(code, t(lang, 'wa_general', { country: nm(co, lang) }), { source: 'float' })}><svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#fff" d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3zm0 23.6c-2 0-4-.6-5.7-1.6l-.4-.2-3.9 1 1-3.8-.3-.4A10.6 10.6 0 1 1 16 26.6zm5.8-7.9c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7 0a8.7 8.7 0 0 1-4.3-3.8c-.3-.6.3-.5 1-1.7.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.6 3.6 0 0 0-1.1 2.7 6.3 6.3 0 0 0 1.3 3.3c.2.2 2.3 3.6 5.6 5 2.1.9 2.9 1 4 .8.6-.1 1.9-.8 2.2-1.5s.3-1.4.2-1.5-.3-.2-.6-.3z"/></svg></a>
<div class="cookie" id="cookie" hidden><p>${L.ck_text} <a href="${url(lang, { type: 'page', page: 'cookies' })}">${L.ck_more}</a></p><div><button class="btn ghost sm" type="button" data-cookie="no">${L.ck_no}</button><button class="btn sm" type="button" data-cookie="yes">${L.ck_yes}</button></div></div>`;
      return { header, footer };
    }

    function routes() {
      const out = [{ type: 'home' }];
      countries.forEach((co) => {
        const list = inCountry(co.code); if (!list.length) return;
        out.push({ type: 'country', country: co.code }, { type: 'cars', country: co.code }, { type: 'monthly', country: co.code }, { type: 'brands', country: co.code });
        CATS.filter((k) => list.some((c) => c.category === k)).forEach((k) => out.push({ type: 'cat', country: co.code, cat: k }));
        [...new Set(list.map((c) => c.make))].forEach((m) => out.push({ type: 'brand', country: co.code, make: m }));
        co.cities.forEach((ci) => {
          const l = inCity(ci.slug); if (!l.length) return;
          out.push({ type: 'city', country: co.code, city: ci.slug });
          CATS.filter((k) => l.some((c) => c.category === k)).forEach((k) => out.push({ type: 'citycat', country: co.code, city: ci.slug, cat: k }));
        });
      });
      cars.forEach((c) => out.push({ type: 'car', car: c.id }));
      PAGES.forEach((p) => out.push({ type: 'page', page: p }));
      return out;
    }

    return { render, head, chrome, routes, url, abs, card, money, t, nm, countries, cityList, cars, carBy, cityBy, countryBy, slugify, settings: S, waNum };
  }

  const Core = { create, LANGS, CATS, CURRENCIES, T, esc, fill };
  if (typeof module !== 'undefined' && module.exports) module.exports = Core; else root.Core = Core;
})(typeof globalThis !== 'undefined' ? globalThis : this);
