export interface AccountActivityUser {
  id: string;
  username: string;
  fullName: string;
  role: 'ADMIN' | 'CASHIER';
  active: boolean;
}

export interface AccountSaleActivity {
  id: string;
  date: string;
  clientName: string | null;
  total: number;
  initialPaid: number;
  debtGranted: number;
  totalPaid: number;
  amountDue: number;
  refundedAmount: number;
  status: string;
}

export interface AccountDebtPaymentActivity {
  id: string;
  date: string;
  saleId: string;
  clientName: string | null;
  amount: number;
  note?: string;
}

export interface AccountRefundActivity {
  id: string;
  date: string;
  saleId?: string;
  clientName: string | null;
  quantity: number;
  amount: number;
  note?: string;
}

export interface AccountActivity {
  user: AccountActivityUser;
  summary: {
    salesCount: number;
    grossSales: number;
    netSales: number;
    collectedAtSale: number;
    debtsGranted: number;
    outstandingDebt: number;
    debtPaymentsCount: number;
    debtPaymentsCollected: number;
    refundsCount: number;
    refundedQuantity: number;
    refundedAmount: number;
  };
  sales: AccountSaleActivity[];
  debtPayments: AccountDebtPaymentActivity[];
  refunds: AccountRefundActivity[];
}
