/**
 * Unité de vente d'un article.
 * - PIECE  : vente à l'unité entière (boutons, fermetures éclair...)
 * - METRIC : vente à la découpe, quantités décimales (rubans, tissus, élastiques...)
 */
export type SellingUnit = 'PIECE' | 'METRIC';

/**
 * Unité métrique de référence pour un article vendu à la découpe.
 * Le stock est toujours normalisé en CM en base ; METER n'est qu'un affichage/saisie.
 */
export type MetricUnit = 'CM' | 'M';

/**
 * Attribut de déclinaison générique (Couleur, Taille d'aiguille, Diamètre bouton, Matière...).
 * Permet de rester extensible sans modifier le schéma (ex: ajouter "Largeur" plus tard).
 */
export interface VariantAttribute {
  /** Ex: "Couleur", "Diamètre", "Matière" */
  attributeName: string;
  /** Valeur affichée, ex: "Rouge Cardinal" */
  value: string;
  /** Code fabricant/normalisé si applicable, ex: code couleur DMC "321" */
  manufacturerCode?: string;
}

/**
 * Une déclinaison (SKU réel) rattachée à un produit parent.
 * C'est CETTE entité qui porte le stock, le prix et le code-barres.
 */
export interface ProductVariant {
  id: string;
  productId: string;

  /** Référence interne unique, utilisée pour étiquettes petit format */
  internalReference: string;

  /** Code-barres EAN si existant (peut être absent pour un article en vrac) */
  eanCode?: string;

  attributes: VariantAttribute[];

  /** Prix unitaire (par pièce OU par unité métrique de référence, voir Product.metricUnit) */
  unitPrice: number;

  /**
   * Quantité en stock.
   * - Si Product.sellingUnit = PIECE  -> nombre entier de pièces
   * - Si Product.sellingUnit = METRIC -> quantité normalisée en CM (décimales autorisées)
   */
  stockQuantity: number;

  /** Seuils d'alerte de réapprovisionnement, spécifiques à cette variante */
  stockThresholds: StockThresholds;

  supplierId?: string;
  active: boolean;
  costPrice?: number;
}

export interface StockThresholds {
  /** Seuil déclenchant une alerte visuelle */
  minThreshold: number;
  /** Seuil critique déclenchant une proposition de commande automatique */
  criticalThreshold: number;
}

/**
 * Produit "parent" : la fiche mère qui factorise toutes les déclinaisons.
 * Ne porte PAS de stock/prix directement (voir ProductVariant).
 */
export interface Product {
  id: string;
  name: string;
  description?: string;
  category: string;

  sellingUnit: SellingUnit;

  /** Obligatoire si sellingUnit === 'METRIC' : unité affichée par défaut en caisse/catalogue */
  metricUnit?: MetricUnit;

  /**
   * Incrément de vente minimum pour les articles à la découpe (ex: 0.10 m -> pas de 10 cm).
   * Ignoré si sellingUnit === 'PIECE'.
   */
  metricIncrement?: number;

  variants: ProductVariant[];

  createdAt: string;
  updatedAt: string;
}

/** DTO utilisé lors de la création/édition d'un produit (sans champs générés serveur) */
export type ProductUpsertDto = Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'variants'> & {
  variants: (Omit<ProductVariant, 'productId'> & { id?: string })[];
};

/** Résultat de recherche produit utilisé par le moteur de recherche prédictif du POS */
export interface ProductSearchResult {
  product: Product;
  variant: ProductVariant;
  /** Score de pertinence renvoyé par l'API (recherche full-text côté NestJS/Postgres) */
  matchScore?: number;
}
