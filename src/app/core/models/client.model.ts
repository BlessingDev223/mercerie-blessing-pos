export interface LoyaltyStats {
  /** Cumul en F CFA depuis l'inscription */
  totalSpent: number;
  /** Cumul de métrage acheté (tissus/rubans/élastiques confondus) utile pour le programme fidélité */
  totalMetersPurchased: number;
  points: number;
}

export interface Client {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
  /** Ex: couturière professionnelle, atelier -> conditions tarifaires spécifiques possibles */
  isProfessional: boolean;
  loyalty: LoyaltyStats;
  createdAt: string;
}

export type ClientUpsertDto = Pick<Client, 'fullName' | 'email' | 'phone' | 'isProfessional'>;
