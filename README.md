# Mercerie Blessing — Squelette Angular (Phase 1)

Squelette du frontend Angular pour le projet ERP/POS Mercerie, conforme au cahier des charges v2.0.
Stack : **Angular 18 (standalone components)** + **Angular Material** + **RxJS** + **NestJS (REST)** côté backend + **PostgreSQL**.

## Installation

```bash
npm install
npm start          # dev server sur http://localhost:4200
npm run build:prod # build de production (AOT, activation du Service Worker)
```

L'URL de l'API NestJS se configure dans `src/environments/environment.ts` (dev) et
`environment.prod.ts` (prod) — clé `apiUrl`.

## Architecture

```
src/app/
├── core/                    Transverse : jamais importé par un feature en retour
│   ├── models/              Interfaces TypeScript = contrat avec les DTO NestJS
│   │   ├── product.model.ts   Product / ProductVariant / matrice de variantes
│   │   ├── sale.model.ts      Sale / SaleLine / paiement multi-modal
│   │   ├── stock.model.ts     StockMovement / PurchaseOrder / Inventaire
│   │   ├── client.model.ts    Client / fidélité
│   │   └── user.model.ts      User / rôles RBAC
│   ├── services/             Un service par ressource API (ApiService = wrapper HttpClient)
│   ├── guards/                authGuard, roleGuard(['ADMIN']) → RBAC déclaratif dans les routes
│   └── interceptors/          authInterceptor → injection du Bearer JWT + logout sur 401
│
├── features/                 1 dossier = 1 domaine métier, toujours lazy-loaded
│   ├── auth/                  Écran de connexion
│   ├── catalog/                Gestion produits + matrice de variantes (FormArray imbriqué)
│   ├── pos/                    Caisse tactile + offline (IndexedDB) + connectivité
│   │   └── services/
│   │       ├── offline-sale.service.ts   File d'attente IndexedDB (lib `idb`)
│   │       └── connectivity.service.ts   Détection online/offline + sync auto
│   ├── stock/                  Vue d'ensemble stock + propositions de commande auto
│   ├── clients/                 Placeholder fidélité (Priorité 3)
│   ├── stats/                   Dashboard (accès ADMIN uniquement)
│   └── admin/                   Paramètres, comptes utilisateurs (accès ADMIN uniquement)
│
└── layout/
    ├── main-layout/            Sidenav + navigation, pour le back-office
    └── pos-layout/             Plein écran, sans navigation admin, pour la caisse
```

## Choix d'architecture et lien avec le cahier des charges

| Exigence CDC | Implémentation |
|---|---|
| 2.1 Matrice de variantes sur fiche unique | `Product` (parent) + `ProductVariant[]` avec `VariantAttribute[]` libres (extensible sans migration) |
| 2.1 Vente à la découpe, décimales | `SellingUnit = 'PIECE' \| 'METRIC'`, quantités `number` décimales, stock normalisé en cm |
| 2.2 Recherche prédictive en caisse | `ProductService.search()` + `debounceTime`/`switchMap` dans `RegisterComponent` |
| 2.2 Mise en attente de ticket | `SaleService.hold()` + statut `Sale.status = 'HELD'` |
| 2.2 Paiement fractionné | `PaymentSplit[]` sur `Sale`, boutons "+ Espèces / + Carte / + Avoir" |
| 2.3 Seuils d'alerte + commandes auto | `StockThresholds` par variante, `StockService.listSuggestedOrders()` |
| 4.1 Architecture modulaire | 1 feature = 1 dossier lazy-loaded, aucun couplage direct entre features |
| 4.1 RxJS pour la réactivité | Signals + RxJS combinés (`computed()` pour les totaux caisse, `Subject` pour la recherche) |
| 4.2 Mode offline PWA | `provideServiceWorker` (cache assets) + `OfflineSaleService` (IndexedDB, queue de ventes) + `ConnectivityService` (sync auto à la reconnexion) |
| 4.3 RBAC | `authGuard` + `roleGuard(['ADMIN'])` sur les routes `/stats` et `/admin`, masquage des liens de nav pour un caissier |

## Ce qui reste à faire (prochaines étapes)

1. **Contrat d'API** : aligner précisément les DTO TypeScript (`core/models/`) avec les entités/DTO NestJS (TypeORM ou Prisma côté back).
2. **Endpoints réels** : les chemins utilisés (`products`, `sales`, `stock/movements`, `auth/login`...) sont des conventions REST à confirmer avec l'équipe backend.
3. **Recherche produit** : `ProductService.search()` suppose un endpoint de recherche full-text côté NestJS/PostgreSQL (`pg_trgm` ou équivalent) pour être réellement performant sur code couleur fabricant.
4. **Impression des étiquettes/tickets** : non traité dans ce squelette (CDC 2.1 "génération de codes internes pour étiquettes").
5. **Tests unitaires** (Jasmine/Karma déjà configurés) et **tests e2e** du parcours caisse offline.
6. **Manifest PWA** (`manifest.webmanifest`) à créer pour une installation complète en PWA.

## Note technique

`npm install`. Après extraction, lance `npm install` en local pour récupérer les dépendances
listées dans `package.json`.
