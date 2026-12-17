// Télécharge une photo sous licence libre (Wikimedia Commons) par modèle et écrit data/photos.json avec les crédits.
// Usage : NODE_USE_ENV_PROXY=1 node scripts/fetch-photos.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const UA = { 'User-Agent': 'CarCatalogPhotoFetcher/1.0 (static site build script)' };
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const TITLE = {
  'MG 5': 'MG 5', 'Nissan Sunny': 'Nissan Almera (N18)', 'Mini Cooper Convertible': 'Mini Convertible (F57)', 'Mercedes-Benz C 200 Convertible': 'Mercedes-Benz C-Class Cabriolet', 'Ford Mustang Convertible': 'Ford Mustang convertible', 'GMC Yukon Denali': 'GMC Yukon Denali', 'Mercedes-Maybach S 580': 'Maybach S-Class', 'BMW 520i': 'BMW 5 Series (G30)', 'BMW 740Li': 'BMW 7 Series (G11)', 'BMW M4 Competition': 'BMW M4', 'Mercedes-Benz C 200': 'Mercedes-Benz C-Class (W206)', 'Mercedes-Benz E 300': 'Mercedes-Benz E-Class (W213)',
  'Mercedes-Benz S 500': 'Mercedes-Benz S-Class (W223)', 'Mercedes-Benz G 63 AMG': 'Mercedes-Benz G-Class', 
  'Mercedes-Benz A-Class': 'Mercedes-Benz A-Class (W177)', 'Mercedes-Benz C-Class': 'Mercedes-Benz C-Class (W206)', 'Mercedes-Benz GLE Coupé': 'Mercedes-Benz GLE', 'Mercedes-Benz Vito': 'Mercedes-Benz Vito', 'Mercedes-AMG GT': 'Mercedes-AMG GT',
  'Land Rover Range Rover Vogue': 'Range Rover (L460)', 'Land Rover Range Rover Sport': 'Range Rover Sport', 'Land Rover Range Rover Sport SVR': 'Range Rover Sport', 'Land Rover Range Rover Evoque': 'Range Rover Evoque',
  'Toyota Land Cruiser VXR': 'Toyota Land Cruiser (J300)', 'Toyota Hiace': 'Toyota HiAce', 'Porsche 911 Carrera S': 'Porsche 992', 'Porsche 911 GT3 RS': 'Porsche 911 GT3', 'Porsche Cayenne Coupé': 'Porsche Cayenne',
  'Lamborghini Urus SE': 'Lamborghini Urus', 'Lamborghini Huracán EVO': 'Lamborghini Huracán', 'Lamborghini Huracán STO': 'Lamborghini Huracán', 'Rolls-Royce Cullinan Black Badge': 'Rolls-Royce Cullinan', 'Rolls-Royce Ghost': 'Rolls-Royce Ghost',
  'Ford Mustang GT': 'Ford Mustang (sixth generation)', 'Ford Bronco': 'Ford Bronco (sixth generation)', 'Chevrolet Corvette C8': 'Chevrolet Corvette (C8)',
  'Chevrolet Camaro': 'Chevrolet Camaro (sixth generation)', 'Audi R8 V10': 'Audi R8 (Type 4S)', 'Jeep Wrangler Unlimited': 'Jeep Wrangler (JL)', 'Hyundai Grand i10': 'Hyundai i10', 'Kia K5': 'Kia K5',
  'Dodge Challenger': 'Dodge Challenger (2008)', 'Nissan Patrol': 'Nissan Patrol', 'Citroën C3': 'Citroën C3', 'Fiat 500': 'Fiat 500 (2007)', 'Mitsubishi Attrage': 'Mitsubishi Mirage', 'Hyundai Staria': 'Hyundai Staria', 'Volkswagen Touareg': 'Volkswagen Touareg',
};
const FREE = /^(cc[ -]by|cc0|public domain|pd|attribution|gfdl|fal)/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  for (let i = 0; i < 6; i++) {
    const r = await fetch(url, { headers: UA });
    if (r.status === 429 || r.status >= 500) { const w = Math.min(120, Number(r.headers.get('retry-after')) || 10 * (i + 1)); console.log(`  attente ${w}s (${r.status})`); await sleep(w * 1000); continue; }
    if (!r.ok) throw new Error(r.status); return r;
  }
  throw new Error('limite de requêtes');
}
const api = async (host, params) => (await get(`https://${host}/w/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`)).json();
const strip = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const seed = JSON.parse(readFileSync(join(ROOT, 'data/seed.json'), 'utf8'));
const models = [...new Set(seed.cars.map((c) => `${c.make} ${c.model}`))].sort();
const outFile = join(ROOT, 'data/photos.json');
const photos = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : {};
mkdirSync(join(ROOT, 'public/photos'), { recursive: true });
const missing = [];
const todo = models.filter((n) => !photos[slug(n)]);
const chunks = (arr, n) => arr.length ? [arr.slice(0, n), ...chunks(arr.slice(n), n)] : [];
// 1) image principale de chaque article Wikipédia (requêtes groupées)
const fileOf = {};
for (const group of chunks([...new Set(todo.map((n) => TITLE[n] || n))], 40)) {
  const w = await api('en.wikipedia.org', { action: 'query', titles: group.join('|'), prop: 'pageimages', piprop: 'name', pilimit: '50', redirects: '1' });
  const back = {}; group.forEach((t) => (back[t] = t));
  (w.query.normalized || []).forEach((x) => { Object.keys(back).forEach((k) => { if (back[k] === x.from) back[k] = x.to; }); });
  (w.query.redirects || []).forEach((x) => { Object.keys(back).forEach((k) => { if (back[k] === x.from) back[k] = x.to; }); });
  const byTitle = Object.fromEntries(w.query.pages.map((p) => [p.title, p.pageimage]));
  group.forEach((t) => { if (byTitle[back[t]]) fileOf[t] = byTitle[back[t]]; });
  await sleep(1500);
}
// 2) licence, auteur et miniature sur Commons (requêtes groupées)
const info = {};
for (const group of chunks([...new Set(Object.values(fileOf))], 40)) {
  const c = await api('commons.wikimedia.org', { action: 'query', titles: group.map((f) => `File:${f}`).join('|'), prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: '960' });
  const norm = Object.fromEntries((c.query.normalized || []).map((x) => [x.to, x.from]));
  c.query.pages.forEach((p) => { if (p.imageinfo) info[(norm[p.title] || p.title).replace(/^File:/, '')] = p.imageinfo[0]; });
  await sleep(1500);
}
// 3) téléchargement
for (const name of todo) {
  const key = slug(name);
  try {
    const file = fileOf[TITLE[name] || name]; if (!file) throw new Error('pas d\'image');
    const ii = info[file] || info[file.replace(/_/g, ' ')]; if (!ii) throw new Error('fichier hors Commons');
    const m = ii.extmetadata || {}, lic = strip(m.LicenseShortName && m.LicenseShortName.value);
    if (!FREE.test(lic)) throw new Error(`licence non libre : ${lic}`);
    if (!/jpeg|png|webp/.test(ii.mime)) throw new Error(`format ${ii.mime}`);
    const img = await get(ii.thumburl);
    const ext = ii.mime.includes('png') ? 'png' : ii.mime.includes('webp') ? 'webp' : 'jpg';
    writeFileSync(join(ROOT, 'public/photos', `${key}.${ext}`), Buffer.from(await img.arrayBuffer()));
    photos[key] = { file: `/photos/${key}.${ext}`, w: ii.thumbwidth, h: ii.thumbheight, author: strip(m.Artist && m.Artist.value).slice(0, 120) || 'Wikimedia Commons', license: lic, licenseUrl: (m.LicenseUrl && m.LicenseUrl.value) || '', source: ii.descriptionurl, title: name };
    writeFileSync(outFile, JSON.stringify(photos, null, 1));
    console.log('ok  ', name, '|', lic);
  } catch (e) { missing.push(name); console.log('MISS', name, '|', e.message); }
  await sleep(700);
}
writeFileSync(outFile, JSON.stringify(photos, null, 1));
console.log(`${Object.keys(photos).length}/${models.length} photos. Manquantes : ${missing.join(', ') || 'aucune'}`);
