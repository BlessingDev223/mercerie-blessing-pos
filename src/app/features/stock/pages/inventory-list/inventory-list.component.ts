import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { StockService } from '@core/services/stock.service';
import { InventorySession, InventoryType } from '@core/models/stock.model';

/** CDC 2.3 : "inventaires tournants ou annuels avec édition d'un rapport d'écarts de stock" */
@Component({
  selector: 'app-inventory-list',
  standalone: true,
  imports: [CommonModule, RouterLink, MatTableModule, MatButtonModule, MatIconModule, MatChipsModule],
  templateUrl: './inventory-list.component.html',
  styleUrl: './inventory-list.component.scss',
})
export class InventoryListComponent implements OnInit {
  private readonly stockService = inject(StockService);
  private readonly router = inject(Router);

  readonly sessions = signal<InventorySession[]>([]);
  readonly loading = signal(true);
  readonly starting = signal(false);
  readonly displayedColumns = ['type', 'status', 'startedAt', 'closedAt', 'actions'];

  ngOnInit(): void {
    this.loadSessions();
  }

  startInventory(type: InventoryType): void {
    this.starting.set(true);
    this.stockService.startInventory(type).subscribe({
      next: (session) => {
        this.starting.set(false);
        this.router.navigate(['/stock/inventory', session.id]);
      },
      error: () => this.starting.set(false),
    });
  }

  private loadSessions(): void {
    this.stockService.listInventorySessions().subscribe({
      next: (sessions) => {
        this.sessions.set(sessions);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
