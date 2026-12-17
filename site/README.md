# Drivora — plateforme de location de voitures (EAU · KSA · Oman · Maroc)

Site statique multilingue (français, anglais, arabe) généré à partir d'une base Supabase, avec administration.

## Structure
- `src/i18n.js` — tous les textes FR / EN / AR et les pages légales
- `src/core.js` — rendu des pages, URLs, balises SEO et données structurées (partagé build + navigateur)
- `src/app.js` — devises, filtres, réservation WhatsApp, enregistrement des demandes
- `src/style.css` — design
- `scripts/build.mjs` — génère `dist/` : une page HTML par langue et par URL, `sitemap.xml`, `robots.txt`, `llms.txt`
- `admin/` — administration (`/admin/`), connexion Supabase Auth
- `site.config.json` — adresse du site et du projet Supabase
- `data/seed.json` — copie de secours des données ; `legacy/` — première version du catalogue

## Commandes
- `node scripts/build.mjs` — construit le site (lit Supabase, sinon `data/seed.json`)
- Vercel lance cette commande à chaque déploiement (`vercel.json`).

## Base de données (Supabase, projet « drivora »)
Tables : `countries`, `cities`, `cars`, `agencies`, `car_agency`, `leads`, `settings`, `admins`.
Lecture publique : pays, villes, voitures en ligne, réglages non privés. Écriture : administrateurs seulement.
Les visiteurs peuvent uniquement créer une demande (`leads`). Les agences ne sont jamais exposées.

## URLs
`/{fr|en|ar}/` · `/{lang}/{pays}/` · `/{lang}/{pays}/{ville}/` · `/{lang}/{pays}/{ville}/{catégorie}/` ·
`/{lang}/{pays}/{ville}/{voiture}/` · `/{lang}/{pays}/c/{catégorie}/` · `/{lang}/{pays}/brand/{marque}/` ·
`/{lang}/{pays}/cars/` · `/{lang}/{pays}/monthly/` · pages : `how-it-works`, `partners`, `faq`, `contact`, `about`, `legal`, `terms`, `privacy`, `cookies`
