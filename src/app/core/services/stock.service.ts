import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import {
  PurchaseOrder,
  StockMovement,
  Supplier,
  SupplierUpsertDto,
  InventorySession,
  RecordInventoryCountDto,
} from '@core/models/stock.model';

@Injectable({ providedIn: 'root' })
export class StockService {
  private readonly api = inject(ApiService);

  getMovements(variantId: string): Observable<StockMovement[]> {
    return this.api.get<StockMovement[]>(`stock/movements`, { variantId });
  }

  correctStock(variantId: string, quantityDelta: number, note: string): Observable<StockMovement> {
    return this.api.post<StockMovement>('stock/movements', {
      variantId,
      type: 'MANUAL_CORRECTION',
      quantityDelta,
      note,
    });
  }

  // --- Fournisseurs ---

  listSuppliers(): Observable<Supplier[]> {
    return this.api.get<Supplier[]>('suppliers');
  }

  getSupplier(id: string): Observable<Supplier> {
    return this.api.get<Supplier>(`suppliers/${id}`);
  }

  createSupplier(dto: SupplierUpsertDto): Observable<Supplier> {
    return this.api.post<Supplier>('suppliers', dto);
  }

  updateSupplier(id: string, dto: SupplierUpsertDto): Observable<Supplier> {
    return this.api.patch<Supplier>(`suppliers/${id}`, dto);
  }

  deleteSupplier(id: string): Observable<void> {
    return this.api.delete<void>(`suppliers/${id}`);
  }

  // --- Commandes fournisseurs ---

  listSuggestedOrders(): Observable<PurchaseOrder[]> {
    return this.api.get<PurchaseOrder[]>('purchase-orders/suggested');
  }

  listOrders(): Observable<PurchaseOrder[]> {
    return this.api.get<PurchaseOrder[]>('purchase-orders');
  }

  confirmOrder(orderId: string): Observable<PurchaseOrder> {
    return this.api.patch<PurchaseOrder>(`purchase-orders/${orderId}`, { status: 'SENT' });
  }

  receiveOrder(
    orderId: string,
    lines: { variantId: string; quantity: number }[],
  ): Observable<PurchaseOrder> {
    return this.api.patch<PurchaseOrder>(`purchase-orders/${orderId}/receive`, { lines });
  }

  // --- Inventaires ---

  listInventorySessions(): Observable<InventorySession[]> {
    return this.api.get<InventorySession[]>('inventory-sessions');
  }

  getInventorySession(id: string): Observable<InventorySession> {
    return this.api.get<InventorySession>(`inventory-sessions/${id}`);
  }

  startInventory(type: 'ANNUAL' | 'ROTATING'): Observable<InventorySession> {
    return this.api.post<InventorySession>('inventory-sessions', { type });
  }

  recordInventoryCount(sessionId: string, dto: RecordInventoryCountDto): Observable<InventorySession> {
    return this.api.patch<InventorySession>(`inventory-sessions/${sessionId}/count`, dto);
  }

  closeInventory(sessionId: string): Observable<InventorySession> {
    return this.api.patch<InventorySession>(`inventory-sessions/${sessionId}`, { status: 'CLOSED' });
  }
}
