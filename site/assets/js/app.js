/* Drivora — application monopage (routage par hash, aucune dépendance) */
(() => {
  const DB = window.DB, CFG = window.CONFIG;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const main = $('#main');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- Référentiels ----------
  const CATS = {
    economy: { name: 'Économique', plural: 'Voitures économiques', desc: 'Citadines et berlines à petit prix, idéales pour la ville.', bg: '#E6EFEA' },
    suv: { name: 'SUV & 4x4', plural: 'SUV & 4x4', desc: 'Espace, confort et garde au sol pour le désert comme pour la ville.', bg: '#ECE5D8' },
    luxury: { name: 'Luxe', plural: 'Voitures de luxe', desc: 'Rolls-Royce, Bentley, Range Rover, Classe S, G 63…', bg: '#1B2436', dark: true },
    sports: { name: 'Sport', plural: 'Voitures de sport', desc: 'Ferrari, Lamborghini, McLaren, Porsche : vivez la route.', bg: '#FFE0D6' },
    convertible: { name: 'Cabriolet', plural: 'Cabriolets', desc: 'Cheveux au vent sur la corniche.', bg: '#DFE9F5' },
    electric: { name: 'Électrique', plural: 'Voitures électriques', desc: 'Tesla, BYD : silencieuses et économiques.', bg: '#DDF2E6' },
    van: { name: 'Van & 7+ places', plural: 'Vans & minibus', desc: 'Pour les familles et les groupes, jusqu\'à 12 places.', bg: '#ECE4F3' },
  };
  const countries = DB.countries;
  const countryBy = Object.fromEntries(countries.map((c) => [c.code, c]));
  const cityBy = {};
  countries.forEach((c) => c.cities.forEach((ci) => (cityBy[ci.slug] = { ...ci, country: c.code })));
  const carBy = Object.fromEntries(DB.cars.map((c) => [c.id, c]));

  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, del: (k) => { try { localStorage.removeItem(k); } catch {} } };
  let country = store.get('dv_country') || 'ae';
  if (!countryBy[country]) country = 'ae';
  const setCountry = (code) => { if (countryBy[code]) { country = code; store.set('dv_country', code); renderChrome(); } };

  const fmt = (v, cur) => `${cur} ${Number(v).toLocaleString('fr-FR')}`;
  const waNumber = (code) => (CFG.whatsappByCountry && CFG.whatsappByCountry[code]) || countryBy[code]?.wa || CFG.whatsapp;
  const waLink = (text, code = country) => `https://wa.me/${waNumber(code)}?text=${encodeURIComponent(text)}`;
  const carName = (c) => `${c.make} ${c.model}`;
  const today = (plus = 0) => { const d = new Date(); d.setDate(d.getDate() + plus); return d.toISOString().slice(0, 10); };

  // ---------- Illustration SVG des véhicules ----------
  const BODIES = {
    sedan: { b: 'M22 112Q22 92 48 88L112 81Q142 52 177 48L250 48Q284 50 310 79L362 87Q384 91 384 109L384 118Q384 125 377 125L28 125Q22 125 22 118Z', w: 'M128 81Q152 58 180 56L246 56Q272 58 294 81Z', p: 'M212 56L210 81' },
    hatch: { b: 'M28 113Q28 92 52 88L108 81Q138 50 172 46L282 46Q302 48 316 76L350 88Q372 93 372 111L372 119Q372 125 365 125L34 125Q28 125 28 119Z', w: 'M124 81Q148 56 175 54L280 54Q296 56 306 80Z', p: 'M225 54L224 80' },
    suv: { b: 'M20 114L20 94Q22 81 46 78L98 73Q124 40 154 36L318 36Q342 38 354 70L374 78Q388 84 388 104L388 119Q388 125 381 125L27 125Q20 125 20 119Z', w: 'M112 73Q134 45 158 44L314 44Q333 46 343 72Z', p: 'M232 44L232 72' },
    offroad: { b: 'M24 116L24 78Q24 70 34 68L92 66L118 36Q122 32 130 32L330 32Q342 32 346 42L356 66L376 70Q388 73 388 90L388 119Q388 125 381 125L30 125Q24 125 24 119Z', w: 'M106 66L128 40L222 40L222 66Z M232 40L336 40L346 66L232 66Z', p: '', spare: true },
    coupe: { b: 'M18 112Q20 97 52 91L136 82Q176 56 214 54L252 56Q302 64 338 85L372 91Q388 95 388 110L388 119Q388 125 381 125L25 125Q18 125 18 119Z', w: 'M150 82Q182 62 214 61L248 62Q284 68 310 84Z', p: '' },
    convertible: { b: 'M18 112Q20 97 52 91L150 86L176 84L330 86L372 92Q388 96 388 110L388 119Q388 125 381 125L25 125Q18 125 18 119Z', w: 'M150 86L182 62L188 63L166 86Z', p: '', open: true },
    van: { b: 'M22 119L22 58Q24 36 52 34L332 32Q352 32 362 58L380 82Q390 88 390 104L390 119Q390 125 383 125L28 125Q22 125 22 119Z', w: 'M44 46L44 76L118 76L118 44Z M128 44L128 76L210 76L210 44Z M220 44L220 76L300 76L300 42Z M310 42L310 76L366 80L350 50Q344 42 330 42Z', p: '' },
  };
  function carSVG(c, opts = {}) {
    const B = BODIES[c.body] || BODIES.sedan;
    const col = c.colorHex;
    const light = ['#F4F4F2', '#C8CCD2', '#D7C3A0', '#F2C230'].includes(col);
    const rim = '#C9CED6';
    const wheel = (x) => `<g><circle cx="${x}" cy="124" r="25" fill="#11151C"/><circle cx="${x}" cy="124" r="15" fill="${rim}"/><circle cx="${x}" cy="124" r="5" fill="#11151C"/>${[0, 72, 144, 216, 288].map((a) => `<rect x="${x - 1.5}" y="110" width="3" height="10" fill="#8E95A0" transform="rotate(${a} ${x} 124)"/>`).join('')}</g>`;
    const flip = opts.flip ? 'transform="translate(400 0) scale(-1 1)"' : '';
    return `<svg viewBox="0 0 400 165" role="img" aria-label="${esc(carName(c))}"><ellipse cx="203" cy="150" rx="185" ry="9" fill="rgba(0,0,0,.18)"/><g ${flip}>
      ${B.spare ? `<rect x="10" y="78" width="16" height="36" rx="6" fill="#11151C"/>` : ''}
      <path d="${B.b}" fill="${col}" stroke="${light ? 'rgba(0,0,0,.18)' : 'rgba(0,0,0,.25)'}" stroke-width="1.5"/>
      <path d="${B.w}" fill="#1E2A3D" opacity=".88"/>
      ${B.p ? `<path d="${B.p}" stroke="${col}" stroke-width="6"/>` : ''}
      <path d="M40 100L370 100" stroke="${light ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.22)'}" stroke-width="2"/>
      <rect x="${B.open ? 366 : 368}" y="92" width="14" height="7" rx="3" fill="#FFE9A8"/>
      <rect x="22" y="96" width="10" height="7" rx="3" fill="#E23B2E"/>
      ${wheel(98)}${wheel(310)}
    </g></svg>`;
  }
  const mediaBg = (c) => CATS[c.category].bg;

  // ---------- Tarification ----------
  function quote(c, days) {
    days = Math.max(1, days | 0);
    let total, label;
    if (days >= 28) { total = Math.round((c.price.month / 30) * days); label = 'tarif mensuel'; }
    else if (days >= 7) { total = Math.round((c.price.week / 7) * days); label = 'tarif hebdomadaire'; }
    else { total = c.price.day * days; label = 'tarif journalier'; }
    return { total, label, days };
  }
  const daysBetween = (a, b) => Math.max(1, Math.round((new Date(b) - new Date(a)) / 86400000));

  // ---------- Carte véhicule ----------
  function card(c, period = 'day') {
    const city = cityBy[c.city];
    const tag = c.deposit === 0 ? '<span class="card-tag hot">Sans caution</span>' : (c.featured ? '<span class="card-tag">★ Coup de cœur</span>' : '');
    const msg = `Bonjour Drivora, je suis intéressé(e) par la ${carName(c)} (réf. ${c.ref}) à ${city.name} à ${fmt(c.price.day, c.currency)}/jour. Est-elle disponible ?`;
    return `<article class="card">
      <a class="card-media" href="#/voiture/${c.id}" style="background:${mediaBg(c)}">${tag}${carSVG(c)}</a>
      <div class="card-body">
        <div class="card-title"><div><h3><a href="#/voiture/${c.id}">${esc(carName(c))}</a></h3><small>${CATS[c.category].name} · ${esc(c.color)} · ${esc(city.name)}</small></div><span class="rate">${c.rating}</span></div>
        <div class="specs"><span>${c.seats} places</span><span>${c.transmission === 'Auto' ? 'Automatique' : 'Manuelle'}</span><span>${c.bags} bagages</span><span>${esc(c.fuel)}</span></div>
        <div class="prices">
          <div class="${period === 'day' ? 'main' : ''}"><b>${fmt(c.price.day, c.currency)}</b><small>/ jour</small></div>
          <div class="${period === 'week' ? 'main' : ''}"><b>${fmt(c.price.week, c.currency)}</b><small>/ semaine</small></div>
          <div class="${period === 'month' ? 'main' : ''}"><b>${fmt(c.price.month, c.currency)}</b><small>/ mois</small></div>
        </div>
        <div class="perks">${c.perks.slice(0, 3).map((p) => `<span>${esc(p)}</span>`).join('')}<span>${c.km.day} km/jour</span></div>
        <div class="card-actions"><a class="btn ghost" href="#/voiture/${c.id}">Voir le détail</a><a class="btn btn-wa" target="_blank" rel="noopener" href="${waLink(msg, c.country)}">WhatsApp</a></div>
      </div></article>`;
  }

  // ---------- Chrome (header / footer) ----------
  function renderChrome() {
    const c = countryBy[country];
    $('#countryBtn').innerHTML = `<span>${c.flag}</span> ${c.short} <small class="muted">${c.currency}</small> ▾`;
    $('#countryMenu').innerHTML = countries.map((co) => `<div class="cm"><b><a href="#/pays/${co.code}" data-country="${co.code}" style="text-decoration:none">${co.flag} ${co.name}</a></b><div>${co.cities.map((ci) => `<a href="#/location/${ci.slug}">${ci.name}</a>`).join('')}</div></div>`).join('');
    const waText = `Bonjour Drivora, je souhaite louer une voiture en ${c.name}.`;
    $('#topWa').href = waLink(waText); $('#waFloat').href = waLink(waText);
    const co = CFG.company;
    $('#footerGrid').innerHTML = `
      <div><a class="logo" href="#/"><svg viewBox="0 0 40 40"><rect width="40" height="40" rx="11" fill="#18233A"/><path d="M11 28V12h8c6 0 10 3.4 10 8s-4 8-10 8z" fill="none" stroke="#FF5A36" stroke-width="4"/><circle cx="19" cy="20" r="2.6" fill="#F5EFE6"/></svg><span>Drivora</span></a>
        <p>La location de voiture en un message. ${DB.cars.length}+ véhicules chez des loueurs locaux vérifiés, dans ${countries.length} pays.</p>
        <a class="btn btn-wa sm" style="display:inline-flex;color:#fff" target="_blank" rel="noopener" href="${waLink(waText)}">${esc(CFG.phoneDisplay)}</a></div>
      ${countries.map((co2) => `<div><h4>${co2.flag} ${co2.name}</h4>${co2.cities.map((ci) => `<a href="#/location/${ci.slug}">Location voiture ${ci.name}</a>`).join('')}</div>`).join('')}
      <div><h4>Drivora</h4><a href="#/a-propos">À propos</a><a href="#/comment-ca-marche">Comment ça marche</a><a href="#/partenaires">Devenir partenaire</a><a href="#/faq">FAQ</a><a href="#/contact">Contact</a><a href="#/marques">Toutes les marques</a></div>
      <div><h4>Informations légales</h4><a href="#/mentions-legales">Mentions légales</a><a href="#/cgu">Conditions générales</a><a href="#/confidentialite">Confidentialité</a><a href="#/cookies">Cookies</a></div>`;
    $$('[data-company]').forEach((e) => (e.textContent = co.name));
  }
  $('#year').textContent = new Date().getFullYear();
  $('#countryBtn').addEventListener('click', (e) => { e.stopPropagation(); const m = $('#countryMenu'); m.hidden = !m.hidden; $('#countryBtn').setAttribute('aria-expanded', String(!m.hidden)); });
  document.addEventListener('click', (e) => { if (!e.target.closest('#countryMenu')) $('#countryMenu').hidden = true; const dc = e.target.closest('[data-country]'); if (dc) setCountry(dc.dataset.country); });
  $('#burger').addEventListener('click', () => $('#nav').classList.toggle('open'));

  // ---------- Vues ----------
  const countryCars = (code = country) => DB.cars.filter((c) => c.country === code);

  function viewHome() {
    const co = countryBy[country];
    const cars = countryCars();
    const min = Math.min(...cars.map((c) => c.price.day));
    const seen = new Set();
    const order = ['luxury', 'sports', 'suv', 'economy', 'luxury', 'sports', 'suv', 'economy', 'van', 'electric', 'convertible'];
    const pools = {};
    [...cars].sort((a, b) => b.price.day - a.price.day).forEach((c) => (pools[c.category] ||= []).push(c));
    pools.economy?.reverse();
    const featured = [];
    for (const k of order) { const c = (pools[k] || []).find((x) => !seen.has(x.model)); if (c) { seen.add(c.model); featured.push(c); } if (featured.length === 8) break; }
    const hero = DB.cars.find((c) => c.country === country && c.category === 'sports') || DB.cars.find((c) => c.country === country && c.category === 'luxury');
    const makes = topMakes(cars, 12);
    document.title = `Drivora — Location de voiture ${co.name} dès ${fmt(min, co.currency)}/jour`;
    return `
    <section class="hero"><div class="wrap hero-in">
      <div>
        <span class="eyebrow">${co.flag} Location de voitures · ${co.name}</span>
        <h1>Votre voiture.<br><em>Un message</em> et c'est réservé.</h1>
        <p class="lead">Comparez ${cars.length}+ voitures de loueurs locaux vérifiés à ${co.cities.slice(0, 3).map((c) => c.name).join(', ')}. Dès ${fmt(min, co.currency)} par jour, livraison offerte et zéro frais de service.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn lg" href="#/voitures">Voir les voitures</a><a class="btn btn-wa lg" target="_blank" rel="noopener" href="${waLink(`Bonjour Drivora, je cherche une voiture en ${co.name}.`)}">Réserver sur WhatsApp</a></div>
        <div class="stats"><div><b>${DB.cars.length}+</b><span>véhicules disponibles</span></div><div><b>${countries.reduce((a, c) => a + c.cities.length, 0)}</b><span>villes · ${countries.length} pays</span></div><div><b>4,8/5</b><span>note moyenne clients</span></div></div>
      </div>
      <div class="hero-car">${hero ? carSVG({ ...hero, colorHex: '#FF5A36' }) : ''}<div class="road"></div></div>
    </div></section>
    <div class="wrap">${searchBox()}</div>

    <section class="sec"><div class="wrap">
      <div class="sec-head"><div><span class="eyebrow">Catégories</span><h2>Quelle voiture pour votre séjour ?</h2></div><p>Du citadine à ${fmt(min, co.currency)} au supercar pour un week-end : chaque annonce affiche le prix réel, jour, semaine et mois.</p></div>
      <div class="cats">${Object.entries(CATS).filter(([k]) => cars.some((c) => c.category === k)).slice(0, 8).map(([k, v], i) => {
        const sample = cars.find((c) => c.category === k);
        const cmin = Math.min(...cars.filter((c) => c.category === k).map((c) => c.price.day));
        return `<a class="cat ${v.dark ? 'dark' : ''} ${i === 3 ? 'coral' : ''}" href="#/categorie/${k}"><div><h3>${v.name}</h3><small>Dès ${fmt(cmin, co.currency)}/jour · ${cars.filter((c) => c.category === k).length} voitures</small></div><div class="cat-car">${carSVG(sample)}</div></a>`;
      }).join('')}</div>
    </div></section>

    <section class="sec" style="padding-top:0"><div class="wrap">
      <div class="sec-head"><div><span class="eyebrow">Sélection</span><h2>Les coups de cœur en ${co.name}</h2></div><a class="btn ghost" href="#/voitures">Toutes les voitures →</a></div>
      <div class="grid">${featured.map((c) => card(c)).join('')}</div>
    </div></section>

    <section class="sec dark-sec"><div class="wrap">
      <div class="sec-head"><div><span class="eyebrow">Comment ça marche</span><h2>Réserver en 3 minutes,<br>sans compte ni carte bancaire</h2></div><p>Pas de paiement en ligne. Vous échangez avec un conseiller Drivora sur WhatsApp, qui confirme la disponibilité auprès de l'agence.</p></div>
      <div class="steps">${STEPS.map(([t, d]) => `<div class="step" style="background:var(--ink-2)"><h3 style="color:#fff">${t}</h3><p class="muted">${d}</p></div>`).join('')}</div>
      <div class="why" style="margin-top:20px">${WHY.map(([t, d]) => `<div><b>${t}</b><span class="muted">${d}</span></div>`).join('')}</div>
    </div></section>

    <section class="sec"><div class="wrap">
      <div class="sec-head"><div><span class="eyebrow">Destinations</span><h2>Nous sommes présents dans ${countries.reduce((a, c) => a + c.cities.length, 0)} villes</h2></div></div>
      <div class="cities">${countries.flatMap((co2) => co2.cities.map((ci) => {
        const n = DB.cars.filter((c) => c.city === ci.slug);
        return `<a class="city" href="#/location/${ci.slug}"><div><b>${ci.name}</b><small>${n.length} voitures · dès ${fmt(Math.min(...n.map((c) => c.price.day)), co2.currency)}</small></div><span class="fl">${co2.flag}</span></a>`;
      })).join('')}</div>
    </div></section>

    <section class="sec" style="padding-top:0"><div class="wrap">
      <div class="sec-head"><div><span class="eyebrow">Marques</span><h2>Louez par marque</h2></div><a class="btn ghost" href="#/marques">Toutes les marques →</a></div>
      <div class="brands">${makes.map(([m, n]) => `<a class="brand" href="#/marque/${encodeURIComponent(m)}">${esc(m)}<small>${n} voitures</small></a>`).join('')}</div>
    </div></section>

    <section class="sec" style="padding-top:0"><div class="wrap two">
      <div><span class="eyebrow">Questions fréquentes</span><h2>Tout savoir avant de louer</h2><p class="muted">Vous ne trouvez pas votre réponse ? Un conseiller vous répond 7j/7 sur WhatsApp.</p><a class="btn btn-wa" target="_blank" rel="noopener" href="${waLink('Bonjour Drivora, j\'ai une question.')}">Poser une question</a></div>
      <div class="faq">${FAQ.slice(0, 6).map(faqItem).join('')}</div>
    </div></section>

    <section class="wrap">${ctaBand()}</section>

    <section class="sec"><div class="wrap"><h3>Recherches populaires</h3><div class="seo">${seoLinks()}</div></div></section>`;
  }

  const STEPS = [
    ['Choisissez', 'Filtrez par ville, catégorie, marque ou budget. Les prix affichés sont les prix finaux.'],
    ['Écrivez-nous', 'Un clic sur « WhatsApp » : le message est pré-rempli avec la voiture et vos dates.'],
    ['On confirme', 'Un conseiller vérifie la disponibilité auprès de l\'agence et vous confirme en quelques minutes.'],
    ['Roulez', 'La voiture est livrée à votre hôtel, à l\'aéroport ou chez vous. Paiement à la livraison.'],
  ];
  const WHY = [
    ['Loueurs vérifiés', 'Chaque agence partenaire est licenciée, assurée et contrôlée par notre équipe.'],
    ['Prix transparents', 'Tarifs jour, semaine et mois affichés, caution et kilométrage précisés sur chaque annonce.'],
    ['Assistance humaine', 'De vraies personnes sur WhatsApp, avant, pendant et après la location.'],
  ];
  const FAQ = [
    ['Quels documents faut-il pour louer une voiture ?', 'Résidents : permis local et pièce d\'identité (Emirates ID, Iqama, CIN). Touristes : passeport, visa d\'entrée, permis national et, selon le pays, permis international.'],
    ['Comment se passe le paiement ?', 'Il n\'y a aucun paiement sur le site. Vous réglez directement l\'agence à la livraison du véhicule, par carte ou en espèces selon l\'agence.'],
    ['Qu\'est-ce que la caution ?', 'Un montant bloqué sur votre carte ou versé à l\'agence, restitué après la location (généralement sous 15 à 30 jours aux EAU à cause des amendes). Beaucoup de voitures sont proposées sans caution.'],
    ['Y a-t-il des frais de service Drivora ?', 'Non. Le prix affiché est celui de l\'agence. Notre service est rémunéré par les agences partenaires.'],
    ['Puis-je me faire livrer à l\'aéroport ou à l\'hôtel ?', 'Oui, la livraison est offerte sur de nombreuses annonces dans la ville de location. Indiquez simplement l\'adresse sur WhatsApp.'],
    ['Quel âge minimum pour louer ?', '21 ans pour les catégories économiques et SUV, 25 ans pour les voitures de luxe et de sport (selon l\'agence).'],
    ['Que se passe-t-il si je dépasse le kilométrage ?', 'Chaque kilomètre supplémentaire est facturé selon le tarif indiqué sur l\'annonce. Demandez une option kilométrage illimité si besoin.'],
    ['Puis-je annuler ma réservation ?', 'Oui, l\'annulation est gratuite jusqu\'à 24 h avant la prise en charge pour la majorité des agences. Les conditions exactes vous sont confirmées sur WhatsApp.'],
    ['L\'assurance est-elle incluse ?', 'Une assurance de base (tiers / collision avec franchise) est incluse. Une assurance tous risques sans franchise est souvent disponible en option.'],
    ['Puis-je passer la frontière avec la voiture ?', 'Possible vers Oman depuis les EAU ou entre certains pays du Golfe, avec autorisation et assurance spécifique de l\'agence. Demandez-nous avant de réserver.'],
  ];
  const faqItem = ([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`;
  const ctaBand = () => `<div class="cta-band"><div><h2>Pas le temps de chercher ?</h2><p style="margin:8px 0 0">Dites-nous la ville, les dates et votre budget : on vous envoie 3 propositions en 10 minutes.</p></div><a class="btn lg" target="_blank" rel="noopener" href="${waLink(`Bonjour Drivora, j'aimerais 3 propositions de voiture. Ville : … Dates : … Budget : …`)}">Recevoir mes propositions</a></div>`;

  function topMakes(cars, n) {
    const m = {};
    cars.forEach((c) => (m[c.make] = (m[c.make] || 0) + 1));
    return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n);
  }
  function seoLinks() {
    const links = [];
    countries.forEach((co) => co.cities.forEach((ci) => {
      links.push(`<a href="#/location/${ci.slug}">Location voiture ${ci.name}</a>`);
      links.push(`<a href="#/location/${ci.slug}?cat=luxury">Location voiture de luxe ${ci.name}</a>`);
      links.push(`<a href="#/location/${ci.slug}?period=month&sort=month">Location voiture au mois ${ci.name}</a>`);
      links.push(`<a href="#/location/${ci.slug}?nodep=1">Location sans caution ${ci.name}</a>`);
    }));
    return links.join('');
  }

  function searchBox(sel = {}) {
    return `<form class="search" id="searchForm">
      <label><span>Ville</span><select name="city">${countries.map((co) => `<optgroup label="${co.flag} ${co.name}">${co.cities.map((ci) => `<option value="${ci.slug}" ${(sel.city || countryBy[country].cities[0].slug) === ci.slug ? 'selected' : ''}>${ci.name}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <label><span>Prise en charge</span><input type="date" name="from" value="${sel.from || today(1)}" min="${today()}"></label>
      <label><span>Retour</span><input type="date" name="to" value="${sel.to || today(4)}" min="${today()}"></label>
      <label><span>Catégorie</span><select name="cat"><option value="">Toutes</option>${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${sel.cat === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label>
      <button class="btn lg" type="submit">Rechercher</button>
    </form>`;
  }
  function bindSearch() {
    const f = $('#searchForm'); if (!f) return;
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f));
      const q = new URLSearchParams(); if (d.cat) q.set('cat', d.cat); if (d.from) q.set('from', d.from); if (d.to) q.set('to', d.to);
      location.hash = `#/location/${d.city}?${q}`;
    });
  }

  // ---------- Liste avec filtres ----------
  function viewListing({ title, subtitle, crumbs, base, params, fixed = {} }) {
    const p = { ...params, ...fixed };
    let cars = base;
    const pool = base;
    if (p.city) cars = cars.filter((c) => c.city === p.city);
    if (p.cat) cars = cars.filter((c) => c.category === p.cat);
    if (p.make) cars = cars.filter((c) => c.make === p.make);
    if (p.gear) cars = cars.filter((c) => c.transmission === p.gear);
    if (p.seats) cars = cars.filter((c) => c.seats >= +p.seats);
    if (p.fuel) cars = cars.filter((c) => c.fuel === p.fuel);
    if (p.nodep) cars = cars.filter((c) => c.deposit === 0);
    if (p.delivery) cars = cars.filter((c) => c.perks.includes('Livraison gratuite'));
    if (p.q) { const q = p.q.toLowerCase(); cars = cars.filter((c) => carName(c).toLowerCase().includes(q)); }
    const period = p.period || 'day';
    if (p.min) cars = cars.filter((c) => c.price[period] >= +p.min);
    if (p.max) cars = cars.filter((c) => c.price[period] <= +p.max);
    const sort = p.sort || 'reco';
    const sorters = {
      reco: (a, b) => (b.featured - a.featured) || (b.rating - a.rating),
      asc: (a, b) => a.price.day - b.price.day, desc: (a, b) => b.price.day - a.price.day,
      month: (a, b) => a.price.month - b.price.month, rating: (a, b) => b.rating - a.rating,
    };
    cars = [...cars].sort(sorters[sort] || sorters.reco);
    const limit = +p.limit || 24;
    const cur = pool[0]?.currency || countryBy[country].currency;
    const cities = [...new Set(pool.map((c) => c.city))];
    const makes = [...new Set(pool.map((c) => c.make))].sort();
    const opt = (v, l, s) => `<option value="${esc(v)}" ${String(s ?? '') === String(v) ? 'selected' : ''}>${esc(l)}</option>`;
    const multiCur = new Set(pool.map((c) => c.currency)).size > 1;
    return `
    <section class="wrap page-head"><div class="crumbs">${crumbs}</div><h1 style="font-size:clamp(1.9rem,4vw,3rem)">${title}</h1><p class="muted" style="max-width:720px">${subtitle}</p></section>
    <section class="wrap listing">
      <aside class="filters" id="filters">
        ${fixed.city ? '' : `<div><h4>Ville</h4><select data-f="city"><option value="">Toutes les villes</option>${cities.map((s) => opt(s, `${cityBy[s].name}`, p.city)).join('')}</select></div>`}
        <div><h4>Recherche</h4><input type="search" data-f="q" placeholder="Ex. Urus, Patrol, Clio…" value="${esc(p.q || '')}" style="width:100%;border:1.5px solid var(--line);border-radius:10px;padding:10px 12px;font:500 .92rem var(--f)"></div>
        ${fixed.cat ? '' : `<div><h4>Catégorie</h4>${Object.entries(CATS).filter(([k]) => pool.some((c) => c.category === k)).map(([k, v]) => `<label class="check"><input type="radio" name="cat" data-f="cat" value="${k}" ${p.cat === k ? 'checked' : ''}> ${v.name} <span class="muted">(${pool.filter((c) => c.category === k).length})</span></label>`).join('')}<label class="check"><input type="radio" name="cat" data-f="cat" value="" ${!p.cat ? 'checked' : ''}> Toutes</label></div>`}
        ${fixed.make ? '' : `<div><h4>Marque</h4><select data-f="make"><option value="">Toutes les marques</option>${makes.map((m) => opt(m, m, p.make)).join('')}</select></div>`}
        <div><h4>Prix / ${period === 'day' ? 'jour' : period === 'week' ? 'semaine' : 'mois'}${multiCur ? '' : ` (${cur})`}</h4><div class="row2"><input type="number" data-f="min" placeholder="Min" value="${esc(p.min || '')}"><input type="number" data-f="max" placeholder="Max" value="${esc(p.max || '')}"></div></div>
        <div><h4>Boîte</h4><select data-f="gear"><option value="">Indifférent</option>${opt('Auto', 'Automatique', p.gear)}${opt('Manuelle', 'Manuelle', p.gear)}</select></div>
        <div><h4>Places minimum</h4><select data-f="seats"><option value="">Indifférent</option>${[4, 5, 7, 9].map((s) => opt(s, `${s}+ places`, p.seats)).join('')}</select></div>
        <div><h4>Carburant</h4><select data-f="fuel"><option value="">Indifférent</option>${[...new Set(pool.map((c) => c.fuel))].map((f) => opt(f, f, p.fuel)).join('')}</select></div>
        <div><h4>Options</h4><label class="check"><input type="checkbox" data-f="nodep" ${p.nodep ? 'checked' : ''}> Sans caution</label><label class="check"><input type="checkbox" data-f="delivery" ${p.delivery ? 'checked' : ''}> Livraison gratuite</label></div>
        <button class="btn ghost sm" data-reset>Réinitialiser les filtres</button>
      </aside>
      <div>
        <div class="toolbar">
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button class="btn dark sm filter-toggle" data-toggle-filters>Filtres</button><b>${cars.length} voiture${cars.length > 1 ? 's' : ''}</b></div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <div class="period">${[['day', 'Jour'], ['week', 'Semaine'], ['month', 'Mois']].map(([k, l]) => `<button data-period="${k}" class="${period === k ? 'on' : ''}">${l}</button>`).join('')}</div>
            <select data-f="sort">${opt('reco', 'Recommandées', sort)}${opt('asc', 'Prix croissant', sort)}${opt('desc', 'Prix décroissant', sort)}${opt('month', 'Meilleur prix au mois', sort)}${opt('rating', 'Mieux notées', sort)}</select>
          </div>
        </div>
        ${cars.length ? `<div class="grid">${cars.slice(0, limit).map((c) => card(c, period)).join('')}</div>${cars.length > limit ? `<div class="more"><button class="btn dark" data-more="${limit + 24}">Afficher plus (${cars.length - limit})</button></div>` : ''}`
          : `<div class="empty"><h3>Aucune voiture ne correspond</h3><p class="muted">Nos agences partenaires ont souvent plus de véhicules que ceux affichés. Demandez-nous directement :</p><a class="btn btn-wa" target="_blank" rel="noopener" href="${waLink('Bonjour Drivora, je ne trouve pas la voiture que je cherche. Pouvez-vous m\'aider ?')}">Demander sur WhatsApp</a></div>`}
      </div>
    </section>
    <section class="wrap">${ctaBand()}</section>`;
  }
  function bindListing(path, params) {
    const update = (k, v) => {
      const q = new URLSearchParams(params);
      if (v === '' || v === false || v == null) q.delete(k); else q.set(k, v === true ? '1' : v);
      if (k !== 'limit') q.delete('limit');
      history.replaceState(null, '', `#${path}${q.toString() ? '?' + q : ''}`);
      route(true);
    };
    $$('[data-f]').forEach((el) => {
      const k = el.dataset.f;
      const ev = el.type === 'search' || el.type === 'number' ? 'change' : 'change';
      el.addEventListener(ev, () => update(k, el.type === 'checkbox' ? el.checked : el.value));
    });
    $$('[data-period]').forEach((b) => b.addEventListener('click', () => update('period', b.dataset.period === 'day' ? '' : b.dataset.period)));
    $$('[data-more]').forEach((b) => b.addEventListener('click', () => update('limit', b.dataset.more)));
    $('[data-reset]')?.addEventListener('click', () => { history.replaceState(null, '', `#${path}`); route(true); });
    $('[data-toggle-filters]')?.addEventListener('click', () => $('#filters').classList.toggle('open'));
  }

  // ---------- Fiche véhicule ----------
  function viewCar(id, params) {
    const c = carBy[id];
    if (!c) return view404();
    const city = cityBy[c.city], co = countryBy[c.country];
    document.title = `${carName(c)} à louer à ${city.name} — ${fmt(c.price.day, c.currency)}/jour | Drivora`;
    const from = params.from || today(1), to = params.to || today(4);
    const similar = DB.cars.filter((x) => x.city === c.city && x.category === c.category && x.id !== c.id).slice(0, 4);
    const views = [{}, { flip: true }, {}, { flip: true }];
    return `
    <section class="wrap page-head" style="padding-bottom:16px"><div class="crumbs"><a href="#/">Accueil</a> / <a href="#/pays/${co.code}">${co.name}</a> / <a href="#/location/${city.slug}">${city.name}</a> / <a href="#/location/${city.slug}?cat=${c.category}">${CATS[c.category].name}</a> / ${esc(carName(c))}</div>
      <div style="display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;align-items:end"><div><h1 style="font-size:clamp(1.9rem,4vw,3rem);margin:0">${esc(carName(c))}</h1><p class="muted" style="margin:6px 0 0">${CATS[c.category].name} · ${esc(c.color)} · Réf. ${c.ref} · <span class="rate">${c.rating}</span> (${c.reviews} avis)</p></div>
      <div class="perks" style="font-size:.9rem">${c.perks.map((p) => `<span>${esc(p)}</span>`).join('')}</div></div></section>
    <section class="wrap detail">
      <div>
        <div class="gallery" style="background:${mediaBg(c)}">${carSVG(c)}</div>
        <div class="thumbs">${views.map((v, i) => `<div style="background:${i % 2 ? 'var(--sand-2)' : mediaBg(c)}">${carSVG(c, v)}</div>`).join('')}</div>
        <div class="panel" style="margin-top:18px"><h3>Caractéristiques</h3>
          <div class="spec-table">
            ${[['Marque', c.make], ['Modèle', c.model], ['Catégorie', CATS[c.category].name], ['Moteur', c.engine], ['Puissance', `${c.hp} ch`], ['Carburant', c.fuel], ['Boîte', c.transmission === 'Auto' ? 'Automatique' : 'Manuelle'], ['Places', c.seats], ['Portes', c.doors], ['Bagages', `${c.bags} valises`], ['Couleur', c.color], ['Retrait', c.pickup]].map(([k, v]) => `<div><small>${k}</small><b>${esc(v)}</b></div>`).join('')}
          </div></div>
        <div class="panel"><h3>Tarifs et conditions</h3>
          <div class="prices" style="margin-bottom:16px"><div class="main"><b>${fmt(c.price.day, c.currency)}</b><small>/ jour</small></div><div><b>${fmt(c.price.week, c.currency)}</b><small>/ semaine</small></div><div><b>${fmt(c.price.month, c.currency)}</b><small>/ mois</small></div></div>
          <ul class="list-check">
            <li>Kilométrage inclus : <b>${c.km.day} km/jour</b> · <b>${c.km.month.toLocaleString('fr-FR')} km/mois</b></li>
            <li>Kilomètre supplémentaire : <b>${fmt(c.extraKm, c.currency)}</b></li>
            <li>Caution : <b>${c.deposit === 0 ? 'aucune caution' : fmt(c.deposit, c.currency) + ' (remboursable)'}</b></li>
            <li>Durée minimum : <b>${c.minDays} jour${c.minDays > 1 ? 's' : ''}</b></li>
            <li>Âge minimum : <b>${['luxury', 'sports'].includes(c.category) ? '25 ans' : '21 ans'}</b> · permis de plus d'un an</li>
            <li>Assurance de base incluse · tous risques disponible en option</li>
            <li>Paiement à la livraison, directement à l'agence · aucun frais Drivora</li>
          </ul></div>
        <div class="panel"><h3>Documents requis</h3><div class="two"><div><b>Résidents</b><ul class="list-check" style="margin-top:8px"><li>Permis de conduire local</li><li>Pièce d'identité nationale / carte de résident</li></ul></div><div><b>Touristes</b><ul class="list-check" style="margin-top:8px"><li>Passeport et visa / tampon d'entrée</li><li>Permis national ${c.country === 'ma' ? '' : '+ permis international si requis'}</li></ul></div></div></div>
      </div>
      <aside class="book"><div class="panel">
        <div class="muted" style="font-size:.85rem">À partir de</div>
        <div class="big">${fmt(c.price.day, c.currency)} <small class="muted" style="font-size:1rem;font-weight:500">/ jour</small></div>
        <form id="bookForm" style="margin-top:16px">
          <div class="row2"><div class="field"><label>Départ</label><input type="date" name="from" value="${from}" min="${today()}" required></div><div class="field"><label>Retour</label><input type="date" name="to" value="${to}" min="${today()}" required></div></div>
          <div class="field"><label>Lieu de prise en charge</label><select name="place">${['Livraison à mon adresse / hôtel', ...city.areas].map((a) => `<option>${esc(a)}</option>`).join('')}</select></div>
          <div class="row2"><div class="field"><label>Votre nom</label><input name="name" placeholder="Nom complet" autocomplete="name"></div><div class="field"><label>Téléphone</label><input name="phone" placeholder="+…" autocomplete="tel"></div></div>
          <div class="summary" id="summary"></div>
          <a class="btn btn-wa lg" style="width:100%" id="bookWa" target="_blank" rel="noopener" href="#">Réserver sur WhatsApp</a>
          <p class="muted" style="font-size:.8rem;margin:10px 0 0;text-align:center">Aucun paiement maintenant. Confirmation de disponibilité en quelques minutes.</p>
        </form>
      </div>
      <div class="panel" style="display:flex;gap:12px;align-items:center"><div style="font-size:1.8rem">🛡️</div><div style="font-size:.88rem"><b>Agence partenaire vérifiée</b><br><span class="muted">Licence, assurance et état des véhicules contrôlés par Drivora.</span></div></div></aside>
    </section>
    ${similar.length ? `<section class="wrap"><div class="sec-head"><h2>Voitures similaires à ${city.name}</h2><a class="btn ghost" href="#/location/${city.slug}?cat=${c.category}">Voir tout →</a></div><div class="grid">${similar.map((s) => card(s)).join('')}</div></section>` : ''}`;
  }
  function bindCar(id) {
    const c = carBy[id], f = $('#bookForm'); if (!f) return;
    const upd = () => {
      const d = Object.fromEntries(new FormData(f));
      const days = daysBetween(d.from, d.to);
      const q = quote(c, days);
      $('#summary').innerHTML = `<div><span>Durée</span><b>${days} jour${days > 1 ? 's' : ''}</b></div><div><span>Tarif appliqué</span><span>${q.label}</span></div><div><span>Kilométrage inclus</span><span>${days >= 28 ? Math.round(c.km.month / 30 * days) : c.km.day * days} km</span></div><div><span>Caution</span><span>${c.deposit ? fmt(c.deposit, c.currency) : 'Aucune'}</span></div><div class="tot"><span>Total estimé</span><span>${fmt(q.total, c.currency)}</span></div>`;
      return { d, days, q };
    };
    const link = () => {
      const { d, days, q } = upd();
      const city = cityBy[c.city];
      const msg = [`Bonjour Drivora, je souhaite réserver :`, ``, `🚗 ${carName(c)} (${c.color}) — réf. ${c.ref}`, `📍 ${city.name} — ${d.place}`, `📅 Du ${d.from} au ${d.to} (${days} jour${days > 1 ? 's' : ''})`, `💰 Total estimé : ${fmt(q.total, c.currency)} (${q.label})`, d.name ? `👤 ${d.name}` : '', d.phone ? `📞 ${d.phone}` : '', ``, `Pouvez-vous me confirmer la disponibilité ?`].filter((l, i, a) => l !== '' || (a[i - 1] !== '')).join('\n');
      $('#bookWa').href = waLink(msg, c.country);
    };
    f.addEventListener('input', link); f.addEventListener('change', link); link();
    f.addEventListener('submit', (e) => { e.preventDefault(); $('#bookWa').click(); });
  }

  // ---------- Pages éditoriales ----------
  const page = (title, crumb, body, eyebrow = '') => (document.title = `${title.replace(/<[^>]+>/g, '')} | Drivora`, `<section class="wrap page-head"><div class="crumbs"><a href="#/">Accueil</a> / ${crumb}</div>${eyebrow ? `<span class="eyebrow">${eyebrow}</span>` : ''}<h1 style="font-size:clamp(1.9rem,4vw,3rem)">${title}</h1></section><section class="wrap prose">${body}</section>`);

  function viewHow() {
    return page('Comment ça marche', 'Comment ça marche', `
      <p style="font-size:1.1rem">Drivora rassemble les meilleures agences de location locales sur une seule plateforme. Vous choisissez, nous nous occupons du reste — sur WhatsApp.</p>
      <div class="steps" style="grid-template-columns:1fr 1fr;margin:30px 0">${STEPS.map(([t, d]) => `<div class="step"><h3>${t}</h3><p class="muted" style="margin:0">${d}</p></div>`).join('')}</div>
      <h2>Pourquoi passer par Drivora plutôt que directement par une agence ?</h2>
      <ul class="list-check"><li>Un seul interlocuteur pour comparer des centaines de voitures.</li><li>Nous négocions les meilleurs tarifs avec nos partenaires : le prix affiché n'est jamais plus cher qu'en direct.</li><li>Si l'agence ne peut pas livrer, nous trouvons une voiture équivalente ailleurs.</li><li>Une médiation en cas de litige sur la caution ou l'état du véhicule.</li></ul>
      <h2>Paiement</h2><p>Aucun paiement n'est demandé sur le site. Vous réglez la location à l'agence au moment de la livraison. ${esc(CFG.commissionNote)}</p>
      <p><a class="btn btn-wa lg" target="_blank" rel="noopener" href="${waLink('Bonjour Drivora, je souhaite réserver une voiture.')}">Démarrer sur WhatsApp</a></p>`, 'Le service');
  }
  function viewPartners() {
    return page('Devenez agence partenaire', 'Devenir partenaire', `
      <p style="font-size:1.1rem">Vous êtes une agence de location à Dubaï, Riyad, Mascate, Casablanca ou Marrakech ? Recevez des clients qualifiés sans investir un dirham en publicité.</p>
      <div class="why" style="margin:24px 0">${[['Zéro abonnement', 'Vous ne payez qu\'une commission sur les locations réellement effectuées.'], ['Clients qualifiés', 'Nos conseillers filtrent les demandes : dates, budget, documents.'], ['Vous gardez la main', 'Vous fixez vos prix, vos conditions et confirmez chaque réservation.']].map(([t, d]) => `<div style="border-color:var(--line);background:var(--paper)"><b style="color:var(--ink)">${t}</b><span class="muted">${d}</span></div>`).join('')}</div>
      <div class="panel"><h3>Inscrire mon agence</h3><form id="partnerForm">
        <div class="two"><div class="field"><label>Nom de l'agence</label><input name="agency" required></div><div class="field"><label>Ville</label><select name="city">${countries.flatMap((co) => co.cities.map((ci) => `<option>${ci.name} (${co.short})</option>`)).join('')}</select></div></div>
        <div class="two"><div class="field"><label>Nombre de véhicules</label><input name="fleet" type="number" min="1"></div><div class="field"><label>Contact (nom & téléphone)</label><input name="contact" required></div></div>
        <div class="field"><label>Catégories proposées</label><input name="cats" placeholder="Économique, SUV, luxe…"></div>
        <a class="btn btn-wa lg" id="partnerWa" target="_blank" rel="noopener" href="#">Envoyer ma demande sur WhatsApp</a></form></div>`, 'Agences');
  }
  function liveWa(formId, linkId, build) {
    const f = $(formId); if (!f) return;
    const u = () => { $(linkId).href = waLink(build(Object.fromEntries(new FormData(f)))); };
    f.addEventListener('input', u); f.addEventListener('change', u); u();
    f.addEventListener('submit', (e) => { e.preventDefault(); $(linkId).click(); });
  }
  const bindPartners = () => liveWa('#partnerForm', '#partnerWa', (d) => `Bonjour Drivora, je souhaite devenir partenaire.\nAgence : ${d.agency || '-'}\nVille : ${d.city}\nFlotte : ${d.fleet || '-'} véhicules\nCatégories : ${d.cats || '-'}\nContact : ${d.contact || '-'}`);
  function viewFaq() {
    return page('Questions fréquentes', 'FAQ', `<div class="faq">${FAQ.map(faqItem).join('')}</div><p style="margin-top:24px"><a class="btn btn-wa" target="_blank" rel="noopener" href="${waLink('Bonjour Drivora, j\'ai une question.')}">Une autre question ? Écrivez-nous</a></p>`, 'Aide');
  }
  function viewContact() {
    const co = CFG.company;
    return page('Contact', 'Contact', `
      <div class="two"><div class="panel"><h3>WhatsApp (recommandé)</h3><p class="muted">Réponse en moins de 10 minutes, 7j/7 de 8 h à minuit.</p>${countries.map((c) => `<p><a class="btn btn-wa sm" target="_blank" rel="noopener" href="${waLink('Bonjour Drivora.', c.code)}">${c.flag} ${c.name}</a></p>`).join('')}</div>
      <div class="panel"><h3>Société</h3><p><b>${esc(co.name)}</b><br>${esc(co.address)}<br>${esc(co.registration)}</p><p>E-mail : <a href="mailto:${esc(CFG.email)}">${esc(CFG.email)}</a><br>Téléphone : ${esc(CFG.phoneDisplay)}</p></div></div>
      <div class="panel" style="margin-top:20px"><h3>Envoyer une demande</h3><form id="contactForm"><div class="two"><div class="field"><label>Nom</label><input name="name" required></div><div class="field"><label>Ville</label><select name="city">${countries.flatMap((c) => c.cities.map((ci) => `<option>${ci.name}</option>`)).join('')}</select></div></div><div class="field"><label>Message</label><textarea name="msg" rows="4" required></textarea></div><a class="btn btn-wa" id="contactWa" target="_blank" rel="noopener" href="#">Envoyer sur WhatsApp</a></form></div>`, 'Nous joindre');
  }
  const bindContact = () => liveWa('#contactForm', '#contactWa', (d) => `Bonjour Drivora, je suis ${d.name || '…'} (${d.city}).\n${d.msg || ''}`);
  function viewAbout() {
    return page('À propos de Drivora', 'À propos', `
      <p style="font-size:1.1rem">Drivora est née d'un constat simple : louer une voiture au Moyen-Orient et au Maroc prend trop de temps. Des dizaines d'agences, des prix opaques, des cautions surprises.</p>
      <p>Nous avons sélectionné des agences locales fiables dans ${countries.length} pays et ${countries.reduce((a, c) => a + c.cities.length, 0)} villes, et nous affichons leurs voitures avec des prix clairs. Notre équipe de conseillers répond sur WhatsApp, vérifie la disponibilité et vous accompagne jusqu'à la restitution du véhicule.</p>
      <div class="cities" style="grid-template-columns:repeat(2,1fr);margin-top:24px">${countries.map((c) => `<a class="city" href="#/pays/${c.code}"><div><b>${c.name}</b><small>${c.cities.map((x) => x.name).join(' · ')}</small></div><span class="fl">${c.flag}</span></a>`).join('')}</div>`, 'Notre histoire');
  }
  function viewBrands() {
    const all = topMakes(countryCars(), 99);
    return page(`Toutes les marques en ${countryBy[country].name}`, 'Marques', `<div class="brands" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${all.map(([m, n]) => `<a class="brand" href="#/marque/${encodeURIComponent(m)}">${esc(m)}<small>${n} voitures</small></a>`).join('')}</div>`, 'Marques');
  }

  // Pages légales
  function legal(kind) {
    const co = CFG.company, B = CFG.brand;
    const L = {
      'mentions-legales': ['Mentions légales', `
        <div class="panel"><h2 style="margin-top:0">Éditeur du site</h2><p>Le site ${B} est édité par <b>${esc(co.name)}</b>, ${esc(co.form)} au capital de ${esc(co.capital)}, immatriculée sous le numéro ${esc(co.registration)}, identifiant fiscal ${esc(co.taxId)}, dont le siège social est situé ${esc(co.address)}.</p><p>Directeur de la publication : ${esc(co.director)}.<br>Contact : ${esc(CFG.email)} — ${esc(CFG.phoneDisplay)}.</p></div>
        <h2>Hébergement</h2><p>${esc(co.host)}</p>
        <h2>Activité</h2><p>${B} exerce une activité d'intermédiaire (plateforme de mise en relation) entre des clients et des sociétés de location de véhicules dûment autorisées dans leur pays. ${B} n'est pas propriétaire des véhicules présentés et n'est pas partie au contrat de location conclu entre le client et l'agence.</p>
        <h2>Propriété intellectuelle</h2><p>La marque ${B}, le logo, la charte graphique, les textes et illustrations du site sont la propriété exclusive de ${esc(co.name)}. Toute reproduction sans autorisation écrite est interdite. Les noms de marques automobiles cités appartiennent à leurs titulaires respectifs et sont utilisés à titre purement descriptif.</p>
        <h2>Responsabilité</h2><p>Les informations (prix, disponibilités, caractéristiques) sont communiquées par les agences partenaires et peuvent évoluer. Elles sont confirmées au client avant toute réservation. Les illustrations des véhicules sont non contractuelles.</p>`],
      cgu: ['Conditions générales d\'utilisation', `
        <h2>1. Objet</h2><p>Les présentes conditions régissent l'utilisation du site ${B} et du service de mise en relation proposé par ${esc(co.name)} entre les utilisateurs (« Clients ») et les sociétés de location de véhicules partenaires (« Agences »).</p>
        <h2>2. Rôle de ${B}</h2><p>${B} agit en qualité d'intermédiaire. Le contrat de location est conclu directement entre le Client et l'Agence, qui reste seule responsable du véhicule, de son assurance, de sa conformité et de l'exécution de la location. ${esc(CFG.commissionNote)}</p>
        <h2>3. Demande de réservation</h2><p>Les demandes sont transmises via WhatsApp. Une réservation n'est ferme qu'après confirmation écrite de ${B} indiquant le véhicule, les dates, le prix, la caution et le lieu de livraison.</p>
        <h2>4. Prix et paiement</h2><p>Les prix sont indiqués en monnaie locale (AED, SAR, OMR, MAD), toutes taxes comprises lorsque la loi l'exige. Aucun paiement n'est effectué sur le site : le Client règle l'Agence à la remise du véhicule. Les frais additionnels (carburant, péages Salik/Darb, amendes, kilomètres supplémentaires, options) sont à la charge du Client selon les conditions de l'Agence.</p>
        <h2>5. Caution</h2><p>L'Agence peut exiger une caution dont le montant est indiqué sur l'annonce. Elle est restituée selon les délais de l'Agence, après vérification des amendes et dommages éventuels.</p>
        <h2>6. Annulation</h2><p>Sauf mention contraire confirmée lors de la réservation, l'annulation est gratuite jusqu'à 24 heures avant la prise en charge.</p>
        <h2>7. Obligations du Client</h2><p>Le Client s'engage à fournir des informations exactes, à présenter des documents valides (permis, pièce d'identité, passeport) et à respecter le code de la route du pays de location.</p>
        <h2>8. Responsabilité</h2><p>${B} met tout en œuvre pour sélectionner des Agences fiables mais ne saurait être tenu responsable des manquements de l'Agence. ${B} propose une médiation amiable en cas de différend.</p>
        <h2>9. Droit applicable</h2><p>Les présentes conditions sont soumises au droit du pays du siège de ${esc(co.name)}. À défaut d'accord amiable, les tribunaux compétents de ce ressort seront seuls compétents.</p>`],
      confidentialite: ['Politique de confidentialité', `
        <p>${esc(co.name)} attache une grande importance à la protection de vos données, conformément aux réglementations applicables (Loi marocaine n° 09-08, PDPL des Émirats arabes unis, PDPL saoudienne, loi omanaise sur la protection des données personnelles et, le cas échéant, RGPD).</p>
        <h2>Données collectées</h2><p>Nom, numéro de téléphone, dates et lieu de location, échanges WhatsApp, et données de navigation anonymisées.</p>
        <h2>Finalités</h2><ul class="list-check"><li>Traiter votre demande et vérifier la disponibilité auprès des Agences.</li><li>Transmettre à l'Agence retenue les informations nécessaires à la location.</li><li>Améliorer le service et mesurer l'audience (avec votre consentement).</li></ul>
        <h2>Destinataires</h2><p>Uniquement l'Agence partenaire choisie pour votre location et nos prestataires techniques. Vos données ne sont jamais vendues.</p>
        <h2>Durée de conservation</h2><p>3 ans après le dernier contact, sauf obligation légale contraire.</p>
        <h2>Vos droits</h2><p>Accès, rectification, opposition et suppression : écrivez à ${esc(CFG.email)}.</p>`],
      cookies: ['Politique cookies', `
        <p>Le site utilise des cookies strictement nécessaires (mémorisation du pays choisi et de vos préférences) et, avec votre accord, des cookies de mesure d'audience et publicitaires.</p>
        <h2>Gérer vos choix</h2><p>Vous pouvez modifier votre choix à tout moment :</p><p><button class="btn ghost" id="resetCookies">Réinitialiser mes préférences cookies</button></p>`],
    };
    const [t, b] = L[kind];
    document.title = `${t} | Drivora`;
    return page(t, t, b, 'Informations légales');
  }

  function view404() {
    return page('Page introuvable', '404', `<p>Cette page n'existe pas ou la voiture n'est plus disponible.</p><a class="btn" href="#/">Retour à l'accueil</a>`);
  }

  // ---------- Routeur ----------
  function parse() {
    const h = location.hash.slice(1) || '/';
    const [path, qs] = h.split('?');
    return { path, parts: path.split('/').filter(Boolean).map(decodeURIComponent), params: Object.fromEntries(new URLSearchParams(qs || '')) };
  }
  function route(keepScroll) {
    const { path, parts, params } = parse();
    const [a, b] = parts;
    let html, after;
    const co = countryBy[country];
    $$('.nav a').forEach((l) => l.classList.toggle('on', l.getAttribute('href') === '#' + path));
    $('#nav').classList.remove('open');

    if (!a) { html = viewHome(); after = bindSearch; }
    else if (a === 'pays' && countryBy[b]) {
      setCountry(b);
      html = viewHome(); after = bindSearch;
    } else if (a === 'location' && cityBy[b]) {
      const ci = cityBy[b]; if (ci.country !== country) setCountry(ci.country);
      const base = DB.cars.filter((c) => c.city === b);
      const cat = params.cat ? CATS[params.cat]?.plural.toLowerCase() : 'voitures';
      document.title = `Location ${cat} ${ci.name} dès ${fmt(Math.min(...base.map((c) => c.price.day)), base[0].currency)}/jour | Drivora`;
      html = viewListing({ title: `Location de ${cat} à ${ci.name}`, subtitle: `${base.length} voitures disponibles chez nos agences partenaires à ${ci.name}. Livraison à ${ci.areas.slice(0, 3).join(', ')} et partout en ville.`, crumbs: `<a href="#/">Accueil</a> / <a href="#/pays/${ci.country}">${countryBy[ci.country].name}</a> / ${ci.name}`, base, params, fixed: { city: b } });
      after = () => bindListing(path, params);
    } else if (a === 'categorie' && CATS[b]) {
      const base = countryCars().filter((c) => c.category === b);
      document.title = `${CATS[b].plural} à louer — ${co.name} | Drivora`;
      html = viewListing({ title: `${CATS[b].plural} à louer en ${co.name}`, subtitle: CATS[b].desc, crumbs: `<a href="#/">Accueil</a> / ${co.name} / ${CATS[b].name}`, base, params, fixed: { cat: b } });
      after = () => bindListing(path, params);
    } else if (a === 'marque' && b) {
      const base = countryCars().filter((c) => c.make === b);
      document.title = `Location ${b} — ${co.name} | Drivora`;
      html = base.length ? viewListing({ title: `Louer une ${esc(b)} en ${co.name}`, subtitle: `Tous les modèles ${esc(b)} disponibles chez nos partenaires.`, crumbs: `<a href="#/">Accueil</a> / <a href="#/marques">Marques</a> / ${esc(b)}`, base, params, fixed: { make: b } }) : view404();
      after = () => bindListing(path, params);
    } else if (a === 'voitures' || a === 'mensuel') {
      const monthly = a === 'mensuel';
      const p = monthly ? { period: 'month', sort: 'month', ...params } : params;
      document.title = `${monthly ? 'Location voiture au mois' : 'Toutes les voitures'} — ${co.name} | Drivora`;
      html = viewListing({ title: monthly ? `Location longue durée au mois en ${co.name}` : `Toutes les voitures en ${co.name}`, subtitle: monthly ? 'Les meilleurs tarifs mensuels, kilométrage généreux et entretien inclus.' : `${countryCars().length} voitures dans ${co.cities.length} villes.`, crumbs: `<a href="#/">Accueil</a> / ${co.name}`, base: countryCars(), params: p });
      after = () => bindListing(path, p);
    } else if (a === 'voiture') { html = viewCar(b, params); after = () => bindCar(b); }
    else if (a === 'comment-ca-marche') html = viewHow();
    else if (a === 'partenaires') { html = viewPartners(); after = bindPartners; }
    else if (a === 'faq') html = viewFaq();
    else if (a === 'contact') { html = viewContact(); after = bindContact; }
    else if (a === 'a-propos') html = viewAbout();
    else if (a === 'marques') html = viewBrands();
    else if (['mentions-legales', 'cgu', 'confidentialite', 'cookies'].includes(a)) { html = legal(a); after = () => $('#resetCookies')?.addEventListener('click', () => { store.del('dv_cookie'); $('#cookie').hidden = false; }); }
    else html = view404();

    main.innerHTML = html;
    after && after();
    if (!keepScroll) window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', () => route());
  renderChrome();
  route();

  // Cookies
  if (!store.get('dv_cookie')) $('#cookie').hidden = false;
  $$('[data-cookie]').forEach((b) => b.addEventListener('click', () => { store.set('dv_cookie', b.dataset.cookie); $('#cookie').hidden = true; }));
})();
