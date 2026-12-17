// Transforme data/cars.json (ancien format) en lignes pour la base Supabase -> data/seed.json
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const db = JSON.parse(readFileSync(join(ROOT, 'data/cars.json'), 'utf8'));
const CSLUG = { ae: 'uae', sa: 'saudi-arabia', om: 'oman', ma: 'morocco' };
const CNAME = { ae: { fr: 'Émirats arabes unis', en: 'United Arab Emirates', ar: 'الإمارات العربية المتحدة' }, sa: { fr: 'Arabie saoudite', en: 'Saudi Arabia', ar: 'المملكة العربية السعودية' }, om: { fr: 'Oman', en: 'Oman', ar: 'سلطنة عُمان' }, ma: { fr: 'Maroc', en: 'Morocco', ar: 'المغرب' } };
const CITY = {
  dubai: [{ fr: 'Dubaï', en: 'Dubai', ar: 'دبي' }, 25.2048, 55.2708], 'abu-dhabi': [{ fr: 'Abu Dhabi', en: 'Abu Dhabi', ar: 'أبوظبي' }, 24.4539, 54.3773],
  sharjah: [{ fr: 'Sharjah', en: 'Sharjah', ar: 'الشارقة' }, 25.3463, 55.4209], 'ras-al-khaimah': [{ fr: 'Ras Al Khaimah', en: 'Ras Al Khaimah', ar: 'رأس الخيمة' }, 25.8007, 55.9762],
  ajman: [{ fr: 'Ajman', en: 'Ajman', ar: 'عجمان' }, 25.4052, 55.5136], riyadh: [{ fr: 'Riyad', en: 'Riyadh', ar: 'الرياض' }, 24.7136, 46.6753],
  jeddah: [{ fr: 'Djeddah', en: 'Jeddah', ar: 'جدة' }, 21.4858, 39.1925], dammam: [{ fr: 'Dammam', en: 'Dammam', ar: 'الدمام' }, 26.4207, 50.0888],
  muscat: [{ fr: 'Mascate', en: 'Muscat', ar: 'مسقط' }, 23.588, 58.3829], salalah: [{ fr: 'Salalah', en: 'Salalah', ar: 'صلالة' }, 17.0151, 54.0924],
  sohar: [{ fr: 'Sohar', en: 'Sohar', ar: 'صحار' }, 24.3461, 56.7075], casablanca: [{ fr: 'Casablanca', en: 'Casablanca', ar: 'الدار البيضاء' }, 33.5731, -7.5898],
  marrakech: [{ fr: 'Marrakech', en: 'Marrakech', ar: 'مراكش' }, 31.6295, -7.9811], rabat: [{ fr: 'Rabat', en: 'Rabat', ar: 'الرباط' }, 34.0209, -6.8416],
  tanger: [{ fr: 'Tanger', en: 'Tangier', ar: 'طنجة' }, 35.7595, -5.834], agadir: [{ fr: 'Agadir', en: 'Agadir', ar: 'أكادير' }, 30.4278, -9.5981],
  fes: [{ fr: 'Fès', en: 'Fez', ar: 'فاس' }, 34.0181, -5.0078],
};
const area = (a) => a.replace(/^Aéroport (.+)$/, '$1 Airport').replace('Centre-ville', 'City Centre').replace('Front de mer', 'Seafront').replace('Port de Sohar', 'Sohar Port').replace('Gare Rabat Ville', 'Rabat Ville Station').replace('Ville nouvelle', 'Ville Nouvelle').replace('Médina', 'Medina').replace('Port Tanger Med', 'Tanger Med Port');
const FUEL = { Essence: 'petrol', Diesel: 'diesel', Hybride: 'hybrid', 'Électrique': 'electric' };
const COLOR = { Blanc: 'white', Noir: 'black', Gris: 'grey', Argent: 'silver', Bleu: 'blue', Rouge: 'red', Vert: 'green', Jaune: 'yellow', Orange: 'orange', Beige: 'beige' };
const PERK = { 'Livraison gratuite': 'delivery', 'Assurance incluse': 'insurance', 'Sans caution': 'nodeposit', 'Kilométrage illimité possible': 'unlimited', 'Paiement à la livraison': 'payondelivery', 'Siège bébé sur demande': 'babyseat', 'Conducteur additionnel offert': 'extradriver', "Disponible aujourd'hui": 'today' };
const model = (m) => m.replace('Classe A', 'A-Class').replace('Classe C', 'C-Class').replace('Vito 9 places', 'Vito').replace('Cabriolet', 'Convertible');
const engine = (e) => e.replace('Électrique bi-moteur', 'Dual-motor EV').replace('Électrique', 'EV').replace('Hybride', 'Hybrid');
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const countries = db.countries.map((c, i) => ({ code: c.code, slug: CSLUG[c.code], name: CNAME[c.code], currency: c.currency, flag: c.flag, whatsapp: c.wa, active: true, sort: i }));
const cities = db.countries.flatMap((c) => c.cities.map((ci, i) => ({ slug: ci.slug, country_code: c.code, name: CITY[ci.slug][0], areas: ci.areas.map(area), lat: CITY[ci.slug][1], lng: CITY[ci.slug][2], active: true, sort: i })));
const cars = db.cars.map((c) => {
  const m = model(c.model); const refn = c.ref.replace('-', '').toLowerCase();
  return { id: `${slug(c.make + ' ' + m)}-${refn}`, ref: c.ref, city_slug: c.city, make: c.make, model: m, category: c.category, body: c.body, seats: c.seats, doors: c.doors, bags: c.bags,
    transmission: c.transmission === 'Auto' ? 'auto' : 'manual', engine: engine(c.engine), hp: c.hp, fuel: FUEL[c.fuel], color: COLOR[c.color], color_hex: c.colorHex, currency: c.currency,
    price_day: c.price.day, price_week: c.price.week, price_month: c.price.month, km_day: c.km.day, km_month: c.km.month, deposit: c.deposit, extra_km: c.extraKm, min_days: c.minDays,
    perks: c.perks.map((p) => PERK[p]), pickup: area(c.pickup), rating: null, reviews: 0, featured: c.featured, active: true };
});
const settings = [
  { key: 'company', value: { name: '[Raison sociale]', form: '[Forme juridique]', capital: '[Capital social]', registration: '[N° RC / Licence commerciale]', taxId: '[N° TVA / IF / ICE]', address: '[Adresse du siège social]', director: '[Directeur de la publication]', host: 'Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, USA', email: 'contact@drivora.example', phone: '+971 50 000 0000' } },
  { key: 'rates', value: { base: 'USD', USD: 1, AED: 3.6725, SAR: 3.75, OMR: 0.3845, MAD: 10, EUR: 0.92, GBP: 0.79 } },
  { key: 'site', value: { brand: 'Drivora', defaultCountry: 'ae', commission: 20 } },
];
writeFileSync(join(ROOT, 'data/seed.json'), JSON.stringify({ countries, cities, cars, settings }));
console.log(countries.length, cities.length, cars.length, new Set(cars.map((c) => c.id)).size);
