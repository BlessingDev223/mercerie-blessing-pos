import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged, switchMap, of } from 'rxjs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatBadgeModule } from '@angular/material/badge';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { ReceiptComponent } from '@shared/components/receipt/receipt.component';
import { ChangePasswordDialogComponent } from '@shared/components/change-password-dialog/change-password-dialog.component';

import { ProductService } from '@core/services/product.service';
import { SaleService } from '@core/services/sale.service';
import { AuthService } from '@core/services/auth.service';
import { ClientService } from '@core/services/client.service';
import { ProductSearchResult } from '@core/models/product.model';
import { PaymentSplit, Sale, SaleLine, SaleUpsertDto } from '@core/models/sale.model';
import { Client } from '@core/models/client.model';

/**
 * Écran de caisse tactile.
 * Implémente les exigences CDC 2.2 :
 * - Recherche prédictive (nom / référence / code couleur fabricant)
 * - Calcul dynamique du prix pour les articles vendus à la découpe (quantités décimales)
 * - Mise en attente de ticket
 * - Paiement multi-modal (paiement fractionné)
 */
@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatListModule,
    MatBadgeModule,
    MatTabsModule,
    MatTooltipModule,
    MatCardModule,
    RouterLink,
    ReceiptComponent,
  ],
  templateUrl: './register.component.html',
  styleUrl: './register.component.scss',
})
export class RegisterComponent implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly saleService = inject(SaleService);
  readonly authService = inject(AuthService);
  private readonly clientService = inject(ClientService);
  private readonly dialog = inject(MatDialog);

  private readonly searchTerm$ = new Subject<string>();
  private readonly clientSearchTerm$ = new Subject<string>();

  readonly searchQuery = signal('');
  readonly searchResults = signal<ProductSearchResult[]>([]);
  readonly cartLines = signal<SaleLine[]>([]);
  readonly heldSales = signal<Sale[]>([]);
  readonly amountPaidInput = signal<number | null>(null);
  readonly processing = signal(false);
  readonly saleError = signal<string | null>(null);
  readonly lastCompletedSale = signal<Sale | null>(null);
  readonly lastCompletedClientName = signal<string | null>(null);
  /** Ticket en attente actuellement repris dans le panier (à annuler après encaissement). */
  readonly heldSaleId = signal<string | null>(null);

  /** Sélection du client pour la vente en cours (CDC 2.4 : fidélité) — optionnelle */
  readonly clientSearchQuery = signal('');
  readonly clientSearchResults = signal<Client[]>([]);
  readonly selectedClient = signal<Client | null>(null);

  readonly registerId = 'REGISTER-01'; // TODO: rendre configurable par poste (multi-caisse)

  readonly subtotal = computed(() =>
    this.cartLines().reduce((sum, line) => sum + line.lineTotal, 0),
  );
  /** Champ vide = encaissement de la totalité ; montant saisi = paiement partiel. */
  readonly totalPaid = computed(() => {
    const entered = this.amountPaidInput();
    if (entered === null) return this.subtotal();
    return Math.min(Math.max(0, this.roundCurrency(Number(entered) || 0)), this.subtotal());
  });
  readonly remainingToPay = computed(() => Math.max(0, this.roundCurrency(this.subtotal() - this.totalPaid())));
  readonly amountPaidError = computed(() => {
    const entered = this.amountPaidInput();
    if (entered === null) return null;
    const value = Number(entered);
    if (!Number.isFinite(value) || value < 0) {
      return 'Le montant payé doit être un nombre positif.';
    }
    if (value > this.subtotal() + 0.009) {
      return `Le montant payé ne peut pas dépasser le total (${this.subtotal()} F CFA).`;
    }
    return null;
  });

  /**
   * Module Dettes / Restes dus : une vente peut être finalisée avec un reste
   * dû SEULEMENT si un client est sélectionné (impossible de faire crédit à
   * un client anonyme). Sans client, il faut encaisser le montant total.
   */
  readonly isCreditSale = computed(() => this.remainingToPay() > 0 && this.selectedClient() !== null);
  readonly canCompleteSale = computed(
    () =>
      this.cartLines().length > 0 &&
      this.amountPaidError() === null &&
      (this.remainingToPay() === 0 || this.selectedClient() !== null),
  );
  readonly salePayments = computed<PaymentSplit[]>(() => {
    const paid = this.totalPaid();
    return paid > 0 ? [{ method: 'CASH', amount: paid }] : [];
  });

  ngOnInit(): void {
    this.searchTerm$
      .pipe(
        debounceTime(200),
        distinctUntilChanged(),
        switchMap((query) => (query.length >= 2 ? this.productService.search(query) : of([]))),
      )
      .subscribe((results) => this.searchResults.set(results));

    this.clientSearchTerm$
      .pipe(
        debounceTime(200),
        distinctUntilChanged(),
        switchMap((query) => (query.length >= 2 ? this.clientService.search(query) : of([]))),
      )
      .subscribe((results) => this.clientSearchResults.set(results));

    this.refreshHeldSales();
  }

  onSearchInput(value: string): void {
    this.searchQuery.set(value);
    this.searchTerm$.next(value);
  }

  onClientSearchInput(value: string): void {
    this.clientSearchQuery.set(value);
    this.clientSearchTerm$.next(value);
  }

  openChangePassword(): void {
    this.dialog.open(ChangePasswordDialogComponent, { width: '420px' });
  }

  logout(): void {
    this.authService.logout();
  }

  selectClient(client: Client): void {
    this.selectedClient.set(client);
    this.clientSearchQuery.set('');
    this.clientSearchResults.set([]);
  }

  clearSelectedClient(): void {
    this.selectedClient.set(null);
  }

  onAmountPaidChange(value: number | string | null): void {
    if (value === null || value === undefined || String(value) === '') {
      this.amountPaidInput.set(null);
      return;
    }
    const parsed = Number(value);
    this.amountPaidInput.set(Number.isFinite(parsed) ? parsed : null);
  }

  addToCart(result: ProductSearchResult, quantity = 1): void {
    const { product, variant } = result;
    const line: SaleLine = {
      id: crypto.randomUUID(),
      productId: product.id,
      variantId: variant.id,
      label: `${product.name} — ${variant.attributes.map((a) => a.value).join(' / ')}`,
      quantity,
      unitPrice: variant.unitPrice,
      lineTotal: this.roundCurrency(variant.unitPrice * quantity),
    };
    this.cartLines.update((lines) => [...lines, line]);
    this.searchQuery.set('');
    this.searchResults.set([]);
  }

  /** Appelé lors de la saisie manuelle d'une quantité décimale pour un article à la découpe */
  updateLineQuantity(lineId: string, quantity: number): void {
    this.cartLines.update((lines) =>
      lines.map((line) =>
        line.id === lineId
          ? { ...line, quantity, lineTotal: this.roundCurrency(line.unitPrice * quantity) }
          : line,
      ),
    );
  }

  removeLine(lineId: string): void {
    this.cartLines.update((lines) => lines.filter((line) => line.id !== lineId));
  }

  /** Mise en attente : gèle le ticket en cours pour encaisser un autre client (CDC 2.2) */
  holdCurrentSale(): void {
    if (this.cartLines().length === 0) return;

    this.saleError.set(null);
    const dto = this.buildSaleDto('HELD');
    const previousHeldId = this.heldSaleId();

    this.saleService.hold(dto).subscribe({
      next: () => {
        if (previousHeldId) {
          this.saleService.cancelHeld(previousHeldId).subscribe({
            next: () => this.refreshHeldSales(),
            error: () => this.refreshHeldSales(),
          });
        } else {
          this.refreshHeldSales();
        }
        this.resetCart();
      },
      error: (err) => this.handleSaleError(err),
    });
  }

  resumeHeldSale(sale: Sale): void {
    this.heldSaleId.set(sale.id);
    // Les ids de lignes sont purement locaux côté UI ; le serveur génère les siens.
    this.cartLines.set(sale.lines.map((line) => ({ ...line, id: crypto.randomUUID() })));
    const paid = this.roundCurrency(sale.payments.reduce((sum, p) => sum + Number(p.amount), 0));
    this.amountPaidInput.set(paid > 0 ? paid : null);

    if (sale.clientId) {
      this.clientService.getById(sale.clientId).subscribe((client) => this.selectedClient.set(client));
    } else {
      this.selectedClient.set(null);
    }
  }

  cancelHeldSale(sale: Sale): void {
    if (!confirm(`Annuler le ticket #${sale.id} ?`)) return;
    this.saleService.cancelHeld(sale.id).subscribe({
      next: () => {
        if (this.heldSaleId() === sale.id) {
          this.heldSaleId.set(null);
        }
        this.refreshHeldSales();
      },
      error: (err) => {
        this.saleError.set(
          (err as { error?: { message?: string } })?.error?.message ?? "Erreur lors de l'annulation du ticket.",
        );
      },
    });
  }

  completeSale(): void {
    if (!this.canCompleteSale()) return;

    this.processing.set(true);
    this.saleError.set(null);
    const dto = this.buildSaleDto('COMPLETED');
    const heldId = this.heldSaleId();
    const clientName = this.selectedClient()?.fullName ?? null;
    this.saleService.complete(dto).subscribe({
      next: (sale) => {
        this.processing.set(false);
        this.lastCompletedSale.set(sale);
        this.lastCompletedClientName.set(clientName);
        if (heldId) {
          this.saleService.cancelHeld(heldId).subscribe({
            next: () => this.refreshHeldSales(),
            error: () => this.refreshHeldSales(),
          });
        }
        this.resetCart();
      },
      error: (err) => this.handleSaleError(err),
    });
  }

  dismissReceipt(): void {
    this.lastCompletedSale.set(null);
    this.lastCompletedClientName.set(null);
  }

  printReceipt(): void {
    setTimeout(() => window.print(), 0);
  }

  private handleSaleError(err: unknown): void {
    this.processing.set(false);
    const message = (err as { error?: { message?: string | string[] } })?.error?.message;
    this.saleError.set(
      Array.isArray(message) ? message.join(' ') : message ?? "Erreur lors de l'enregistrement de la vente.",
    );
  }

  private buildSaleDto(status: 'HELD' | 'COMPLETED'): SaleUpsertDto {
    return {
      registerId: this.registerId,
      cashierId: this.authService.currentUser()?.id ?? '',
      clientId: this.selectedClient()?.id,
      lines: this.cartLines(),
      payments: status === 'HELD' ? [] : this.salePayments(),
      status,
      createdOffline: false,
      clientGeneratedId: crypto.randomUUID(),
    };
  }

  private refreshHeldSales(): void {
    this.saleService.listHeld(this.registerId).subscribe((sales) => this.heldSales.set(sales));
  }

  private resetCart(): void {
    this.cartLines.set([]);
    this.amountPaidInput.set(null);
    this.selectedClient.set(null);
    this.heldSaleId.set(null);
  }

  private roundCurrency(value: number): number {
    return Math.round(value * 100) / 100;
  }
}
