export type PaymentMethod = 'CASH' | 'CARD' | 'STORE_CREDIT';

export interface PaymentSplit {
  method: PaymentMethod;
  amount: number;
}

export type SaleStatus = 'DRAFT' | 'HELD' | 'COMPLETED' | 'REFUNDED' | 'PARTIALLY_REFUNDED';

/** Statut de règlement, distinct du statut de vente (module Dettes / Restes dus) */
export type PaymentStatus = 'PAID' | 'PARTIALLY_PAID' | 'DEBT';

/**
 * Ligne de ticket. La quantité est en pièces OU en unité métrique
 * selon le produit (voir Product.sellingUnit).
 */
export interface SaleLine {
  id: string;
  productId: string;
  variantId: string;

  /** Libellé figé au moment de la vente (traçabilité même si le produit change ensuite) */
  label: string;

  /** Quantité vendue : entier si PIECE, décimal si METRIC (ex: 2.35 pour 2,35 m) */
  quantity: number;

  unitPrice: number;

  /** Remise ligne éventuelle, en montant (pas en %, pour éviter les arrondis multiples) */
  discountAmount?: number;

  /** Calculé côté client pour affichage instantané, revalidé côté serveur à la validation */
  lineTotal: number;

  /** Quantité déjà remboursée (avoir) sur cette ligne */
  refundedQuantity?: number;

  /** Prix de revient figé au moment de la vente */
  costPrice?: number;
}

/**
 * Ticket de caisse. Peut être en statut HELD (mis en attente) pour gérer
 * le cas d'un client qui repart mesurer avant de finaliser son achat.
 */
export interface Sale {
  id: string;
  /** Identifiant du poste de caisse (utile en mode offline pour l'unicité) */
  registerId: string;
  cashierId: string;
  clientId?: string;

  lines: SaleLine[];
  payments: PaymentSplit[];

  status: SaleStatus;

  subtotal: number;
  totalDiscount: number;
  total: number;

  /** Montant réellement versé (payments + versements ultérieurs). Calculé côté serveur. */
  totalPaid: number;
  /** Reste dû = total - totalPaid. Calculé côté serveur. */
  amountDue: number;
  /** Calculé côté serveur à partir de totalPaid vs total */
  paymentStatus: PaymentStatus;

  /** Rempli uniquement pour un avoir/retour, référence le ticket d'origine */
  originalSaleId?: string;

  createdAt: string;
  completedAt?: string;

  /**
   * Indique si la vente a été créée hors-ligne puis synchronisée.
   * Permet de tracer les ventes en attente de synchro dans les rapports.
   */
  createdOffline: boolean;
  /** UUID généré côté client au moment de la création offline, sert de clé d'idempotence serveur */
  clientGeneratedId: string;
}

/** DTO envoyé à l'API pour finaliser une vente — totalPaid/amountDue/paymentStatus sont calculés côté serveur */
export type SaleUpsertDto = Omit<
  Sale,
  'id' | 'createdAt' | 'completedAt' | 'subtotal' | 'totalDiscount' | 'total' | 'totalPaid' | 'amountDue' | 'paymentStatus'
>;
