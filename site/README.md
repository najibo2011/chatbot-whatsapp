# Drivora — plateforme de location de voitures (EAU · KSA · Oman · Maroc)

Site statique (HTML/CSS/JS, sans build) : on choisit une voiture, la réservation part sur WhatsApp.

## Structure
- `index.html` — page unique, routage par `#/…`
- `assets/js/config.js` — **à modifier** : numéros WhatsApp par pays, société, mentions légales
- `assets/js/app.js` — pages : accueil, pays, ville, catégorie, marque, location au mois, fiche voiture, comment ça marche, partenaires, FAQ, contact, à propos, mentions légales, CGU, confidentialité, cookies
- `assets/css/style.css` — design (encre #0B1320, corail #FF5A36, sable #F5EFE6)
- `data/cars.json` / `data/cars.csv` — base de données des voitures (sans année de modèle)
- `scripts/generate-data.mjs` — catalogue + prix de référence ; régénérer avec `node scripts/generate-data.mjs`

## Pages (exemples)
`#/location/dubai`, `#/location/marrakech?cat=economy`, `#/pays/sa`, `#/categorie/luxury`, `#/marque/Toyota`, `#/mensuel`, `#/voiture/<id>`

## Importer un inventaire réel
Remplir un CSV avec les colonnes de `data/cars.csv`, puis :
`node site/scripts/import-csv.mjs mon-inventaire.csv` (remplace `data/cars.json` et `assets/js/data.js`).
