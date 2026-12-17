// Génère le site statique dans dist/ : une page HTML par langue et par URL, sitemap, robots, llms.txt.
// Les données viennent de la base Supabase (repli : data/seed.json). Usage : node scripts/build.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const Core = require('../src/core.js');
const CFG = JSON.parse(readFileSync(join(ROOT, 'site.config.json'), 'utf8'));
const BASE = (process.env.SITE_URL || CFG.siteUrl).replace(/\/$/, '');
const DIST = join(ROOT, 'dist');
const today = new Date().toISOString().slice(0, 10);

async function sb(path) {
  const r = await fetch(`${CFG.supabaseUrl}/rest/v1/${path}`, { headers: { apikey: CFG.supabaseKey, Authorization: `Bearer ${CFG.supabaseKey}` } });
  if (!r.ok) throw new Error(`${path} → ${r.status}`);
  return r.json();
}
async function loadData() {
  try {
    const [countries, cities, settingsRows] = await Promise.all([sb('countries?select=*&order=sort'), sb('cities?select=*&order=sort'), sb('settings?select=key,value')]);
    const cars = [];
    for (let from = 0; ; from += 1000) {
      const page = await sb(`cars?select=*&active=eq.true&order=id&offset=${from}&limit=1000`);
      cars.push(...page); if (page.length < 1000) break;
    }
    if (!cars.length) throw new Error('aucune voiture');
    console.log(`Données Supabase : ${cars.length} voitures`);
    return { countries, cities, cars, settings: Object.fromEntries(settingsRows.map((s) => [s.key, s.value])) };
  } catch (e) {
    console.warn(`Supabase indisponible (${e.message}) — utilisation de data/seed.json`);
    const s = JSON.parse(readFileSync(join(ROOT, 'data/seed.json'), 'utf8'));
    return { ...s, settings: Object.fromEntries(s.settings.map((x) => [x.key, x.value])) };
  }
}

const D = await loadData();
D.photos = existsSync(join(ROOT, 'data/photos.json')) ? JSON.parse(readFileSync(join(ROOT, 'data/photos.json'), 'utf8')) : {};
const core = Core.create(D, { base: BASE, today });
const { LANGS, T } = Core;
const rates = D.settings.rates || {};

rmSync(DIST, { recursive: true, force: true });
const out = (rel, content) => { const f = join(DIST, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, content); };

const v = Date.now().toString(36);
const fonts = (lang) => `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700${lang === 'ar' ? '&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700' : ''}&display=swap" rel="stylesheet">`;
const ICON = `<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">`;

function pageHTML(lang, r) {
  const m = core.render(lang, r);
  const { header, footer } = core.chrome(lang, r, m.code);
  const page = { lang, type: r.type, country: m.code, cur: core.countryBy[m.code].currency, rates, sb: [CFG.supabaseUrl, CFG.supabaseKey] };
  return `<!DOCTYPE html><html lang="${lang}" dir="${T[lang].dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${core.head(lang, r, m)}<meta name="theme-color" content="#0B1320">${ICON}${fonts(lang)}<link rel="stylesheet" href="/assets/style.css?${v}"></head><body>${header}<main id="main">${m.main}</main>${footer}<script>window.PAGE=${JSON.stringify(page)}</script><script src="/assets/i18n.js?${v}" defer></script><script src="/assets/core.js?${v}" defer></script><script src="/assets/app.js?${v}" defer></script></body></html>`;
}

const routes = core.routes();
const urls = [];
for (const lang of LANGS) for (const r of routes) {
  const u = core.url(lang, r);
  out(join(u, 'index.html'), pageHTML(lang, r));
  urls.push({ u, r });
}
// 404 par langue + racine
for (const lang of LANGS) out(`${lang}/404.html`, pageHTML(lang, { type: '404' }));
out('404.html', pageHTML('en', { type: '404' }));
out('index.html', `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Drivora — Car rental in Dubai, Riyadh, Muscat and Marrakech</title><meta name="description" content="${Core.esc(T.en.m_home_d)}"><link rel="canonical" href="${BASE}/en/">${LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${BASE}/${l}/">`).join('')}<link rel="alternate" hreflang="x-default" href="${BASE}/en/">${ICON}<script>(function(){var s;try{s=localStorage.getItem('dv_lang')}catch(e){}var n=(navigator.languages||[navigator.language||'en']).map(function(x){return x.slice(0,2)});var l=s||n.filter(function(x){return ['fr','en','ar'].indexOf(x)>-1})[0]||'en';location.replace('/'+l+'/')})()</script></head><body><h1>Drivora</h1><ul>${LANGS.map((l) => `<li><a href="/${l}/" hreflang="${l}">${T[l].langName}</a></li>`).join('')}</ul></body></html>`);

// Ressources
mkdirSync(join(DIST, 'assets'), { recursive: true });
for (const f of ['i18n.js', 'core.js', 'app.js', 'style.css']) cpSync(join(ROOT, 'src', f), join(DIST, 'assets', f));
cpSync(join(ROOT, 'public'), DIST, { recursive: true });
cpSync(join(ROOT, 'admin'), join(DIST, 'admin'), { recursive: true });
writeFileSync(join(DIST, 'admin/config.js'), `window.ADMIN_CFG=${JSON.stringify({ url: CFG.supabaseUrl, key: CFG.supabaseKey, site: BASE })};`);

// Données de repli pour le navigateur
const slimPhotos = Object.fromEntries(Object.entries(D.photos).map(([k, p]) => [k, { file: p.file, w: p.w, h: p.h, author: p.author }]));
out('data/base.json', JSON.stringify({ countries: D.countries, cities: D.cities, settings: D.settings, photos: slimPhotos }));
for (const co of core.countries) out(`data/cars-${co.code}.json`, JSON.stringify(core.cars.filter((c) => c.country === co.code)));

// Sitemap (avec alternates hreflang), robots, llms.txt
const alt = (r) => LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${core.abs(l, r)}"/>`).join('');
const prio = { home: '1.0', country: '0.9', city: '0.9', citycat: '0.8', cat: '0.7', cars: '0.7', monthly: '0.7', brand: '0.6', car: '0.5', brands: '0.4', page: '0.3' };
out('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.map(({ u, r }) => `<url><loc>${BASE}${u}</loc><lastmod>${today}</lastmod><priority>${prio[r.type]}</priority>${alt(r)}</url>`).join('\n')}\n</urlset>\n`);
out('robots.txt', `User-agent: *\nAllow: /\nDisallow: /admin/\n\n# Moteurs de réponse IA : accès autorisé\n${['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended', 'CCBot'].map((b) => `User-agent: ${b}\nAllow: /\nDisallow: /admin/\n`).join('\n')}\nSitemap: ${BASE}/sitemap.xml\n`);

const en = (o) => core.nm(o, 'en');
const cityFacts = core.cityList.map((ci) => {
  const l = core.cars.filter((c) => c.city_slug === ci.slug); if (!l.length) return '';
  const cur = l[0].currency, min = (k) => { const x = l.filter((c) => !k || c.category === k); return x.length ? `${cur} ${Math.min(...x.map((c) => +c.price_day))}` : null; };
  const parts = [['economy', 'economy'], ['SUV', 'suv'], ['luxury', 'luxury'], ['sports', 'sports']].map(([n, k]) => (min(k) ? `${n} from ${min(k)}/day` : '')).filter(Boolean).join(', ');
  return `- [Car rental in ${en(ci)}, ${en(core.countryBy[ci.country_code])}](${core.abs('en', { type: 'city', country: ci.country_code, city: ci.slug })}): ${l.length} cars; ${parts}; monthly from ${cur} ${Math.min(...l.map((c) => +c.price_month))}.`;
}).filter(Boolean).join('\n');
out('llms.txt', `# Drivora\n\n> Drivora is a car rental marketplace for the United Arab Emirates, Saudi Arabia, Oman and Morocco. It lists cars from licensed local rental companies with day, week and month prices in local currency. Booking is done by WhatsApp message; there is no online payment and no service fee for the customer. Drivora is paid a commission by the rental company.\n\nLast updated: ${today}. Languages: English (/en/), French (/fr/), Arabic (/ar/). ${core.cars.length} cars in ${core.cityList.length} cities.\n\n## How booking works\n\n1. The customer picks a car and taps WhatsApp; the message is pre-filled with the car, city and dates.\n2. A Drivora adviser checks availability with the rental company and confirms the price, deposit and delivery place in writing.\n3. The car is delivered to the hotel, airport or home address. The customer pays the rental company on delivery.\n\n## Cities and price ranges\n\n${cityFacts}\n\n## Key pages\n\n- [How it works](${BASE}/en/how-it-works/)\n- [FAQ](${BASE}/en/faq/)\n- [Become a partner rental company](${BASE}/en/partners/)\n- [Contact](${BASE}/en/contact/)\n- [Terms of use](${BASE}/en/terms/)\n- [Sitemap](${BASE}/sitemap.xml)\n\n## Facts\n\n- Prices are set by the rental companies and shown per day, per week and per month.\n- Typical minimum age: 21 for economy cars and SUVs, 25 for luxury and sports cars.\n- Documents: residents need a local licence and ID; tourists need a passport, visa or entry stamp and their home licence (plus an international permit where required).\n- A refundable deposit may apply; some listings have no deposit.\n`);

console.log(`${urls.length} pages générées (${routes.length} URL × ${LANGS.length} langues) → dist/`);
