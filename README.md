# Mercerie Blessing — POS desktop Angular + Electron

Application de caisse et de gestion pour **Mercerie Blessing**. Interface **Angular 18** (composants standalone + Angular Material) empaquetée avec **Electron**, avec l'API NestJS et la base SQLite embarquées pour un fonctionnement local et hors-ligne.

- Dépôt POS : https://github.com/BlessingDev223/mercerie-blessing-pos
- Dépôt API : https://github.com/BlessingDev223/mercerie-blessing-api

## Fonctionnalités

- **Caisse tactile** : recherche produit prédictive, tickets en attente, remise, paiement total ou partiel, vente à crédit avec client obligatoire.
- **Clients et dettes** : fiche client, fidélité, reste dû, historique des dettes et enregistrement des versements.
- **Ventes et remboursements** : historique des tickets, remboursement total ou partiel par ligne, mise à jour du stock, de la dette et de la fidélité.
- **Catalogue** : produits, variantes, prix, seuils de stock et impression d'étiquettes avec code-barres.
- **Stock** : vue d'ensemble, mouvements, fournisseurs, commandes fournisseurs suggérées et inventaires.
- **Statistiques (admin)** : tableaux de bord quotidien/hebdomadaire/mensuel et activité par compte utilisateur (ventes, dettes, encaissements, remboursements).
- **Administration (admin)** : comptes utilisateurs, rôles et sauvegardes locales/externes avec restauration.
- **Desktop hors-ligne** : l'API et l'interface tournent localement dans Electron ; aucune connexion Internet n'est requise.

## Installation et développement

Prérequis : **Node.js 20+**, npm, et pour le desktop le dépôt `mercerie-api` placé à côté de `mercerie-pos` :

```text
mercerie_dev/
├── mercerie-api/
└── mercerie-pos/
```

```bash
npm install          # installe aussi Electron via postinstall
npm start            # interface de développement sur http://localhost:4200
npm run build:prod   # build de production Angular
```

En développement web, l'API NestJS doit être démarrée séparément (`mercerie-api` sur `http://localhost:3000/api/v1`, configuré dans `src/environments/environment.ts`).

## Application desktop

```bash
npm run desktop:prepare     # compile l'API + le build Angular dans desktop-staging/
npm run desktop:run         # prépare puis lance l'application Electron
npm run desktop:package     # paquet non installable dans release-desktop/
npm run desktop:dist:linux  # AppImage + .deb
npm run desktop:dist:win    # installateur NSIS Windows
```

Artefacts générés dans `release-desktop/` :

- `Mercerie Blessing-1.0.0.AppImage`
- `mercerie-pos_1.0.0_amd64.deb`
- `Mercerie-Blessing-Setup-1.0.0.exe`

Installation du paquet Debian :

```bash
sudo dpkg -i release-desktop/mercerie-pos_1.0.0_amd64.deb
```

Au démarrage, Electron lance l'API NestJS embarquée sur `127.0.0.1` avec un port libre, génère les secrets JWT locaux et affiche l'interface Angular servie par la même API. Les données sont stockées dans le dossier utilisateur de l'application (`mercerie.sqlite`, `backups/`, `desktop-secrets.json`).

## Architecture

```text
electron/
├── main.cjs                 Démarrage de l'API embarquée, fenêtre, sauvegardes, IPC
└── preload.cjs              API desktop exposée au renderer (sélection de dossier)

scripts/
├── prepare-desktop.cjs      Compile API + Angular et prépare desktop-staging/
└── install-electron.cjs     Installation d'Electron

src/app/
├── core/
│   ├── models/              Contrats TypeScript (produits, ventes, clients, dettes, stats...)
│   ├── services/            ApiService, AuthService, SaleService, BackupService...
│   ├── guards/              authGuard, roleGuard
│   └── interceptors/        Injection du Bearer JWT + refresh/logout sur 401
├── features/
│   ├── auth/                Écran de connexion
│   ├── pos/                 Caisse tactile
│   ├── sales/               Historique des ventes + remboursements
│   ├── clients/             Clients, dettes et versements
│   ├── catalog/             Produits, variantes et étiquettes
│   ├── stock/               Stock, fournisseurs, commandes, inventaires
│   ├── stats/               Dashboard + activité des comptes
│   └── admin/               Comptes utilisateurs + sauvegardes
├── layout/
│   ├── main-layout/         Navigation back-office
│   └── pos-layout/          Caisse plein écran
└── shared/                  Ticket, code-barres, changement de mot de passe
```

## Rôles et accès

| Écran / action | ADMIN | CASHIER |
|---|---|---|
| Caisse (`/pos`) | Oui | Oui |
| Clients et dettes | Oui | Oui |
| Ventes et remboursements (`/sales`) | Oui | Oui |
| Catalogue, stock | Oui | Non |
| Statistiques (`/stats`, `/stats/accounts`) | Oui | Non |
| Administration (`/admin`) | Oui | Non |

Après connexion, le caissier est dirigé vers `/pos` et peut ouvrir **Clients** ou **Ventes & remboursements** depuis la navigation. Les routes et les endpoints API appliquent tous deux le contrôle de rôle.

## Persistance, sauvegardes et restauration

- La base SQLite est enregistrée de façon atomique à chaque modification.
- Une sauvegarde locale est créée automatiquement chaque jour et peut être lancée manuellement depuis **Administration**.
- L'administrateur peut choisir un dossier de sauvegarde externe (clé USB, disque externe, dossier synchronisé) ; les sauvegardes y sont copiées automatiquement.
- La restauration depuis une sauvegarde locale ou externe est appliquée au redémarrage complet de l'application.

## Limites connues / pistes

- Les tests automatisés Angular (`npm test`) et les tests e2e ne sont pas encore fournis dans le dépôt.
- Les paquets ne sont pas signés numériquement (pas de certificat de signature configuré).
- L'icône par défaut d'Electron est utilisée en l'absence d'icône applicative personnalisée.
- La recherche produit reste à optimiser côté API pour de très grands catalogues.
