import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ProductService } from '@core/services/product.service';
import { StockService } from '@core/services/stock.service';
import { Product, ProductVariant } from '@core/models/product.model';
import { StockMovement } from '@core/models/stock.model';

interface StockRow {
  product: Product;
  variant: ProductVariant;
}

@Component({
  selector: 'app-stock-movements',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
  ],
  templateUrl: './stock-movements.component.html',
  styleUrl: './stock-movements.component.scss',
})
export class StockMovementsComponent implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly stockService = inject(StockService);

  readonly rows = signal<StockRow[]>([]);
  readonly loading = signal(true);
  readonly searchQuery = signal('');
  readonly selected = signal<StockRow | null>(null);
  readonly movements = signal<StockMovement[]>([]);
  readonly loadingMovements = signal(false);
  readonly delta = signal<number | null>(null);
  readonly note = signal('');
  readonly saving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);

  readonly filteredRows = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) return this.rows();
    return this.rows().filter((row) => {
      const label = `${row.product.name} ${row.variant.internalReference} ${row.variant.attributes
        .map((a) => a.value)
        .join(' ')}`.toLowerCase();
      return label.includes(query);
    });
  });

  ngOnInit(): void {
    this.loadProducts();
  }

  loadProducts(): void {
    this.loading.set(true);
    this.productService.list().subscribe({
      next: (products) => {
        const rows: StockRow[] = [];
        for (const product of products) {
          for (const variant of product.variants) {
            rows.push({ product, variant });
          }
        }
        this.rows.set(rows);
        this.loading.set(false);
        const current = this.selected();
        if (current) {
          const refreshed = rows.find((row) => row.variant.id === current.variant.id);
          if (refreshed) this.selected.set(refreshed);
        }
      },
      error: () => {
        this.loading.set(false);
        this.errorMessage.set('Impossible de charger les articles.');
      },
    });
  }

  onSearch(value: string): void {
    this.searchQuery.set(value);
  }

  variantLabel(row: StockRow): string {
    const attrs = row.variant.attributes.map((a) => a.value).join(' / ');
    return attrs ? `${row.product.name} — ${attrs}` : row.product.name;
  }

  selectRow(row: StockRow): void {
    this.selected.set(row);
    this.delta.set(null);
    this.note.set('');
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.loadingMovements.set(true);
    this.stockService.getMovements(row.variant.id).subscribe({
      next: (movements) => {
        this.movements.set(movements);
        this.loadingMovements.set(false);
      },
      error: () => this.loadingMovements.set(false),
    });
  }

  applyMovement(sign: 1 | -1): void {
    const row = this.selected();
    const value = Number(this.delta());
    if (!row) return;
    if (!Number.isFinite(value) || value === 0) {
      this.errorMessage.set('Saisissez une quantité non nulle.');
      return;
    }
    const note = this.note().trim() || 'Ajustement manuel de stock';
    this.saving.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.stockService.correctStock(row.variant.id, sign * Math.abs(value), note).subscribe({
      next: () => {
        this.saving.set(false);
        this.delta.set(null);
        this.note.set('');
        this.successMessage.set('Mouvement enregistré.');
        this.loadProducts();
        this.refreshMovements(row.variant.id);
      },
      error: (err) => {
        this.saving.set(false);
        this.errorMessage.set(err?.error?.message ?? "Erreur lors de l'ajustement du stock.");
      },
    });
  }

  private refreshMovements(variantId: string): void {
    this.stockService.getMovements(variantId).subscribe((movements) => this.movements.set(movements));
  }

  movementLabel(type: string): string {
    return (
      {
        SALE: 'Vente',
        RETURN: 'Retour / remboursement',
        SUPPLIER_DELIVERY: 'Réception fournisseur',
        INVENTORY_ADJUSTMENT: 'Ajustement inventaire',
        MANUAL_CORRECTION: 'Correction manuelle',
      }[type] ?? type
    );
  }
}
