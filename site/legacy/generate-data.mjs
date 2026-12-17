// Génère la base de données des voitures (data/cars.json, data/cars.csv, assets/js/data.js)
// Usage : node site/scripts/generate-data.mjs
// Les prix de référence proviennent d'une veille du marché (UAE, KSA, Oman, Maroc).
// Aucune année de modèle n'est stockée, volontairement.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// ---------- Pays & villes ----------
export const COUNTRIES = [
  { code: 'ae', name: 'Émirats arabes unis', short: 'EAU', flag: '🇦🇪', currency: 'AED', wa: '971500000000',
    cities: [
      { slug: 'dubai', name: 'Dubaï', factor: 1, areas: ['Aéroport DXB', 'Dubai Marina', 'Downtown', 'JBR', 'Business Bay', 'Palm Jumeirah', 'Deira', 'Al Barsha'] },
      { slug: 'abu-dhabi', name: 'Abu Dhabi', factor: 1.05, areas: ['Aéroport AUH', 'Corniche', 'Yas Island', 'Saadiyat', 'Al Reem'] },
      { slug: 'sharjah', name: 'Sharjah', factor: 0.95, areas: ['Aéroport SHJ', 'Al Nahda', 'Al Majaz', 'Al Qasimia'] },
      { slug: 'ras-al-khaimah', name: 'Ras Al Khaimah', factor: 0.97, areas: ['Al Hamra', 'Al Nakheel', 'Mina Al Arab'] },
      { slug: 'ajman', name: 'Ajman', factor: 0.93, areas: ['Ajman Corniche', 'Al Nuaimiya', 'Al Rashidiya'] },
    ] },
  { code: 'sa', name: 'Arabie saoudite', short: 'KSA', flag: '🇸🇦', currency: 'SAR', wa: '966500000000',
    cities: [
      { slug: 'riyadh', name: 'Riyad', factor: 1, areas: ['Aéroport RUH', 'Olaya', 'Al Malqa', 'King Abdullah Financial District'] },
      { slug: 'jeddah', name: 'Djeddah', factor: 1, areas: ['Aéroport JED', 'Corniche', 'Al Rawdah', 'Al Hamra'] },
      { slug: 'dammam', name: 'Dammam', factor: 0.95, areas: ['Aéroport DMM', 'Al Khobar', 'Dhahran'] },
    ] },
  { code: 'om', name: 'Oman', short: 'Oman', flag: '🇴🇲', currency: 'OMR', wa: '96890000000',
    cities: [
      { slug: 'muscat', name: 'Mascate', factor: 1, areas: ['Aéroport MCT', 'Qurm', 'Al Mouj', 'Mall of Oman', 'Muttrah'] },
      { slug: 'salalah', name: 'Salalah', factor: 1.05, areas: ['Aéroport SLL', 'Al Haffa', 'Hawana'] },
      { slug: 'sohar', name: 'Sohar', factor: 0.95, areas: ['Centre-ville', 'Port de Sohar'] },
    ] },
  { code: 'ma', name: 'Maroc', short: 'Maroc', flag: '🇲🇦', currency: 'MAD', wa: '212600000000',
    cities: [
      { slug: 'casablanca', name: 'Casablanca', factor: 1, areas: ['Aéroport Mohammed V', 'Casa Voyageurs', 'Maârif', 'Anfa', 'Ain Diab'] },
      { slug: 'marrakech', name: 'Marrakech', factor: 1.08, areas: ['Aéroport Menara (RAK)', 'Guéliz', 'Hivernage', 'Médina', 'Palmeraie'] },
      { slug: 'rabat', name: 'Rabat', factor: 1, areas: ['Aéroport Rabat-Salé', 'Agdal', 'Hassan', 'Gare Rabat Ville'] },
      { slug: 'tanger', name: 'Tanger', factor: 1, areas: ['Aéroport Ibn Battouta', 'Port Tanger Med', 'Malabata', 'Centre-ville'] },
      { slug: 'agadir', name: 'Agadir', factor: 0.97, areas: ['Aéroport Al Massira', 'Front de mer', 'Talborjt'] },
      { slug: 'fes', name: 'Fès', factor: 0.95, areas: ['Aéroport Fès-Saïss', 'Ville nouvelle', 'Médina'] },
    ] },
];

// Taux de conversion depuis l'AED (catalogue Golfe)
const FX = { AED: 1, SAR: 1.02, OMR: 0.105 };

// ---------- Catalogue Golfe (prix jour de référence en AED) ----------
// [marque, modèle, catégorie, carrosserie, places, portes, bagages, boîte, moteur, ch, carburant, prixJour AED, kmJour, caution AED, villes(optionnel: 'all'|'big'|'dubai')]
const GULF = [
  // Économique
  ['Mitsubishi', 'Attrage', 'economy', 'sedan', 5, 4, 2, 'Auto', '1.2L 3 cyl.', 78, 'Essence', 70, 250, 1000, 'all'],
  ['Nissan', 'Sunny', 'economy', 'sedan', 5, 4, 2, 'Auto', '1.5L 4 cyl.', 118, 'Essence', 75, 250, 1000, 'all'],
  ['Kia', 'Pegas', 'economy', 'sedan', 5, 4, 2, 'Auto', '1.4L 4 cyl.', 94, 'Essence', 80, 250, 1000, 'all'],
  ['Kia', 'Picanto', 'economy', 'hatch', 4, 5, 1, 'Auto', '1.2L 4 cyl.', 83, 'Essence', 75, 250, 1000, 'all'],
  ['Hyundai', 'Accent', 'economy', 'sedan', 5, 4, 2, 'Auto', '1.6L 4 cyl.', 121, 'Essence', 95, 250, 1000, 'all'],
  ['Hyundai', 'Grand i10', 'economy', 'hatch', 5, 5, 1, 'Auto', '1.2L 4 cyl.', 83, 'Essence', 80, 250, 1000, 'all'],
  ['Toyota', 'Yaris', 'economy', 'sedan', 5, 4, 2, 'Auto', '1.5L 4 cyl.', 106, 'Essence', 90, 250, 1000, 'all'],
  ['Suzuki', 'Swift', 'economy', 'hatch', 5, 5, 1, 'Auto', '1.2L 4 cyl.', 83, 'Essence', 85, 250, 1000, 'all'],
  ['MG', '5', 'economy', 'sedan', 5, 4, 2, 'Auto', '1.5L 4 cyl.', 112, 'Essence', 85, 250, 1000, 'all'],
  ['Toyota', 'Corolla', 'economy', 'sedan', 5, 4, 3, 'Auto', '1.6L 4 cyl.', 121, 'Essence', 110, 250, 1500, 'all'],
  ['Hyundai', 'Elantra', 'economy', 'sedan', 5, 4, 3, 'Auto', '2.0L 4 cyl.', 147, 'Essence', 120, 250, 1500, 'all'],
  ['Nissan', 'Altima', 'economy', 'sedan', 5, 4, 3, 'Auto', '2.5L 4 cyl.', 182, 'Essence', 140, 250, 1500, 'all'],
  ['Kia', 'K5', 'economy', 'sedan', 5, 4, 3, 'Auto', '2.5L 4 cyl.', 191, 'Essence', 150, 250, 1500, 'big'],
  ['Toyota', 'Camry', 'economy', 'sedan', 5, 4, 3, 'Auto', '2.5L 4 cyl.', 203, 'Essence', 160, 250, 1500, 'all'],
  // SUV
  ['Nissan', 'Kicks', 'suv', 'suv', 5, 5, 3, 'Auto', '1.6L 4 cyl.', 118, 'Essence', 110, 250, 1500, 'all'],
  ['Hyundai', 'Creta', 'suv', 'suv', 5, 5, 3, 'Auto', '1.6L 4 cyl.', 121, 'Essence', 120, 250, 1500, 'all'],
  ['Hyundai', 'Kona', 'suv', 'suv', 5, 5, 3, 'Auto', '2.0L 4 cyl.', 147, 'Essence', 140, 250, 1500, 'all'],
  ['Kia', 'Seltos', 'suv', 'suv', 5, 5, 3, 'Auto', '1.6L 4 cyl.', 121, 'Essence', 130, 250, 1500, 'all'],
  ['Mazda', 'CX-3', 'suv', 'suv', 5, 5, 2, 'Auto', '2.0L 4 cyl.', 148, 'Essence', 125, 250, 1500, 'all'],
  ['Mazda', 'CX-5', 'suv', 'suv', 5, 5, 4, 'Auto', '2.5L 4 cyl.', 187, 'Essence', 160, 250, 1500, 'all'],
  ['Hyundai', 'Tucson', 'suv', 'suv', 5, 5, 4, 'Auto', '2.0L 4 cyl.', 156, 'Essence', 170, 250, 1500, 'all'],
  ['Toyota', 'RAV4', 'suv', 'suv', 5, 5, 4, 'Auto', '2.5L 4 cyl.', 203, 'Essence', 180, 250, 1500, 'all'],
  ['Nissan', 'X-Trail', 'suv', 'suv', 7, 5, 4, 'Auto', '2.5L 4 cyl.', 181, 'Essence', 180, 250, 1500, 'all'],
  ['Mitsubishi', 'Pajero', 'suv', 'suv', 7, 5, 4, 'Auto', '3.8L V6', 247, 'Essence', 200, 250, 2000, 'all'],
  ['Toyota', 'Fortuner', 'suv', 'suv', 7, 5, 4, 'Auto', '4.0L V6', 235, 'Essence', 250, 250, 2000, 'all'],
  ['Jeep', 'Wrangler Unlimited', 'suv', 'offroad', 5, 5, 3, 'Auto', '3.6L V6', 285, 'Essence', 350, 250, 2500, 'big'],
  ['Ford', 'Bronco', 'suv', 'offroad', 5, 5, 3, 'Auto', '2.7L V6 Turbo', 330, 'Essence', 450, 250, 2500, 'big'],
  ['Chevrolet', 'Tahoe', 'suv', 'suv', 7, 5, 5, 'Auto', '5.3L V8', 355, 'Essence', 450, 250, 2500, 'all'],
  ['Nissan', 'Patrol', 'suv', 'suv', 7, 5, 5, 'Auto', '5.6L V8', 400, 'Essence', 500, 250, 2500, 'all'],
  ['Toyota', 'Land Cruiser VXR', 'suv', 'suv', 7, 5, 5, 'Auto', '3.5L V6 Twin Turbo', 409, 'Essence', 550, 250, 3000, 'all'],
  ['GMC', 'Yukon Denali', 'suv', 'suv', 7, 5, 5, 'Auto', '6.2L V8', 420, 'Essence', 550, 250, 3000, 'big'],
  // Luxe
  ['Mercedes-Benz', 'C 200', 'luxury', 'sedan', 5, 4, 3, 'Auto', '2.0L 4 cyl. Turbo', 204, 'Essence', 350, 250, 2500, 'all'],
  ['Mercedes-Benz', 'E 300', 'luxury', 'sedan', 5, 4, 3, 'Auto', '2.0L 4 cyl. Turbo', 258, 'Essence', 450, 250, 3000, 'big'],
  ['BMW', '520i', 'luxury', 'sedan', 5, 4, 3, 'Auto', '2.0L 4 cyl. Turbo', 208, 'Essence', 450, 250, 3000, 'big'],
  ['Audi', 'A6', 'luxury', 'sedan', 5, 4, 3, 'Auto', '2.0L TFSI', 261, 'Essence', 400, 250, 3000, 'big'],
  ['Cadillac', 'Escalade', 'luxury', 'suv', 7, 5, 5, 'Auto', '6.2L V8', 420, 'Essence', 900, 250, 3000, 'big'],
  ['Land Rover', 'Range Rover Sport', 'luxury', 'suv', 5, 5, 4, 'Auto', '3.0L 6 cyl. Hybride', 400, 'Hybride', 800, 250, 3000, 'big'],
  ['Land Rover', 'Range Rover Vogue', 'luxury', 'suv', 5, 5, 4, 'Auto', '4.4L V8 Twin Turbo', 530, 'Essence', 1400, 250, 5000, 'big'],
  ['Land Rover', 'Range Rover Sport SVR', 'luxury', 'suv', 5, 5, 4, 'Auto', '5.0L V8 Supercharged', 575, 'Essence', 1200, 250, 5000, 'dubai'],
  ['Mercedes-Benz', 'S 500', 'luxury', 'sedan', 5, 4, 4, 'Auto', '3.0L 6 cyl. Turbo', 435, 'Essence', 1100, 250, 5000, 'big'],
  ['BMW', '740Li', 'luxury', 'sedan', 5, 4, 4, 'Auto', '3.0L 6 cyl. Turbo', 335, 'Essence', 1000, 250, 5000, 'big'],
  ['Mercedes-Benz', 'G 63 AMG', 'luxury', 'offroad', 5, 5, 3, 'Auto', '4.0L V8 Biturbo', 585, 'Essence', 1500, 250, 5000, 'big'],
  ['Bentley', 'Bentayga', 'luxury', 'suv', 5, 5, 4, 'Auto', '4.0L V8 Twin Turbo', 550, 'Essence', 2200, 250, 5000, 'dubai'],
  ['Mercedes-Maybach', 'S 580', 'luxury', 'sedan', 4, 4, 3, 'Auto', '4.0L V8 Biturbo', 503, 'Essence', 3000, 250, 10000, 'dubai'],
  ['Rolls-Royce', 'Ghost', 'luxury', 'sedan', 5, 4, 4, 'Auto', '6.75L V12', 571, 'Essence', 2800, 250, 10000, 'dubai'],
  ['Rolls-Royce', 'Dawn', 'luxury', 'convertible', 4, 2, 2, 'Auto', '6.6L V12', 563, 'Essence', 2500, 250, 10000, 'dubai'],
  ['Rolls-Royce', 'Cullinan', 'luxury', 'suv', 5, 5, 4, 'Auto', '6.75L V12', 571, 'Essence', 2699, 250, 10000, 'big'],
  ['Rolls-Royce', 'Cullinan Black Badge', 'luxury', 'suv', 5, 5, 4, 'Auto', '6.75L V12', 600, 'Essence', 3800, 250, 10000, 'dubai'],
  ['Lamborghini', 'Urus', 'luxury', 'suv', 5, 5, 3, 'Auto', '4.0L V8 Biturbo', 650, 'Essence', 3000, 250, 10000, 'big'],
  ['Lamborghini', 'Urus SE', 'luxury', 'suv', 5, 5, 3, 'Auto', '4.0L V8 Hybride', 800, 'Hybride', 3800, 250, 10000, 'dubai'],
  // Sport
  ['Chevrolet', 'Camaro', 'sports', 'coupe', 4, 2, 2, 'Auto', '3.6L V6', 335, 'Essence', 350, 250, 2500, 'all'],
  ['Dodge', 'Challenger', 'sports', 'coupe', 5, 2, 2, 'Auto', '5.7L V8 HEMI', 375, 'Essence', 400, 250, 2500, 'big'],
  ['Ford', 'Mustang GT', 'sports', 'coupe', 4, 2, 2, 'Auto', '5.0L V8', 450, 'Essence', 450, 250, 2500, 'all'],
  ['BMW', 'M4 Competition', 'sports', 'coupe', 4, 2, 2, 'Auto', '3.0L 6 cyl. Biturbo', 510, 'Essence', 1200, 250, 5000, 'big'],
  ['Nissan', 'GT-R', 'sports', 'coupe', 4, 2, 2, 'Auto', '3.8L V6 Biturbo', 565, 'Essence', 1200, 250, 5000, 'dubai'],
  ['Chevrolet', 'Corvette C8', 'sports', 'coupe', 2, 2, 1, 'Auto', '6.2L V8', 495, 'Essence', 1100, 250, 5000, 'big'],
  ['Mercedes-AMG', 'GT', 'sports', 'coupe', 2, 2, 1, 'Auto', '4.0L V8 Biturbo', 523, 'Essence', 1500, 250, 5000, 'dubai'],
  ['Porsche', 'Cayenne Coupé', 'sports', 'suv', 4, 5, 3, 'Auto', '3.0L V6 Turbo', 353, 'Essence', 900, 250, 5000, 'big'],
  ['Porsche', '911 Carrera S', 'sports', 'coupe', 4, 2, 1, 'Auto', '3.0L Flat-6 Biturbo', 450, 'Essence', 1600, 250, 5000, 'big'],
  ['Porsche', '911 GT3 RS', 'sports', 'coupe', 2, 2, 1, 'Auto', '4.0L Flat-6', 525, 'Essence', 4200, 250, 10000, 'dubai'],
  ['Audi', 'R8 V10', 'sports', 'coupe', 2, 2, 1, 'Auto', '5.2L V10', 570, 'Essence', 1800, 250, 5000, 'dubai'],
  ['McLaren', 'Artura', 'sports', 'coupe', 2, 2, 1, 'Auto', '3.0L V6 Hybride', 680, 'Hybride', 2600, 250, 10000, 'dubai'],
  ['McLaren', '720S', 'sports', 'coupe', 2, 2, 1, 'Auto', '4.0L V8 Biturbo', 720, 'Essence', 3200, 250, 10000, 'dubai'],
  ['Ferrari', 'Roma', 'sports', 'coupe', 4, 2, 1, 'Auto', '3.9L V8 Biturbo', 620, 'Essence', 2500, 250, 10000, 'dubai'],
  ['Ferrari', '296 GTB', 'sports', 'coupe', 2, 2, 1, 'Auto', '3.0L V6 Hybride', 830, 'Hybride', 2950, 250, 10000, 'dubai'],
  ['Ferrari', 'SF90 Stradale', 'sports', 'coupe', 2, 2, 1, 'Auto', '4.0L V8 Hybride', 1000, 'Hybride', 4500, 250, 15000, 'dubai'],
  ['Ferrari', 'Purosangue', 'sports', 'suv', 4, 4, 2, 'Auto', '6.5L V12', 725, 'Essence', 5500, 250, 15000, 'dubai'],
  ['Lamborghini', 'Huracán EVO', 'sports', 'coupe', 2, 2, 1, 'Auto', '5.2L V10', 640, 'Essence', 2800, 250, 10000, 'dubai'],
  ['Lamborghini', 'Huracán STO', 'sports', 'coupe', 2, 2, 1, 'Auto', '5.2L V10', 640, 'Essence', 3500, 250, 10000, 'dubai'],
  ['Lamborghini', 'Revuelto', 'sports', 'coupe', 2, 2, 1, 'Auto', '6.5L V12 Hybride', 1015, 'Hybride', 6500, 250, 20000, 'dubai'],
  // Cabriolets
  ['Mini', 'Cooper Cabriolet', 'convertible', 'convertible', 4, 2, 1, 'Auto', '1.5L 3 cyl. Turbo', 136, 'Essence', 350, 250, 2000, 'big'],
  ['Mercedes-Benz', 'C 200 Cabriolet', 'convertible', 'convertible', 4, 2, 2, 'Auto', '2.0L 4 cyl. Turbo', 204, 'Essence', 600, 250, 3000, 'big'],
  ['BMW', 'Z4', 'convertible', 'convertible', 2, 2, 1, 'Auto', '2.0L 4 cyl. Turbo', 255, 'Essence', 600, 250, 3000, 'dubai'],
  ['Ford', 'Mustang Cabriolet', 'convertible', 'convertible', 4, 2, 1, 'Auto', '2.3L EcoBoost', 310, 'Essence', 450, 250, 2500, 'big'],
  // Électrique
  ['Tesla', 'Model 3', 'electric', 'sedan', 5, 4, 3, 'Auto', 'Électrique bi-moteur', 460, 'Électrique', 250, 250, 2000, 'big'],
  ['Tesla', 'Model Y', 'electric', 'suv', 5, 5, 4, 'Auto', 'Électrique bi-moteur', 514, 'Électrique', 300, 250, 2000, 'big'],
  ['BYD', 'Atto 3', 'electric', 'suv', 5, 5, 3, 'Auto', 'Électrique', 204, 'Électrique', 180, 250, 1500, 'big'],
  // Vans / 7+ places
  ['Toyota', 'Innova', 'van', 'van', 7, 5, 3, 'Auto', '2.7L 4 cyl.', 164, 'Essence', 220, 250, 1500, 'all'],
  ['Kia', 'Carnival', 'van', 'van', 8, 5, 4, 'Auto', '3.5L V6', 290, 'Essence', 380, 250, 2000, 'all'],
  ['Hyundai', 'Staria', 'van', 'van', 9, 5, 5, 'Auto', '3.5L V6', 272, 'Essence', 390, 250, 2000, 'all'],
  ['Toyota', 'Hiace', 'van', 'van', 12, 4, 6, 'Manuelle', '2.7L 4 cyl.', 160, 'Essence', 350, 250, 2000, 'all'],
  ['Mercedes-Benz', 'V-Class', 'van', 'van', 7, 5, 5, 'Auto', '2.0L 4 cyl. Turbo', 211, 'Essence', 800, 250, 3000, 'big'],
];

// ---------- Catalogue Maroc (prix jour en MAD) ----------
const MOROCCO = [
  ['Dacia', 'Logan', 'economy', 'sedan', 5, 4, 3, 'Manuelle', '1.5 dCi', 90, 'Diesel', 250, 300, 3000],
  ['Dacia', 'Sandero', 'economy', 'hatch', 5, 5, 2, 'Manuelle', '1.0 TCe', 90, 'Essence', 270, 300, 3000],
  ['Hyundai', 'i10', 'economy', 'hatch', 4, 5, 1, 'Manuelle', '1.0L 3 cyl.', 67, 'Essence', 250, 300, 3000],
  ['Kia', 'Picanto', 'economy', 'hatch', 4, 5, 1, 'Auto', '1.2L 4 cyl.', 83, 'Essence', 280, 300, 3000],
  ['Renault', 'Clio', 'economy', 'hatch', 5, 5, 2, 'Manuelle', '1.5 dCi', 100, 'Diesel', 350, 300, 4000],
  ['Peugeot', '208', 'economy', 'hatch', 5, 5, 2, 'Manuelle', '1.5 BlueHDi', 100, 'Diesel', 380, 300, 4000],
  ['Citroën', 'C3', 'economy', 'hatch', 5, 5, 2, 'Manuelle', '1.5 BlueHDi', 100, 'Diesel', 330, 300, 4000],
  ['Seat', 'Ibiza', 'economy', 'hatch', 5, 5, 2, 'Manuelle', '1.0 TSI', 95, 'Essence', 350, 300, 4000],
  ['Fiat', '500', 'economy', 'hatch', 4, 3, 1, 'Auto', '1.2L 4 cyl.', 69, 'Essence', 350, 300, 4000],
  ['Hyundai', 'Accent', 'economy', 'sedan', 5, 4, 3, 'Auto', '1.6 CRDi', 115, 'Diesel', 400, 300, 4000],
  ['Skoda', 'Octavia', 'economy', 'sedan', 5, 4, 4, 'Auto', '2.0 TDI', 150, 'Diesel', 500, 300, 5000],
  ['Dacia', 'Duster', 'suv', 'suv', 5, 5, 3, 'Manuelle', '1.5 dCi', 115, 'Diesel', 450, 300, 5000],
  ['Kia', 'Sportage', 'suv', 'suv', 5, 5, 4, 'Auto', '1.6 CRDi', 136, 'Diesel', 700, 300, 6000],
  ['Peugeot', '3008', 'suv', 'suv', 5, 5, 4, 'Auto', '1.5 BlueHDi', 130, 'Diesel', 750, 300, 6000],
  ['Hyundai', 'Tucson', 'suv', 'suv', 5, 5, 4, 'Auto', '1.6 CRDi', 136, 'Diesel', 800, 300, 6000],
  ['Toyota', 'Hilux', 'suv', 'offroad', 5, 4, 4, 'Manuelle', '2.4 D-4D', 150, 'Diesel', 800, 300, 8000],
  ['Toyota', 'Land Cruiser Prado', 'suv', 'suv', 7, 5, 4, 'Auto', '2.8 D-4D', 204, 'Diesel', 1500, 300, 10000],
  ['Mercedes-Benz', 'Classe A', 'luxury', 'hatch', 5, 5, 2, 'Auto', '1.5 Diesel', 116, 'Diesel', 800, 300, 8000],
  ['Mercedes-Benz', 'Classe C', 'luxury', 'sedan', 5, 4, 3, 'Auto', '2.0 Diesel', 200, 'Diesel', 1000, 300, 10000],
  ['Volkswagen', 'Touareg', 'luxury', 'suv', 5, 5, 4, 'Auto', '3.0 V6 TDI', 286, 'Diesel', 1500, 300, 15000],
  ['Land Rover', 'Range Rover Evoque', 'luxury', 'suv', 5, 5, 3, 'Auto', '2.0 Diesel', 204, 'Diesel', 1500, 300, 15000],
  ['Mercedes-Benz', 'GLE Coupé', 'luxury', 'suv', 5, 5, 4, 'Auto', '3.0 Diesel', 330, 'Diesel', 2500, 300, 20000],
  ['Porsche', 'Macan', 'luxury', 'suv', 5, 5, 3, 'Auto', '2.0 Turbo', 265, 'Essence', 2500, 300, 20000],
  ['Land Rover', 'Range Rover Sport', 'luxury', 'suv', 5, 5, 4, 'Auto', '3.0 Diesel', 300, 'Diesel', 3000, 300, 25000],
  ['Audi', 'Q8', 'luxury', 'suv', 5, 5, 4, 'Auto', '3.0 TDI', 286, 'Diesel', 3000, 300, 25000],
  ['Mercedes-Benz', 'G 63 AMG', 'luxury', 'offroad', 5, 5, 3, 'Auto', '4.0 V8 Biturbo', 585, 'Essence', 6000, 300, 50000],
  ['Mercedes-Benz', 'Vito 9 places', 'van', 'van', 9, 4, 5, 'Manuelle', '2.2 CDI', 163, 'Diesel', 800, 300, 8000],
  ['Renault', 'Trafic', 'van', 'van', 9, 4, 5, 'Manuelle', '2.0 dCi', 150, 'Diesel', 800, 300, 8000],
  ['Peugeot', '2008', 'suv', 'suv', 5, 5, 3, 'Auto', '1.5 BlueHDi', 130, 'Diesel', 550, 300, 5000],
];

const COLORS = [
  ['Blanc', '#F4F4F2'], ['Noir', '#16181D'], ['Gris', '#8C9198'], ['Argent', '#C8CCD2'],
  ['Bleu', '#2A55A8'], ['Rouge', '#C62F2F'], ['Vert', '#2F6B4F'], ['Jaune', '#F2C230'], ['Orange', '#F07A2B'], ['Beige', '#D7C3A0'],
];
const LUX_COLORS = [0, 1, 2, 4, 5, 6, 7, 8];
const ECO_COLORS = [0, 0, 0, 2, 3, 1];

// Générateur pseudo-aléatoire déterministe
let seed = 42;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

const round = (v, cur) => {
  if (cur === 'OMR') return Math.max(5, Math.round(v));
  if (v < 200) return Math.round(v / 5) * 5;
  if (v < 1000) return Math.round(v / 10) * 10 - (rnd() < 0.4 ? 1 : 0);
  return Math.round(v / 50) * 50 - (rnd() < 0.4 ? 1 : 0);
};

const PERKS_POOL = ['Livraison gratuite', 'Assurance incluse', 'Sans caution', 'Kilométrage illimité possible', 'Paiement à la livraison', 'Siège bébé sur demande', 'Conducteur additionnel offert', 'Disponible aujourd\'hui'];

const cars = [];
let n = 1;

function addListing(country, city, m, dayPrice, kmDay, deposit) {
  const [make, model, category, body, seats, doors, bags, gear, engine, hp, fuel] = m;
  const cur = country.currency;
  const lux = ['luxury', 'sports', 'convertible'].includes(category);
  const cIdx = lux ? pick(LUX_COLORS) : pick(ECO_COLORS);
  const [colorName, colorHex] = COLORS[cIdx];
  const day = round(dayPrice * (0.92 + rnd() * 0.18), cur);
  const week = round(day * (lux ? 6.3 : 6), cur);
  const month = round(day * (lux ? 20 : (country.code === 'ma' ? 22 : 17)), cur);
  const noDeposit = !lux && rnd() < 0.35;
  const perks = [];
  if (rnd() < 0.7) perks.push('Livraison gratuite');
  perks.push('Assurance incluse');
  if (noDeposit) perks.push('Sans caution');
  if (rnd() < 0.25) perks.push(pick(PERKS_POOL.slice(3)));
  const id = `${country.code}-${city.slug}-${String(n++).padStart(4, '0')}`;
  cars.push({
    id, ref: `DV-${String(n - 1).padStart(5, '0')}`,
    country: country.code, city: city.slug,
    make, model, category, body,
    seats, doors, bags, transmission: gear, engine, hp, fuel,
    color: colorName, colorHex,
    currency: cur,
    price: { day, week, month },
    km: { day: kmDay, month: country.code === 'ma' ? 9000 : 4500 },
    deposit: noDeposit ? 0 : round(deposit, cur),
    extraKm: cur === 'OMR' ? (lux ? 2 : 1) : (lux ? Math.max(5, Math.round(dayPrice * 0.004)) : (cur === 'MAD' ? 2 : 1)),
    minDays: lux && dayPrice > (cur === 'MAD' ? 2000 : 1500) ? 2 : 1,
    perks: [...new Set(perks)],
    pickup: pick(city.areas),
    rating: Math.round((4.3 + rnd() * 0.7) * 10) / 10,
    reviews: Math.floor(8 + rnd() * 240),
    featured: false,
  });
}

for (const country of COUNTRIES) {
  for (const city of country.cities) {
    if (country.code === 'ma') {
      for (const m of MOROCCO) {
        const copies = m[2] === 'economy' ? 2 : 1;
        for (let i = 0; i < copies; i++) addListing(country, city, m, m[11] * city.factor, m[12], m[13]);
      }
      continue;
    }
    const fx = FX[country.currency];
    const isDubai = city.slug === 'dubai';
    const isBig = ['dubai', 'abu-dhabi', 'riyadh', 'jeddah', 'muscat'].includes(city.slug);
    for (const m of GULF) {
      const scope = m[14];
      if (scope === 'dubai' && !isDubai) continue;
      if (scope === 'big' && !isBig) continue;
      // Oman & petites villes : moins de supercars
      const copies = isDubai ? (['economy', 'suv'].includes(m[2]) ? 2 : (m[2] === 'luxury' || m[2] === 'sports' ? 2 : 1)) : 1;
      for (let i = 0; i < copies; i++) addListing(country, city, m, m[11] * fx * city.factor, m[12], m[13] * fx);
    }
  }
}

// Mise en avant : quelques voitures phares par ville
const byCity = {};
for (const c of cars) (byCity[c.city] ||= []).push(c);
for (const list of Object.values(byCity)) {
  const lux = list.filter((c) => ['luxury', 'sports'].includes(c.category));
  const eco = list.filter((c) => c.category === 'economy');
  [...lux.slice(-4), ...eco.slice(0, 2)].forEach((c) => (c.featured = true));
}

const db = { generatedAt: new Date().toISOString().slice(0, 10), countries: COUNTRIES, cars };
writeFileSync(join(ROOT, 'data/cars.json'), JSON.stringify(db, null, 1));
writeFileSync(join(ROOT, 'assets/js/data.js'), `// Généré par scripts/generate-data.mjs — ne pas éditer à la main\nwindow.DB = ${JSON.stringify(db)};\n`);

const cols = ['ref', 'country', 'city', 'make', 'model', 'category', 'body', 'seats', 'doors', 'bags', 'transmission', 'engine', 'hp', 'fuel', 'color', 'currency', 'day', 'week', 'month', 'km_day', 'km_month', 'deposit', 'pickup', 'perks'];
const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
const csv = [cols.join(',')].concat(cars.map((c) => [c.ref, c.country, c.city, c.make, c.model, c.category, c.body, c.seats, c.doors, c.bags, c.transmission, c.engine, c.hp, c.fuel, c.color, c.currency, c.price.day, c.price.week, c.price.month, c.km.day, c.km.month, c.deposit, c.pickup, c.perks.join(' | ')].map(esc).join(','))).join('\n');
writeFileSync(join(ROOT, 'data/cars.csv'), csv);
console.log(`${cars.length} annonces générées dans ${COUNTRIES.reduce((a, c) => a + c.cities.length, 0)} villes.`);
