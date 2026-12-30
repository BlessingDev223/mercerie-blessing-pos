import { Sale } from './sale.model';

export interface OutstandingDebtSale {
  sale: Sale;
  clientName: string | null;
}

export interface DebtPayment {
  id: string;
  saleId: string;
  clientId: string;
  amount: number;
  note?: string;
  createdByUserId: string;
  createdAt: string;
}

export interface RecordDebtPaymentDto {
  saleId: string;
  amount: number;
  note?: string;
}
