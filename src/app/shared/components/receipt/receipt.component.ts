import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Sale } from '@core/models/sale.model';

@Component({
  selector: 'app-receipt',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './receipt.component.html',
  styleUrl: './receipt.component.scss',
})
export class ReceiptComponent {
  @Input({ required: true }) sale!: Sale;
  @Input() clientName?: string;
  @Input() cashierName?: string;

  shortId(id: string): string {
    return id ? id.slice(0, 8).toUpperCase() : '';
  }

  dateLabel(sale: Sale): string {
    return new Date(sale.completedAt ?? sale.createdAt).toLocaleString('fr-FR');
  }

  paymentLabel(method: string): string {
    return { CASH: 'Espèces', CARD: 'Carte', STORE_CREDIT: 'Avoir' }[method] ?? method;
  }

  statusLabel(status: string): string {
    return (
      {
        COMPLETED: 'Payée',
        PARTIALLY_REFUNDED: 'Partiellement remboursée',
        REFUNDED: 'Remboursée',
        HELD: 'En attente',
      }[status] ?? status
    );
  }
}
