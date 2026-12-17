// Importe un inventaire depuis un CSV et remplace la base du site.
// Usage : node site/scripts/import-csv.mjs chemin/vers/inventaire.csv
// Colonnes attendues (mêmes que data/cars.csv) :
// country,city,make,model,category,body,seats,doors,bags,transmission,engine,hp,fuel,color,currency,day,week,month,km_day,km_month,deposit,pickup,perks
// - country : ae | sa | om | ma      - city : slug de ville (dubai, riyadh, muscat, marrakech…)
// - category : economy | suv | luxury | sports | convertible | electric | van
// - body : sedan | hatch | suv | offroad | coupe | convertible | van
// - perks : séparés par " | "        - week / month vides => calculés depuis le prix jour
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = process.argv[2];
if (!file) { console.error('Indiquez le fichier CSV à importer.'); process.exit(1); }

function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',' || ch === ';') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const COLORS = { blanc: '#F4F4F2', white: '#F4F4F2', noir: '#16181D', black: '#16181D', gris: '#8C9198', grey: '#8C9198', gray: '#8C9198', argent: '#C8CCD2', silver: '#C8CCD2', bleu: '#2A55A8', blue: '#2A55A8', rouge: '#C62F2F', red: '#C62F2F', vert: '#2F6B4F', green: '#2F6B4F', jaune: '#F2C230', yellow: '#F2C230', orange: '#F07A2B', beige: '#D7C3A0' };
const db = JSON.parse(readFileSync(join(ROOT, 'data/cars.json'), 'utf8'));
const cities = new Set(db.countries.flatMap((c) => c.cities.map((ci) => ci.slug)));
const [head, ...lines] = parseCSV(readFileSync(file, 'utf8'));
const idx = Object.fromEntries(head.map((h, i) => [h.trim().toLowerCase(), i]));
const num = (v) => Number(String(v ?? '').replace(/[^\d.]/g, '')) || 0;
const errors = [];
const cars = lines.map((r, i) => {
  const g = (k) => (r[idx[k]] ?? '').trim();
  if (!cities.has(g('city'))) errors.push(`Ligne ${i + 2} : ville inconnue « ${g('city')} »`);
  const day = num(g('day'));
  const lux = ['luxury', 'sports', 'convertible'].includes(g('category'));
  return {
    id: `${g('country')}-${g('city')}-${String(i + 1).padStart(4, '0')}`, ref: `DV-${String(i + 1).padStart(5, '0')}`,
    country: g('country'), city: g('city'), make: g('make'), model: g('model'),
    category: g('category') || 'economy', body: g('body') || 'sedan',
    seats: num(g('seats')) || 5, doors: num(g('doors')) || 4, bags: num(g('bags')) || 2,
    transmission: /man/i.test(g('transmission')) ? 'Manuelle' : 'Auto', engine: g('engine'), hp: num(g('hp')), fuel: g('fuel') || 'Essence',
    color: g('color') || 'Blanc', colorHex: COLORS[g('color').toLowerCase()] || '#C8CCD2',
    currency: g('currency'),
    price: { day, week: num(g('week')) || Math.round(day * 6), month: num(g('month')) || Math.round(day * (lux ? 20 : 17)) },
    km: { day: num(g('km_day')) || 250, month: num(g('km_month')) || 4500 },
    deposit: num(g('deposit')), extraKm: lux ? 10 : 1, minDays: 1,
    perks: g('perks') ? g('perks').split('|').map((s) => s.trim()).filter(Boolean) : ['Assurance incluse'],
    pickup: g('pickup') || '', rating: 4.8, reviews: 0, featured: false,
  };
});
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
db.cars = cars; db.generatedAt = new Date().toISOString().slice(0, 10);
writeFileSync(join(ROOT, 'data/cars.json'), JSON.stringify(db, null, 1));
writeFileSync(join(ROOT, 'assets/js/data.js'), `// Importé depuis ${file.split('/').pop()}\nwindow.DB = ${JSON.stringify(db)};\n`);
console.log(`${cars.length} voitures importées.`);
