import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { StockService } from '@core/services/stock.service';
import { PurchaseOrder } from '@core/models/stock.model';

@Component({
  selector: 'app-stock-overview',
  standalone: true,
  imports: [CommonModule, RouterLink, MatButtonModule, MatCardModule, MatListModule, MatIconModule],
  templateUrl: './stock-overview.component.html',
  styleUrl: './stock-overview.component.scss',
})
export class StockOverviewComponent implements OnInit {
  private readonly stockService = inject(StockService);

  /** Propositions de commande générées automatiquement au franchissement des seuils (CDC 2.3) */
  readonly suggestedOrders = signal<PurchaseOrder[]>([]);

  ngOnInit(): void {
    this.stockService.listSuggestedOrders().subscribe((orders) => this.suggestedOrders.set(orders));
  }

  confirmOrder(order: PurchaseOrder): void {
    this.stockService.confirmOrder(order.id).subscribe(() => {
      this.suggestedOrders.update((orders) => orders.filter((o) => o.id !== order.id));
    });
  }
}
