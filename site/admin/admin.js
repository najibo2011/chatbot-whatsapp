/* Drivora — administration. Toutes les écritures passent par Supabase (RLS : table admins). */
(() => {
  const CFG = window.ADMIN_CFG;
  const db = window.supabase.createClient(CFG.url, CFG.key);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const view = $('#view'), dlg = $('#dlg');
  const CATS = { economy: 'Économique', suv: 'SUV & 4x4', luxury: 'Luxe', sports: 'Sport', convertible: 'Cabriolet', electric: 'Électrique', van: 'Van' };
  const BODIES = ['sedan', 'hatch', 'suv', 'offroad', 'coupe', 'convertible', 'van'];
  const FUELS = { petrol: 'Essence', diesel: 'Diesel', hybrid: 'Hybride', electric: 'Électrique' };
  const COLORS = { white: ['Blanc', '#F4F4F2'], black: ['Noir', '#16181D'], grey: ['Gris', '#8C9198'], silver: ['Argent', '#C8CCD2'], blue: ['Bleu', '#2A55A8'], red: ['Rouge', '#C62F2F'], green: ['Vert', '#2F6B4F'], yellow: ['Jaune', '#F2C230'], orange: ['Orange', '#F07A2B'], beige: ['Beige', '#D7C3A0'] };
  const PERKS = { delivery: 'Livraison gratuite', insurance: 'Assurance incluse', nodeposit: 'Sans caution', unlimited: 'Km illimité possible', payondelivery: 'Paiement à la livraison', babyseat: 'Siège bébé', extradriver: 'Conducteur additionnel', today: 'Disponible aujourd\'hui' };
  const STATUS = { new: 'Nouvelle', contacted: 'Contactée', confirmed: 'Confirmée', completed: 'Terminée', cancelled: 'Annulée' };
  const SOURCES = { card: 'Carte voiture', book: 'Fiche voiture', hero: 'Accueil', cta: 'Bandeau', float: 'Bouton flottant', footer: 'Pied de page', faq: 'FAQ', contact: 'Contact', partner: 'Partenaire', empty: 'Aucun résultat', how: 'Comment ça marche', link: 'Lien' };
  const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const fmt = (n) => (n == null || n === '' ? '—' : Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 0 }));
  const when = (s) => new Date(s).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const opts = (o, sel, empty) => (empty != null ? `<option value="">${esc(empty)}</option>` : '') + Object.entries(o).map(([k, v]) => `<option value="${esc(k)}"${String(sel) === String(k) ? ' selected' : ''}>${esc(Array.isArray(v) ? v[0] : v)}</option>`).join('');

  function toast(msg, err) { const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg; document.body.append(t); setTimeout(() => t.remove(), err ? 6000 : 2600); }
  async function q(promise) { const { data, error } = await promise; if (error) { toast(error.message, true); throw error; } return data; }

  // ---------- État ----------
  const S = { countries: [], cities: [], cars: [], agencies: [], leads: [], settings: {}, links: {}, tab: 'dashboard', f: {} };
  const cityName = (s) => { const c = S.cities.find((x) => x.slug === s); return c ? c.name.fr : s || '—'; };
  const cityOpts = (sel, empty) => (empty != null ? `<option value="">${empty}</option>` : '') + S.countries.map((co) => `<optgroup label="${esc(co.name.fr)}">${S.cities.filter((c) => c.country_code === co.code).map((c) => `<option value="${c.slug}"${sel === c.slug ? ' selected' : ''}>${esc(c.name.fr)}</option>`).join('')}</optgroup>`).join('');
  const agencyOpts = (sel) => `<option value="">— Aucune —</option>` + S.agencies.map((a) => `<option value="${a.id}"${sel === a.id ? ' selected' : ''}>${esc(a.name)} (${esc(cityName(a.city_slug))})</option>`).join('');
  const curOf = (citySlug) => { const c = S.cities.find((x) => x.slug === citySlug); const co = c && S.countries.find((x) => x.code === c.country_code); return co ? co.currency : ''; };

  async function loadAll() {
    const [countries, cities, agencies, leads, settings, links] = await Promise.all([
      q(db.from('countries').select('*').order('sort')), q(db.from('cities').select('*').order('sort')), q(db.from('agencies').select('*').order('name')),
      q(db.from('leads').select('*').order('created_at', { ascending: false }).limit(1000)), q(db.from('settings').select('*')), q(db.from('car_agency').select('*')),
    ]);
    const cars = [];
    for (let from = 0; ; from += 1000) { const page = await q(db.from('cars').select('*').order('id').range(from, from + 999)); cars.push(...page); if (page.length < 1000) break; }
    Object.assign(S, { countries, cities, agencies, leads, cars, settings: Object.fromEntries(settings.map((s) => [s.key, s.value])), links: Object.fromEntries(links.map((l) => [l.car_id, l])) });
    badge();
  }
  function badge() { const n = S.leads.filter((l) => l.status === 'new').length; const b = $('#newBadge'); b.hidden = !n; b.textContent = n; }

  // ---------- Connexion ----------
  async function start() {
    const { data } = await db.auth.getSession();
    if (!data.session) { $('#login').hidden = false; $('#app').hidden = true; return; }
    const ok = await db.rpc('is_admin');
    if (ok.error || !ok.data) { await db.auth.signOut(); $('#login').hidden = false; $('#lg-msg').textContent = 'Ce compte n\'a pas accès à l\'administration.'; return; }
    $('#login').hidden = true; $('#app').hidden = false; $('#who').textContent = data.session.user.email;
    view.innerHTML = '<p class="muted">Chargement…</p>';
    await loadAll(); show(S.tab);
  }
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault(); $('#lg-msg').textContent = 'Connexion…';
    const { error } = await db.auth.signInWithPassword({ email: $('#lg-email').value.trim(), password: $('#lg-pass').value });
    if (error) { $('#lg-msg').textContent = 'E-mail ou mot de passe incorrect.'; return; }
    $('#lg-pass').value = ''; $('#lg-msg').textContent = ''; start();
  });
  $('#logout').addEventListener('click', async () => { await db.auth.signOut(); location.reload(); });
  $('#viewSite').addEventListener('click', () => { const a = document.createElement('a'); a.href = '/fr/'; a.target = '_blank'; a.rel = 'noopener'; a.click(); });
  $$('.side [data-tab]').forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
  function show(tab) { S.tab = tab; $$('.side [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab)); VIEWS[tab](); }

  // ---------- Fenêtre d'édition ----------
  function openDialog(title, body, onSave, onDelete) {
    dlg.innerHTML = `<form method="dialog" id="dlgForm"><h2>${esc(title)}</h2>${body}<div class="dlg-foot"><div>${onDelete ? '<button class="btn bad" type="button" id="dlgDel">Supprimer</button>' : ''}</div><div style="display:flex;gap:8px"><button class="btn ghost" type="button" id="dlgCancel">Annuler</button>${onSave ? '<button class="btn" type="submit">Enregistrer</button>' : ''}</div></div></form>`;
    $('#dlgCancel').onclick = () => dlg.close();
    if (onDelete) { let armed = false; $('#dlgDel').onclick = async (e) => { if (!armed) { armed = true; e.target.textContent = 'Confirmer la suppression'; return; } await onDelete(); dlg.close(); }; }
    $('#dlgForm').onsubmit = async (e) => { e.preventDefault(); if (!onSave) return; const fd = new FormData(e.target); const d = {}; for (const [k, v] of fd.entries()) { if (k.endsWith('[]')) (d[k.slice(0, -2)] = d[k.slice(0, -2)] || []).push(v); else d[k] = v; } $$('input[type=checkbox][data-bool]', e.target).forEach((c) => (d[c.name] = c.checked)); try { await onSave(d); dlg.close(); } catch (err) { /* message déjà affiché */ } };
    dlg.showModal();
  }
  const fld = (label, name, val, type = 'text', extra = '') => `<label>${label}<input name="${name}" id="d-${name}" type="${type}" value="${esc(val ?? '')}" ${extra}></label>`;
  const numOrNull = (v) => (v === '' || v == null ? null : Number(v));

  // ---------- Tableau de bord ----------
  function dashboard() {
    const now = Date.now(), within = (d) => S.leads.filter((l) => now - new Date(l.created_at) < d * 864e5);
    const done = S.leads.filter((l) => l.status === 'completed' && l.final_amount);
    const comm = {}; done.forEach((l) => { comm[l.currency || '?'] = (comm[l.currency || '?'] || 0) + l.final_amount * (l.commission_pct ?? 20) / 100; });
    const pipe = {}; S.leads.filter((l) => l.status === 'confirmed').forEach((l) => { const a = l.final_amount || l.est_total; if (a) pipe[l.currency || '?'] = (pipe[l.currency || '?'] || 0) + a * (l.commission_pct ?? 20) / 100; });
    const money = (o) => Object.entries(o).map(([c, v]) => `${c} ${fmt(v)}`).join(' · ') || '—';
    const count = (key, labels) => { const m = {}; within(30).forEach((l) => { const k = key(l) || '—'; m[k] = (m[k] || 0) + 1; }); const max = Math.max(1, ...Object.values(m)); return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `<div><span>${esc(labels ? labels(k) : k)}</span><i style="width:${n / max * 100}%"></i><b>${n}</b></div>`).join('') || '<p class="muted small">Aucune demande pour le moment.</p>'; };
    view.innerHTML = `<div class="head"><div><h1>Tableau de bord</h1><p class="muted">Demandes WhatsApp enregistrées par le site et commissions.</p></div></div>
<div class="tiles"><div class="tile"><b>${within(1).length}</b><span>demandes sur 24 h</span></div><div class="tile"><b>${within(7).length}</b><span>demandes sur 7 jours</span></div><div class="tile"><b>${S.leads.filter((l) => l.status === 'new').length}</b><span>à traiter</span></div><div class="tile"><b>${S.leads.filter((l) => l.status === 'confirmed').length}</b><span>réservations confirmées</span></div><div class="tile"><b>${S.cars.filter((c) => c.active).length}</b><span>voitures en ligne sur ${S.cars.length}</span></div><div class="tile"><b>${S.agencies.filter((a) => a.active).length}</b><span>agences actives</span></div></div>
<div class="tiles"><div class="tile"><b style="font-size:1.2rem">${money(comm)}</b><span>commission acquise (locations terminées)</span></div><div class="tile"><b style="font-size:1.2rem">${money(pipe)}</b><span>commission attendue (réservations confirmées)</span></div></div>
<div class="grid"><div class="panel"><h2>Demandes par ville, 30 jours</h2><div class="bars">${count((l) => l.city_slug, cityName)}</div></div><div class="panel"><h2>Demandes par origine, 30 jours</h2><div class="bars">${count((l) => l.source, (k) => SOURCES[k] || k)}</div></div><div class="panel"><h2>Demandes par langue, 30 jours</h2><div class="bars">${count((l) => l.lang)}</div></div></div>
<div class="panel"><h2>Dernières demandes</h2>${leadTable(S.leads.slice(0, 8))}</div>`;
    bindLeadRows();
  }

  // ---------- Demandes ----------
  function leadTable(rows) {
    if (!rows.length) return '<p class="muted">Aucune demande.</p>';
    return `<div class="scroll"><table><thead><tr><th>Date</th><th>Statut</th><th>Voiture</th><th>Ville</th><th>Client</th><th>Dates</th><th>Total estimé</th><th>Origine</th><th></th></tr></thead><tbody>${rows.map((l) => { const car = S.cars.find((c) => c.id === l.car_id); return `<tr><td>${when(l.created_at)}</td><td><span class="pill ${esc(l.status)}">${STATUS[l.status] || esc(l.status)}</span></td><td>${car ? esc(`${car.make} ${car.model}`) + `<br><span class="muted small">${esc(car.ref)}</span>` : '—'}</td><td>${esc(cityName(l.city_slug))}</td><td>${esc(l.name || '—')}${l.phone ? `<br><span class="muted small">${esc(l.phone)}</span>` : ''}</td><td>${l.date_from ? `${esc(l.date_from)} → ${esc(l.date_to)}` : '—'}</td><td class="num">${l.est_total ? `${esc(l.currency)} ${fmt(l.est_total)}` : '—'}</td><td>${esc(SOURCES[l.source] || l.source || '')} · ${esc(l.lang || '')}</td><td><button class="btn ghost sm" data-lead="${l.id}">Ouvrir</button></td></tr>`; }).join('')}</tbody></table></div>`;
  }
  function bindLeadRows() { $$('[data-lead]', view).forEach((b) => (b.onclick = () => editLead(S.leads.find((l) => l.id === b.dataset.lead)))); }
  function leads() {
    const f = S.f.leads || (S.f.leads = { status: '', q: '' });
    const rows = S.leads.filter((l) => (!f.status || l.status === f.status) && (!f.q || JSON.stringify([l.name, l.phone, l.message, l.car_id]).toLowerCase().includes(f.q.toLowerCase())));
    view.innerHTML = `<div class="head"><div><h1>Demandes</h1><p class="muted">Chaque clic sur un bouton WhatsApp du site crée une demande. Attribuez une agence, puis saisissez le montant final pour calculer la commission.</p></div><button class="btn ghost" id="expLeads">Exporter en CSV</button></div>
<div class="bar"><select id="lf-status">${opts(STATUS, f.status, 'Tous les statuts')}</select><input id="lf-q" type="search" placeholder="Nom, téléphone, voiture…" value="${esc(f.q)}"><span class="muted">${rows.length} demande(s)</span></div><div class="panel">${leadTable(rows.slice(0, 300))}</div>`;
    $('#lf-status').onchange = (e) => { f.status = e.target.value; leads(); };
    $('#lf-q').onchange = (e) => { f.q = e.target.value; leads(); };
    $('#expLeads').onclick = () => download('demandes.csv', toCSV(rows, ['created_at', 'status', 'car_id', 'city_slug', 'name', 'phone', 'date_from', 'date_to', 'days', 'est_total', 'currency', 'final_amount', 'commission_pct', 'source', 'lang', 'notes']));
    bindLeadRows();
  }
  function editLead(l) {
    const car = S.cars.find((c) => c.id === l.car_id), sug = S.links[l.car_id];
    const comm = l.final_amount ? `${l.currency || ''} ${fmt(l.final_amount * (l.commission_pct ?? 20) / 100)}` : '—';
    openDialog('Demande du ' + when(l.created_at), `<p class="muted small">${car ? esc(`${car.make} ${car.model} — ${car.ref} — ${cityName(car.city_slug)}`) : 'Demande générale'} · page ${esc(l.page || '')}</p>
<div class="panel" style="background:#FBF8F3;white-space:pre-wrap;margin:0">${esc(l.message || '')}</div>
<div class="grid"><label>Statut<select name="status">${opts(STATUS, l.status)}</select></label>${fld('Nom du client', 'name', l.name)}${fld('Téléphone', 'phone', l.phone)}
<label>Agence attribuée<select name="agency_id">${agencyOpts(l.agency_id || (sug && sug.agency_id))}</select></label>${fld(`Montant final (${esc(l.currency || 'devise locale')})`, 'final_amount', l.final_amount, 'number', 'step="any" min="0"')}${fld('Commission %', 'commission_pct', l.commission_pct ?? 20, 'number', 'step="any" min="0" max="100"')}
${fld('Devise', 'currency', l.currency || (car ? car.currency : ''))}<label class="wide">Notes internes<textarea name="notes" rows="3">${esc(l.notes || '')}</textarea></label></div>
<p class="small">Commission calculée : <b>${comm}</b>${l.phone ? ` · <a href="https://wa.me/${esc(l.phone.replace(/\D/g, ''))}" target="_blank" rel="noopener">Écrire au client sur WhatsApp</a>` : ''}</p>`,
    async (d) => {
      const patch = { status: d.status, name: d.name || null, phone: d.phone || null, agency_id: d.agency_id || null, final_amount: numOrNull(d.final_amount), commission_pct: numOrNull(d.commission_pct), currency: d.currency || null, notes: d.notes || null };
      await q(db.from('leads').update(patch).eq('id', l.id)); Object.assign(l, patch); badge(); toast('Demande enregistrée'); show(S.tab);
    }, async () => { await q(db.from('leads').delete().eq('id', l.id)); S.leads = S.leads.filter((x) => x.id !== l.id); badge(); show(S.tab); });
  }

  // ---------- Voitures ----------
  function carFilter() { const f = S.f.cars || (S.f.cars = { q: '', city: '', cat: '', state: '' }); return S.cars.filter((c) => (!f.city || c.city_slug === f.city) && (!f.cat || c.category === f.cat) && (!f.state || (f.state === 'on' ? c.active : f.state === 'off' ? !c.active : c.featured)) && (!f.q || `${c.make} ${c.model} ${c.ref}`.toLowerCase().includes(f.q.toLowerCase()))); }
  function cars() {
    const f = S.f.cars || (S.f.cars = { q: '', city: '', cat: '', state: '' }), rows = carFilter();
    view.innerHTML = `<div class="head"><div><h1>Voitures</h1><p class="muted">${S.cars.length} annonces. Les prix modifiés ici s'affichent aussitôt dans les listes du site.</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" id="impCars">Importer un CSV</button><button class="btn ghost" id="expCars">Exporter en CSV</button><button class="btn" id="addCar">Ajouter une voiture</button></div></div>
<div class="bar"><input id="cf-q" type="search" placeholder="Marque, modèle, référence" value="${esc(f.q)}"><select id="cf-city">${cityOpts(f.city, 'Toutes les villes')}</select><select id="cf-cat">${opts(CATS, f.cat, 'Toutes les catégories')}</select><select id="cf-state">${opts({ on: 'En ligne', off: 'Hors ligne', feat: 'Mises en avant' }, f.state, 'Tous les états')}</select><span class="muted">${rows.length} résultat(s)</span><button class="btn ghost sm" id="bulk">Modifier les prix de ces ${rows.length} voitures</button></div>
<div class="panel"><div class="scroll"><table><thead><tr><th>Réf.</th><th>Voiture</th><th>Ville</th><th>Catégorie</th><th>Jour</th><th>Semaine</th><th>Mois</th><th>Caution</th><th>Agence</th><th>En ligne</th><th>En avant</th><th></th></tr></thead><tbody>${rows.slice(0, 200).map((c) => { const ag = S.links[c.id] && S.agencies.find((a) => a.id === S.links[c.id].agency_id); return `<tr><td>${esc(c.ref)}</td><td><b>${esc(c.make)} ${esc(c.model)}</b><br><span class="muted small">${esc((COLORS[c.color] || [c.color])[0])} · ${esc(FUELS[c.fuel] || c.fuel)}</span></td><td>${esc(cityName(c.city_slug))}</td><td>${esc(CATS[c.category] || c.category)}</td><td class="num">${esc(c.currency)} ${fmt(c.price_day)}</td><td class="num">${fmt(c.price_week)}</td><td class="num">${fmt(c.price_month)}</td><td class="num">${fmt(c.deposit)}</td><td>${ag ? esc(ag.name) : '<span class="muted">—</span>'}</td><td><input type="checkbox" data-tg="active" data-id="${esc(c.id)}"${c.active ? ' checked' : ''} aria-label="En ligne"></td><td><input type="checkbox" data-tg="featured" data-id="${esc(c.id)}"${c.featured ? ' checked' : ''} aria-label="En avant"></td><td><button class="btn ghost sm" data-car="${esc(c.id)}">Modifier</button></td></tr>`; }).join('')}</tbody></table></div>${rows.length > 200 ? `<p class="muted small">200 premières lignes affichées. Affinez avec les filtres.</p>` : ''}</div>`;
    const upd = (k, id) => (e) => { f[k] = e.target.value; cars(); };
    $('#cf-q').onchange = upd('q'); $('#cf-city').onchange = upd('city'); $('#cf-cat').onchange = upd('cat'); $('#cf-state').onchange = upd('state');
    $$('[data-tg]', view).forEach((c) => (c.onchange = async () => { const car = S.cars.find((x) => x.id === c.dataset.id); await q(db.from('cars').update({ [c.dataset.tg]: c.checked }).eq('id', car.id)); car[c.dataset.tg] = c.checked; toast('Enregistré'); }));
    $$('[data-car]', view).forEach((b) => (b.onclick = () => editCar(S.cars.find((c) => c.id === b.dataset.car))));
    $('#addCar').onclick = () => editCar(null);
    $('#expCars').onclick = () => download('voitures.csv', toCSV(rows, CAR_COLS));
    $('#impCars').onclick = importCars;
    $('#bulk').onclick = () => bulkPrice(rows);
  }
  const CAR_COLS = ['id', 'ref', 'city_slug', 'make', 'model', 'category', 'body', 'seats', 'doors', 'bags', 'transmission', 'engine', 'hp', 'fuel', 'color', 'currency', 'price_day', 'price_week', 'price_month', 'km_day', 'km_month', 'deposit', 'extra_km', 'min_days', 'perks', 'pickup', 'featured', 'active'];
  function nextRef() { const n = Math.max(0, ...S.cars.map((c) => parseInt(String(c.ref).replace(/\D/g, ''), 10) || 0)) + 1; return `DV-${String(n).padStart(5, '0')}`; }
  function editCar(c) {
    const isNew = !c; c = c || { ref: nextRef(), city_slug: S.cities[0].slug, category: 'economy', body: 'sedan', seats: 5, doors: 4, bags: 2, transmission: 'auto', fuel: 'petrol', color: 'white', km_day: 250, km_month: 4500, deposit: 0, extra_km: 1, min_days: 1, perks: ['insurance'], active: true, featured: false };
    const link = S.links[c.id] || {};
    openDialog(isNew ? 'Nouvelle voiture' : `${c.make} ${c.model} — ${c.ref}`, `<div class="grid">${fld('Marque', 'make', c.make, 'text', 'required')}${fld('Modèle', 'model', c.model, 'text', 'required')}<label>Ville<select name="city_slug">${cityOpts(c.city_slug)}</select></label>
<label>Catégorie<select name="category">${opts(CATS, c.category)}</select></label><label>Carrosserie (illustration)<select name="body">${BODIES.map((b) => `<option${c.body === b ? ' selected' : ''}>${b}</option>`).join('')}</select></label><label>Couleur<select name="color">${opts(COLORS, c.color)}</select></label>
${fld('Prix par jour', 'price_day', c.price_day, 'number', 'required step="any" min="0"')}${fld('Prix par semaine', 'price_week', c.price_week, 'number', 'step="any" min="0" placeholder="auto : jour × 6"')}${fld('Prix par mois', 'price_month', c.price_month, 'number', 'step="any" min="0" placeholder="auto : jour × 17"')}
${fld('Caution', 'deposit', c.deposit, 'number', 'step="any" min="0"')}${fld('Km par jour', 'km_day', c.km_day, 'number')}${fld('Km par mois', 'km_month', c.km_month, 'number')}${fld('Prix du km supplémentaire', 'extra_km', c.extra_km, 'number', 'step="any"')}${fld('Durée minimum (jours)', 'min_days', c.min_days, 'number', 'min="1"')}
<label>Boîte<select name="transmission">${opts({ auto: 'Automatique', manual: 'Manuelle' }, c.transmission)}</select></label><label>Carburant<select name="fuel">${opts(FUELS, c.fuel)}</select></label>${fld('Moteur', 'engine', c.engine)}${fld('Puissance (ch)', 'hp', c.hp, 'number')}${fld('Places', 'seats', c.seats, 'number')}${fld('Portes', 'doors', c.doors, 'number')}${fld('Bagages', 'bags', c.bags, 'number')}${fld('Lieu de retrait', 'pickup', c.pickup)}<label class="wide">Adresse d'une photo (facultatif, remplace la photo du modèle)<input name="photo_url" type="url" value="${esc(c.photo_url || '')}" placeholder="https://…"></label>
<div class="wide"><b class="small">Avantages affichés</b><div style="display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:6px">${Object.entries(PERKS).map(([k, v]) => `<label class="check"><input type="checkbox" name="perks[]" value="${k}"${(c.perks || []).includes(k) ? ' checked' : ''}> ${v}</label>`).join('')}</div></div>
<label>Agence propriétaire (interne, jamais affichée)<select name="agency_id">${agencyOpts(link.agency_id)}</select></label>${fld('Prix agence / note interne', 'cost_note', link.cost_note)}
<label class="check"><input type="checkbox" name="active" data-bool${c.active ? ' checked' : ''}> En ligne</label><label class="check"><input type="checkbox" name="featured" data-bool${c.featured ? ' checked' : ''}> Mise en avant</label></div>`,
    async (d) => {
      const day = Number(d.price_day), lux = ['luxury', 'sports', 'convertible'].includes(d.category);
      const row = { city_slug: d.city_slug, make: d.make.trim(), model: d.model.trim(), category: d.category, body: d.body, color: d.color, color_hex: COLORS[d.color][1], currency: curOf(d.city_slug), price_day: day, price_week: numOrNull(d.price_week) ?? Math.round(day * 6), price_month: numOrNull(d.price_month) ?? Math.round(day * (lux ? 20 : 17)), deposit: numOrNull(d.deposit) ?? 0, km_day: numOrNull(d.km_day) ?? 250, km_month: numOrNull(d.km_month) ?? 4500, extra_km: numOrNull(d.extra_km) ?? 1, min_days: numOrNull(d.min_days) ?? 1, transmission: d.transmission, fuel: d.fuel, engine: d.engine || null, hp: numOrNull(d.hp), seats: numOrNull(d.seats), doors: numOrNull(d.doors), bags: numOrNull(d.bags), pickup: d.pickup || null, photo_url: d.photo_url || null, perks: d.perks || [], active: d.active, featured: d.featured };
      let id = c.id;
      if (isNew) { row.ref = c.ref; id = row.id = `${slug(row.make + ' ' + row.model)}-${c.ref.replace('-', '').toLowerCase()}`; const [ins] = await q(db.from('cars').insert(row).select()); S.cars.push(ins); }
      else { await q(db.from('cars').update(row).eq('id', id)); Object.assign(c, row); }
      if (d.agency_id || d.cost_note || S.links[id]) { const l = { car_id: id, agency_id: d.agency_id || null, cost_note: d.cost_note || null }; await q(db.from('car_agency').upsert(l)); S.links[id] = l; }
      toast('Voiture enregistrée'); cars();
    }, isNew ? null : async () => { await q(db.from('cars').delete().eq('id', c.id)); S.cars = S.cars.filter((x) => x.id !== c.id); toast('Voiture supprimée'); cars(); });
  }
  function bulkPrice(rows) {
    openDialog(`Modifier les prix de ${rows.length} voitures`, `<p class="muted">S'applique aux voitures actuellement filtrées (jour, semaine et mois).</p><div class="grid">${fld('Variation en % (ex. 10 ou -5)', 'pct', '', 'number', 'required step="any"')}</div>`, async (d) => {
      const k = 1 + Number(d.pct) / 100; if (!(k > 0)) return;
      for (const c of rows) { const p = { price_day: Math.round(c.price_day * k), price_week: Math.round(c.price_week * k), price_month: Math.round(c.price_month * k) }; await q(db.from('cars').update(p).eq('id', c.id)); Object.assign(c, p); }
      toast(`${rows.length} voitures mises à jour`); cars();
    });
  }
  function importCars() {
    openDialog('Importer des voitures (CSV)', `<p class="muted">Utilisez les mêmes colonnes que l'export. Une ligne dont l'identifiant <code>id</code> existe est mise à jour, sinon elle est créée. Colonnes minimales : city_slug, make, model, category, price_day.</p><input type="file" id="csvFile" accept=".csv,text/csv"><p class="small muted" id="csvInfo"></p>`, async () => {
      const file = $('#csvFile').files[0]; if (!file) { toast('Choisissez un fichier', true); throw new Error('nofile'); }
      const rows = parseCSV(await file.text()); const head = rows.shift().map((h) => h.trim()); let n = 0, ref = parseInt(nextRef().slice(3), 10);
      const batch = rows.map((r) => {
        const o = Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()]));
        if (!S.cities.some((c) => c.slug === o.city_slug)) throw (toast(`Ville inconnue : ${o.city_slug}`, true), new Error('city'));
        const day = Number(o.price_day), lux = ['luxury', 'sports', 'convertible'].includes(o.category), refv = o.ref || `DV-${String(ref++).padStart(5, '0')}`;
        const color = COLORS[o.color] ? o.color : 'white'; n++;
        return { id: o.id || `${slug(o.make + ' ' + o.model)}-${refv.replace('-', '').toLowerCase()}`, ref: refv, city_slug: o.city_slug, make: o.make, model: o.model, category: CATS[o.category] ? o.category : 'economy', body: BODIES.includes(o.body) ? o.body : 'sedan', seats: numOrNull(o.seats) ?? 5, doors: numOrNull(o.doors) ?? 4, bags: numOrNull(o.bags) ?? 2, transmission: o.transmission === 'manual' ? 'manual' : 'auto', engine: o.engine || null, hp: numOrNull(o.hp), fuel: FUELS[o.fuel] ? o.fuel : 'petrol', color, color_hex: COLORS[color][1], currency: o.currency || curOf(o.city_slug), price_day: day, price_week: numOrNull(o.price_week) ?? Math.round(day * 6), price_month: numOrNull(o.price_month) ?? Math.round(day * (lux ? 20 : 17)), km_day: numOrNull(o.km_day) ?? 250, km_month: numOrNull(o.km_month) ?? 4500, deposit: numOrNull(o.deposit) ?? 0, extra_km: numOrNull(o.extra_km) ?? 1, min_days: numOrNull(o.min_days) ?? 1, perks: o.perks ? o.perks.split('|').map((s) => s.trim()).filter((p) => PERKS[p]) : ['insurance'], pickup: o.pickup || null, featured: o.featured === 'true', active: o.active !== 'false' };
      });
      for (let i = 0; i < batch.length; i += 200) await q(db.from('cars').upsert(batch.slice(i, i + 200)));
      await loadAll(); toast(`${n} voitures importées`); cars();
    });
  }

  // ---------- Agences ----------
  function agencies() {
    view.innerHTML = `<div class="head"><div><h1>Agences partenaires</h1><p class="muted">Carnet interne des loueurs. Ces informations ne sont jamais visibles sur le site.</p></div><button class="btn" id="addAg">Ajouter une agence</button></div>
<div class="panel"><div class="scroll"><table><thead><tr><th>Agence</th><th>Ville</th><th>Contact</th><th>Téléphone</th><th>Commission</th><th>Voitures</th><th>Locations terminées</th><th>Active</th><th></th></tr></thead><tbody>${S.agencies.map((a) => `<tr><td><b>${esc(a.name)}</b></td><td>${esc(cityName(a.city_slug))}</td><td>${esc(a.contact_name || '—')}</td><td>${esc(a.whatsapp || a.phone || '—')}</td><td class="num">${fmt(a.commission_pct)} %</td><td class="num">${Object.values(S.links).filter((l) => l.agency_id === a.id).length}</td><td class="num">${S.leads.filter((l) => l.agency_id === a.id && l.status === 'completed').length}</td><td>${a.active ? 'Oui' : 'Non'}</td><td><button class="btn ghost sm" data-ag="${a.id}">Modifier</button></td></tr>`).join('') || '<tr><td colspan="9" class="muted">Aucune agence. Ajoutez vos loueurs partenaires.</td></tr>'}</tbody></table></div></div>`;
    $('#addAg').onclick = () => editAgency(null);
    $$('[data-ag]', view).forEach((b) => (b.onclick = () => editAgency(S.agencies.find((a) => a.id === b.dataset.ag))));
  }
  function editAgency(a) {
    const isNew = !a; a = a || { commission_pct: (S.settings.site && S.settings.site.commission) || 20, active: true };
    openDialog(isNew ? 'Nouvelle agence' : a.name, `<div class="grid">${fld('Nom de l\'agence', 'name', a.name, 'text', 'required')}<label>Ville<select name="city_slug">${cityOpts(a.city_slug)}</select></label>${fld('Nom du contact', 'contact_name', a.contact_name)}${fld('Téléphone', 'phone', a.phone)}${fld('WhatsApp', 'whatsapp', a.whatsapp)}${fld('E-mail', 'email', a.email, 'email')}${fld('Commission %', 'commission_pct', a.commission_pct, 'number', 'step="any" min="0" max="100"')}<label class="check"><input type="checkbox" name="active" data-bool${a.active ? ' checked' : ''}> Active</label><label class="wide">Notes<textarea name="notes" rows="3">${esc(a.notes || '')}</textarea></label></div>`,
    async (d) => { const row = { name: d.name.trim(), city_slug: d.city_slug, contact_name: d.contact_name || null, phone: d.phone || null, whatsapp: d.whatsapp || null, email: d.email || null, commission_pct: numOrNull(d.commission_pct) ?? 20, active: d.active, notes: d.notes || null };
      if (isNew) { const [ins] = await q(db.from('agencies').insert(row).select()); S.agencies.push(ins); } else { await q(db.from('agencies').update(row).eq('id', a.id)); Object.assign(a, row); } toast('Agence enregistrée'); agencies(); },
    isNew ? null : async () => { await q(db.from('agencies').delete().eq('id', a.id)); S.agencies = S.agencies.filter((x) => x.id !== a.id); agencies(); });
  }

  // ---------- Pays et villes ----------
  function places() {
    view.innerHTML = `<div class="head"><div><h1>Pays et villes</h1><p class="muted">Numéros WhatsApp par pays, villes ouvertes, textes d'introduction pour le référencement.</p></div><button class="btn" id="addCity">Ajouter une ville</button></div>
${S.countries.map((co) => `<div class="panel"><div class="head" style="margin-bottom:8px"><h2>${esc(co.flag || '')} ${esc(co.name.fr)} · ${esc(co.currency)} · WhatsApp +${esc(co.whatsapp || '')} ${co.active ? '' : '<span class="pill">hors ligne</span>'}</h2><button class="btn ghost sm" data-co="${co.code}">Modifier le pays</button></div><div class="scroll"><table><thead><tr><th>Ville</th><th>Anglais</th><th>Arabe</th><th>Voitures</th><th>Lieux de livraison</th><th>En ligne</th><th></th></tr></thead><tbody>${S.cities.filter((c) => c.country_code === co.code).map((c) => `<tr><td><b>${esc(c.name.fr)}</b><br><span class="muted small">/${esc(c.slug)}/</span></td><td>${esc(c.name.en)}</td><td>${esc(c.name.ar)}</td><td class="num">${S.cars.filter((x) => x.city_slug === c.slug).length}</td><td class="small">${esc((c.areas || []).join(', '))}</td><td>${c.active ? 'Oui' : 'Non'}</td><td><button class="btn ghost sm" data-city="${c.slug}">Modifier</button></td></tr>`).join('')}</tbody></table></div></div>`).join('')}`;
    $$('[data-co]', view).forEach((b) => (b.onclick = () => editCountry(S.countries.find((c) => c.code === b.dataset.co))));
    $$('[data-city]', view).forEach((b) => (b.onclick = () => editCity(S.cities.find((c) => c.slug === b.dataset.city))));
    $('#addCity').onclick = () => editCity(null);
  }
  function editCountry(co) {
    openDialog(co.name.fr, `<div class="grid">${fld('Nom (français)', 'fr', co.name.fr)}${fld('Nom (anglais)', 'en', co.name.en)}${fld('Nom (arabe)', 'ar', co.name.ar)}${fld('WhatsApp (format international, chiffres seulement)', 'whatsapp', co.whatsapp, 'text', 'required pattern="[0-9]{8,15}"')}${fld('Devise', 'currency', co.currency)}<label class="check"><input type="checkbox" name="active" data-bool${co.active ? ' checked' : ''}> Pays en ligne</label></div>`,
    async (d) => { const row = { name: { fr: d.fr, en: d.en, ar: d.ar }, whatsapp: d.whatsapp, currency: d.currency, active: d.active }; await q(db.from('countries').update(row).eq('code', co.code)); Object.assign(co, row); toast('Pays enregistré'); places(); });
  }
  function editCity(c) {
    const isNew = !c; c = c || { name: {}, areas: [], intro: {}, active: true, country_code: S.countries[0].code };
    openDialog(isNew ? 'Nouvelle ville' : c.name.fr, `<div class="grid"><label>Pays<select name="country_code"${isNew ? '' : ' disabled'}>${S.countries.map((co) => `<option value="${co.code}"${c.country_code === co.code ? ' selected' : ''}>${esc(co.name.fr)}</option>`).join('')}</select></label>${fld('Nom (français)', 'fr', c.name.fr, 'text', 'required')}${fld('Nom (anglais)', 'en', c.name.en, 'text', 'required')}${fld('Nom (arabe)', 'ar', c.name.ar)}${fld('Latitude', 'lat', c.lat, 'number', 'step="any"')}${fld('Longitude', 'lng', c.lng, 'number', 'step="any"')}
<label class="wide">Lieux de livraison (séparés par des virgules)<input name="areas" value="${esc((c.areas || []).join(', '))}"></label>
<label class="wide">Texte d'introduction — français<textarea name="i_fr" rows="2">${esc((c.intro || {}).fr || '')}</textarea></label><label class="wide">Texte d'introduction — anglais<textarea name="i_en" rows="2">${esc((c.intro || {}).en || '')}</textarea></label><label class="wide">Texte d'introduction — arabe<textarea name="i_ar" rows="2" dir="rtl">${esc((c.intro || {}).ar || '')}</textarea></label>
<label class="check"><input type="checkbox" name="active" data-bool${c.active ? ' checked' : ''}> Ville en ligne</label></div><p class="small muted">Laissez l'introduction vide pour utiliser le texte automatique avec les prix à jour.</p>`,
    async (d) => { const intro = {}; ['fr', 'en', 'ar'].forEach((l) => { if (d['i_' + l]) intro[l] = d['i_' + l]; });
      const row = { name: { fr: d.fr, en: d.en, ar: d.ar || d.en }, areas: d.areas.split(',').map((s) => s.trim()).filter(Boolean), intro, lat: numOrNull(d.lat), lng: numOrNull(d.lng), active: d.active };
      if (isNew) { row.slug = slug(d.en); row.country_code = d.country_code; row.sort = S.cities.length; const [ins] = await q(db.from('cities').insert(row).select()); S.cities.push(ins); } else { await q(db.from('cities').update(row).eq('slug', c.slug)); Object.assign(c, row); } toast('Ville enregistrée'); places(); });
  }

  // ---------- Paramètres ----------
  async function settings() {
    const co = S.settings.company || {}, rates = S.settings.rates || {}, hook = (S.settings.private_deploy || {}).hook || '';
    const admins = await q(db.from('admins').select('*').order('email'));
    const CO = [['name', 'Raison sociale'], ['form', 'Forme juridique'], ['capital', 'Capital social'], ['registration', 'N° RC / licence commerciale'], ['taxId', 'N° TVA / IF / ICE'], ['address', 'Adresse du siège'], ['director', 'Directeur de la publication'], ['email', 'E-mail de contact'], ['phone', 'Téléphone affiché'], ['host', 'Hébergeur']];
    view.innerHTML = `<div class="head"><div><h1>Paramètres</h1><p class="muted">Société, devises, publication et accès.</p></div></div>
<form class="panel" id="coForm"><h2>Société et mentions légales</h2><div class="grid">${CO.map(([k, l]) => fld(l, k, co[k])).join('')}</div><p><button class="btn">Enregistrer la société</button></p></form>
<form class="panel" id="rtForm"><h2>Taux de change</h2><p class="muted small">Valeur d'un dollar américain dans chaque devise. Ces taux servent uniquement à l'affichage converti ; le client paie toujours en devise locale.</p><div class="grid">${Object.keys(rates).filter((k) => k !== 'base').map((k) => fld(k, k, rates[k], 'number', 'step="any" min="0" required')).join('')}</div><p><button class="btn">Enregistrer les taux</button></p></form>
<form class="panel" id="pubForm"><h2>Publication des pages</h2><p class="muted small">Les listes et les prix du site se mettent à jour en direct. Les pages pré-générées pour Google (titres, descriptions, plan du site, nouvelles voitures et villes) sont reconstruites à chaque publication. Collez ici l'adresse d'un « Deploy Hook » Vercel pour publier d'un clic.</p><div class="grid"><label class="wide">Adresse du Deploy Hook Vercel<input name="hook" type="url" value="${esc(hook)}" placeholder="https://api.vercel.com/v1/integrations/deploy/…"></label></div><p style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost">Enregistrer l'adresse</button><button class="btn dark" type="button" id="publish"${hook ? '' : ' disabled'}>Publier le site maintenant</button></p></form>
<div class="panel"><h2>Administrateurs</h2><table><tbody>${admins.map((a) => `<tr><td>${esc(a.email)}</td><td class="num">${admins.length > 1 ? `<button class="btn ghost sm" data-rm="${esc(a.email)}">Retirer</button>` : ''}</td></tr>`).join('')}</tbody></table><form id="adForm" class="bar" style="margin-top:12px"><input type="email" name="email" placeholder="E-mail du nouvel administrateur" required><button class="btn ghost">Autoriser cet e-mail</button></form><p class="muted small">La personne doit ensuite avoir un compte créé dans Supabase (Authentication → Users) avec ce même e-mail.</p></div>
<form class="panel" id="pwForm"><h2>Changer mon mot de passe</h2><div class="grid"><label>Nouveau mot de passe<input type="password" name="pw" minlength="10" autocomplete="new-password" required></label></div><p><button class="btn">Changer le mot de passe</button></p></form>`;
    const save = async (key, value) => { await q(db.from('settings').upsert({ key, value, updated_at: new Date().toISOString() })); S.settings[key] = value; toast('Enregistré'); };
    $('#coForm').onsubmit = (e) => { e.preventDefault(); save('company', Object.fromEntries(new FormData(e.target))); };
    $('#rtForm').onsubmit = (e) => { e.preventDefault(); const o = { base: 'USD' }; new FormData(e.target).forEach((v, k) => (o[k] = Number(v))); save('rates', o); };
    $('#pubForm').onsubmit = async (e) => { e.preventDefault(); await save('private_deploy', { hook: new FormData(e.target).get('hook') }); settings(); };
    $('#publish').onclick = async () => { try { await fetch(hook, { method: 'POST', mode: 'no-cors' }); toast('Publication lancée. Le site sera à jour dans une à deux minutes.'); } catch (err) { toast('La publication n\'a pas pu être lancée.', true); } };
    $('#adForm').onsubmit = async (e) => { e.preventDefault(); await q(db.from('admins').insert({ email: new FormData(e.target).get('email').trim().toLowerCase() })); settings(); };
    $$('[data-rm]', view).forEach((b) => (b.onclick = async () => { await q(db.from('admins').delete().eq('email', b.dataset.rm)); settings(); }));
    $('#pwForm').onsubmit = async (e) => { e.preventDefault(); const { error } = await db.auth.updateUser({ password: new FormData(e.target).get('pw') }); if (error) toast(error.message, true); else { toast('Mot de passe changé'); e.target.reset(); } };
  }

  // ---------- CSV ----------
  function toCSV(rows, cols) { const c = (v) => `"${String(Array.isArray(v) ? v.join('|') : v ?? '').replace(/"/g, '""')}"`; return '\ufeff' + [cols.join(',')].concat(rows.map((r) => cols.map((k) => c(r[k])).join(','))).join('\n'); }
  function parseCSV(text) { const rows = []; let row = [], cell = '', inq = false; text = text.replace(/^\ufeff/, ''); for (let i = 0; i < text.length; i++) { const ch = text[i]; if (inq) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') inq = false; else cell += ch; } else if (ch === '"') inq = true; else if (ch === ',' || ch === ';') { row.push(cell); cell = ''; } else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (ch !== '\r') cell += ch; } if (cell || row.length) { row.push(cell); rows.push(row); } return rows.filter((r) => r.some((x) => x.trim())); }
  function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

  const VIEWS = { dashboard, leads, cars, agencies, places, settings };
  start();
})();
