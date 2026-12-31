import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { StockService } from '@core/services/stock.service';
import { ProductService } from '@core/services/product.service';
import { PurchaseOrder, Supplier } from '@core/models/stock.model';
import { Product, ProductVariant } from '@core/models/product.model';

@Component({
  selector: 'app-stock-overview',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatInputModule,
  ],
  templateUrl: './stock-overview.component.html',
  styleUrl: './stock-overview.component.scss',
})
export class StockOverviewComponent implements OnInit {
  private readonly stockService = inject(StockService);
  private readonly productService = inject(ProductService);

  readonly suggestedOrders = signal<PurchaseOrder[]>([]);
  readonly orders = signal<PurchaseOrder[]>([]);
  readonly suppliers = signal<Record<string, string>>({});
  readonly variants = signal<Record<string, { label: string; product: Product; variant: ProductVariant }>>({});
  readonly receiving = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  receiveQty: Record<string, number> = {};

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    forkJoin({
      suggested: this.stockService.listSuggestedOrders(),
      orders: this.stockService.listOrders(),
      suppliers: this.stockService.listSuppliers(),
      products: this.productService.list(),
    }).subscribe({
      next: ({ suggested, orders, suppliers, products }) => {
        this.suggestedOrders.set(suggested);
        this.orders.set(orders);
        this.suppliers.set(Object.fromEntries(suppliers.map((s: Supplier) => [s.id, s.name])));
        const variantMap: Record<string, { label: string; product: Product; variant: ProductVariant }> = {};
        for (const product of products) {
          for (const variant of product.variants) {
            const attrs = variant.attributes.map((a) => a.value).join(' / ');
            variantMap[variant.id] = {
              label: attrs ? `${product.name} — ${attrs}` : product.name,
              product,
              variant,
            };
          }
        }
        this.variants.set(variantMap);
        for (const order of orders) {
          for (const line of order.lines) {
            const key = this.lineKey(order.id, line.variantId);
            if (this.receiveQty[key] === undefined) {
              this.receiveQty[key] = this.remaining(line);
            }
          }
        }
      },
      error: () => this.errorMessage.set('Impossible de charger les commandes fournisseurs.'),
    });
  }

  confirmOrder(order: PurchaseOrder): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.stockService.confirmOrder(order.id).subscribe({
      next: () => {
        this.successMessage.set('Commande validée et prête à être réceptionnée.');
        this.loadAll();
      },
      error: (err) => this.errorMessage.set(err?.error?.message ?? 'Erreur lors de la validation.'),
    });
  }

  lineKey(orderId: string, variantId: string): string {
    return `${orderId}:${variantId}`;
  }

  variantLabel(variantId: string): string {
    return this.variants()[variantId]?.label ?? variantId;
  }

  supplierName(supplierId: string): string {
    return this.suppliers()[supplierId] ?? supplierId;
  }

  statusLabel(status: string): string {
    return (
      {
        DRAFT: 'Proposition',
        SENT: 'Envoyée — à réceptionner',
        PARTIALLY_RECEIVED: 'Partiellement réceptionnée',
        RECEIVED: 'Réceptionnée',
        CANCELLED: 'Annulée',
      }[status] ?? status
    );
  }

  remaining(line: PurchaseOrder['lines'][number]): number {
    return Math.max(0, Number(line.quantityOrdered) - Number(line.quantityReceived ?? 0));
  }

  isReceivable(order: PurchaseOrder): boolean {
    return order.status === 'SENT' || order.status === 'PARTIALLY_RECEIVED';
  }

  receiveOrder(order: PurchaseOrder): void {
    const lines = order.lines
      .map((line) => {
        const qty = Number(this.receiveQty[this.lineKey(order.id, line.variantId)] ?? 0);
        return { variantId: line.variantId, quantity: Math.min(Math.max(0, qty), this.remaining(line)) };
      })
      .filter((line) => line.quantity > 0);
    if (lines.length === 0) {
      this.errorMessage.set('Saisissez au moins une quantité reçue.');
      return;
    }
    this.receiving.set(order.id);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.stockService.receiveOrder(order.id, lines).subscribe({
      next: () => {
        this.receiving.set(null);
        this.receiveQty = {};
        this.successMessage.set('Réception enregistrée : stock mis à jour.');
        this.loadAll();
      },
      error: (err) => {
        this.receiving.set(null);
        this.errorMessage.set(err?.error?.message ?? 'Erreur lors de la réception.');
      },
    });
  }
}
