import { Injectable, inject, signal } from '@angular/core';
import { SaleService } from '@core/services/sale.service';
import { OfflineSaleService } from './offline-sale.service';

/**
 * Écoute les événements online/offline du navigateur.
 * Dès la reconnexion, rejoue les ventes en attente vers l'API NestJS
 * (CDC 4.2 : "synchronisation automatique des transactions vers la base
 * de données centrale dès la reconnexion").
 */
@Injectable({ providedIn: 'root' })
export class ConnectivityService {
  private readonly saleService = inject(SaleService);
  private readonly offlineSaleService = inject(OfflineSaleService);

  readonly isOnline = signal(navigator.onLine);

  init(): void {
    window.addEventListener('online', () => {
      this.isOnline.set(true);
      this.synchronizePendingSales();
    });
    window.addEventListener('offline', () => this.isOnline.set(false));

    if (this.isOnline()) {
      this.synchronizePendingSales();
    }
  }

  /** Permet de déclencher une resynchronisation à la demande (bouton manuel) */
  syncNow(): void {
    this.synchronizePendingSales();
  }

  private async synchronizePendingSales(): Promise<void> {
    const pendingSales = await this.offlineSaleService.getPendingSales();

    for (const pending of pendingSales) {
      this.saleService.complete(pending.payload).subscribe({
        next: () => this.offlineSaleService.removePendingSale(pending.clientGeneratedId),
        // En cas d'échec (ex: conflit stock), la vente reste en file pour une prochaine tentative
        error: (err) => console.error('Échec de synchronisation vente offline', err),
      });
    }
  }
}
