import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { SaleService } from '@core/services/sale.service';
import { ClientService } from '@core/services/client.service';
import { UserService } from '@core/services/user.service';
import { Sale } from '@core/models/sale.model';
import { ReceiptComponent } from '@shared/components/receipt/receipt.component';

@Component({
  selector: 'app-sales-history',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    ReceiptComponent,
  ],
  templateUrl: './sales-history.component.html',
  styleUrl: './sales-history.component.scss',
})
export class SalesHistoryComponent implements OnInit {
  private readonly saleService = inject(SaleService);
  private readonly clientService = inject(ClientService);
  private readonly userService = inject(UserService);

  readonly sales = signal<Sale[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly searchQuery = signal('');
  readonly selectedSale = signal<Sale | null>(null);
  readonly refunding = signal(false);
  readonly clientNames = signal<Record<string, string>>({});
  readonly cashierNames = signal<Record<string, string>>({});

  refundQty: Record<string, number> = {};

  readonly filteredSales = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) return this.sales();
    return this.sales().filter((sale) => {
      const haystack = [
        sale.id,
        this.clientNameOf(sale),
        this.cashierNameOf(sale),
        sale.status,
        this.dateLabel(sale),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  });

  ngOnInit(): void {
    forkJoin({
      sales: this.saleService.list(),
      clients: this.clientService.list(),
      users: this.userService.list(),
    }).subscribe({
      next: ({ sales, clients, users }) => {
        this.clientNames.set(Object.fromEntries(clients.map((client) => [client.id, client.fullName])));
        this.cashierNames.set(Object.fromEntries(users.map((user) => [user.id, user.fullName])));
        this.sales.set(sales);
        this.loading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(err?.error?.message ?? "Impossible de charger l'historique des ventes.");
        this.loading.set(false);
      },
    });
  }

  onSearch(value: string): void {
    this.searchQuery.set(value);
  }

  selectSale(sale: Sale): void {
    this.selectedSale.set(sale);
    this.refundQty = {};
    this.successMessage.set(null);
    this.errorMessage.set(null);
  }

  closeDetail(): void {
    this.selectedSale.set(null);
    this.refundQty = {};
  }

  clientNameOf(sale: Sale): string {
    if (!sale.clientId) return 'Client anonyme';
    return this.clientNames()[sale.clientId] ?? 'Client inconnu';
  }

  cashierNameOf(sale: Sale): string {
    return this.cashierNames()[sale.cashierId] ?? 'Utilisateur inconnu';
  }

  dateLabel(sale: Sale): string {
    return new Date(sale.completedAt ?? sale.createdAt).toLocaleString('fr-FR');
  }

  statusLabel(status: string): string {
    return (
      {
        COMPLETED: 'Finalisée',
        PARTIALLY_REFUNDED: 'Partiellement remboursée',
        REFUNDED: 'Remboursée',
      }[status] ?? status
    );
  }

  remainingRefundable(line: Sale['lines'][number]): number {
    return Math.max(0, Number(line.quantity) - Number(line.refundedQuantity ?? 0));
  }

  canRefund(sale: Sale): boolean {
    return sale.status === 'COMPLETED' || sale.status === 'PARTIALLY_REFUNDED';
  }

  setRefundQty(lineId: string, value: number | null): void {
    this.refundQty[lineId] = Math.max(0, Number(value ?? 0));
  }

  refundSelected(): void {
    const sale = this.selectedSale();
    if (!sale || !this.canRefund(sale)) return;
    const items = sale.lines
      .map((line) => ({ lineId: line.id, quantity: Math.min(this.refundQty[line.id] ?? 0, this.remainingRefundable(line)) }))
      .filter((item) => item.quantity > 0);
    if (items.length === 0) {
      this.errorMessage.set('Saisissez au moins une quantité à rembourser.');
      return;
    }
    if (!confirm(`Confirmer le remboursement de ${items.length} ligne(s) sur le ticket #${sale.id.slice(0, 8)} ? Le stock sera recrédité.`)) {
      return;
    }

    this.refunding.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.saleService.refund(sale.id, items).subscribe({
      next: (updated) => {
        this.refunding.set(false);
        this.sales.update((list) => list.map((item) => (item.id === updated.id ? updated : item)));
        this.selectedSale.set(updated);
        this.refundQty = {};
        this.successMessage.set('Remboursement enregistré et stock recrédité.');
      },
      error: (err) => {
        this.refunding.set(false);
        const message = err?.error?.message;
        this.errorMessage.set(Array.isArray(message) ? message.join(' ') : message ?? 'Erreur lors du remboursement.');
      },
    });
  }

  printReceipt(): void {
    setTimeout(() => window.print(), 0);
  }
}
