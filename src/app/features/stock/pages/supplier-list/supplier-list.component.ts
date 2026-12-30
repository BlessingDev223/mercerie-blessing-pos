import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { StockService } from '@core/services/stock.service';
import { Supplier } from '@core/models/stock.model';

@Component({
  selector: 'app-supplier-list',
  standalone: true,
  imports: [CommonModule, RouterLink, MatTableModule, MatButtonModule, MatIconModule],
  templateUrl: './supplier-list.component.html',
  styleUrl: './supplier-list.component.scss',
})
export class SupplierListComponent implements OnInit {
  private readonly stockService = inject(StockService);

  readonly suppliers = signal<Supplier[]>([]);
  readonly loading = signal(true);
  readonly displayedColumns = ['name', 'email', 'phone', 'actions'];

  ngOnInit(): void {
    this.stockService.listSuppliers().subscribe({
      next: (suppliers) => {
        this.suppliers.set(suppliers);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  deleteSupplier(supplier: Supplier): void {
    this.stockService.deleteSupplier(supplier.id).subscribe(() => {
      this.suppliers.update((list) => list.filter((s) => s.id !== supplier.id));
    });
  }
}
