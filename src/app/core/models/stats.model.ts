interface PeriodSalesReport {
  salesCount: number;
  revenue: number;
  netMargin: number;
  /** Total accordé en crédit sur la période (module Dettes / Restes dus), qu'il soit soldé ou non depuis */
  totalDebtsGranted: number;
}

export interface DailySalesReport extends PeriodSalesReport {
  date: string;
}

export interface WeeklySalesReport extends PeriodSalesReport {
  weekStart: string;
  weekEnd: string;
}

export interface MonthlySalesReport extends PeriodSalesReport {
  year: number;
  month: number;
}
