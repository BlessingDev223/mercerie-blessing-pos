import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { StockService } from '@core/services/stock.service';
import { ProductService } from '@core/services/product.service';
import { InventorySession } from '@core/models/stock.model';
import { Product, ProductVariant } from '@core/models/product.model';

interface CountableVariant {
  product: Product;
  variant: ProductVariant;
}

/**
 * Écran de comptage physique pendant un inventaire (CDC 2.3).
 * L'écart (countedQuantity - theoreticalQuantity) est calculé côté serveur
 * au moment de la saisie ; la clôture applique automatiquement les
 * corrections de stock constatées.
 */
@Component({
  selector: 'app-inventory-session',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatTableModule,
    MatChipsModule,
  ],
  templateUrl: './inventory-session.component.html',
  styleUrl: './inventory-session.component.scss',
})
export class InventorySessionComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly stockService = inject(StockService);
  private readonly productService = inject(ProductService);

  readonly session = signal<InventorySession | null>(null);
  readonly allVariants = signal<CountableVariant[]>([]);
  readonly filterQuery = signal('');
  readonly loading = signal(true);
  readonly closing = signal(false);
  readonly discrepancyColumns = ['reference', 'theoretical', 'counted', 'discrepancy'];

  readonly isClosed = computed(() => this.session()?.status === 'CLOSED');

  readonly filteredVariants = computed(() => {
    const query = this.filterQuery().toLowerCase().trim();
    if (query.length < 2) return [];
    return this.allVariants().filter(
      ({ product, variant }) =>
        product.name.toLowerCase().includes(query) ||
        variant.internalReference.toLowerCase().includes(query) ||
        variant.eanCode?.toLowerCase().includes(query),
    );
  });

  ngOnInit(): void {
    const sessionId = this.route.snapshot.paramMap.get('id');
    if (!sessionId) return;

    this.stockService.getInventorySession(sessionId).subscribe((session) => this.session.set(session));

    this.productService.list().subscribe({
      next: (products) => {
        this.allVariants.set(
          products.flatMap((product) => product.variants.map((variant) => ({ product, variant }))),
        );
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  recordCount(variant: ProductVariant, countedQuantity: number): void {
    const session = this.session();
    if (!session) return;

    this.stockService.recordInventoryCount(session.id, { variantId: variant.id, countedQuantity }).subscribe({
      next: (updated) => this.session.set(updated),
    });
  }

  labelFor(variantId: string): string {
    const entry = this.allVariants().find((v) => v.variant.id === variantId);
    return entry ? `${entry.product.name} — ${entry.variant.internalReference}` : variantId;
  }

  closeInventory(): void {
    const session = this.session();
    if (!session) return;

    this.closing.set(true);
    this.stockService.closeInventory(session.id).subscribe({
      next: (updated) => {
        this.session.set(updated);
        this.closing.set(false);
      },
      error: () => this.closing.set(false),
    });
  }
}
