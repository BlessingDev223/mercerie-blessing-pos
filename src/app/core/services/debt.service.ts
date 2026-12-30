import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import {
  DebtPayment,
  OutstandingDebtSale,
  RecordDebtPaymentDto,
} from '@core/models/debt.model';
import { Sale } from '@core/models/sale.model';

/** Module Dettes / Restes dus */
@Injectable({ providedIn: 'root' })
export class DebtService {
  private readonly api = inject(ApiService);

  listOutstanding(): Observable<OutstandingDebtSale[]> {
    return this.api.get<OutstandingDebtSale[]>('debts');
  }

  listByClient(clientId: string): Observable<OutstandingDebtSale[]> {
    return this.api.get<OutstandingDebtSale[]>(`debts/client/${clientId}`);
  }

  getPaymentHistory(saleId: string): Observable<DebtPayment[]> {
    return this.api.get<DebtPayment[]>(`debts/sale/${saleId}/payments`);
  }

  recordPayment(dto: RecordDebtPaymentDto): Observable<Sale> {
    return this.api.post<Sale>('debts/payments', dto);
  }

  /** Réservé ADMIN côté serveur */
  writeOff(saleId: string, reason?: string): Observable<Sale> {
    return this.api.patch<Sale>(`debts/sale/${saleId}/write-off`, { reason });
  }
}
