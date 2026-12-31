import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { Sale, SaleUpsertDto } from '@core/models/sale.model';

@Injectable({ providedIn: 'root' })
export class SaleService {
  private readonly api = inject(ApiService);

  /** Historique des ventes finalisées (ADMIN). */
  list(): Observable<Sale[]> {
    return this.api.get<Sale[]>('sales');
  }

  /** Finalise une vente. clientGeneratedId sert de clé d'idempotence côté NestJS
   * pour éviter les doublons lors de la synchronisation offline -> online. */
  complete(dto: SaleUpsertDto): Observable<Sale> {
    return this.api.post<Sale>('sales', dto);
  }

  hold(dto: SaleUpsertDto): Observable<Sale> {
    return this.api.post<Sale>('sales/hold', dto);
  }

  /** Annule un ticket mis en attente (sans impact stock). */
  cancelHeld(saleId: string): Observable<void> {
    return this.api.delete<void>(`sales/${saleId}/held`);
  }

  resumeHeld(saleId: string): Observable<Sale> {
    return this.api.get<Sale>(`sales/${saleId}`);
  }

  listHeld(registerId: string): Observable<Sale[]> {
    return this.api.get<Sale[]>('sales/held', { registerId });
  }

  refund(saleId: string, items: { lineId: string; quantity: number }[]): Observable<Sale> {
    return this.api.post<Sale>(`sales/${saleId}/refund`, { items });
  }
}
