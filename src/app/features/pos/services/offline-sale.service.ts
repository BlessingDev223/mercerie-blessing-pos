import { Injectable, signal } from '@angular/core';
import { openDB, IDBPDatabase } from 'idb';
import { environment } from '@env/environment';
import { SaleUpsertDto } from '@core/models/sale.model';

const PENDING_SALES_STORE = 'pending-sales';

interface PendingSale {
  clientGeneratedId: string;
  payload: SaleUpsertDto;
  createdAt: string;
}

/**
 * Implémente la persistance offline du POS exigée par le CDC (4.2) :
 * - Toute vente validée hors-ligne est écrite dans IndexedDB avec un
 *   clientGeneratedId (UUID) qui sert de clé d'idempotence côté NestJS.
 * - Le Service Worker (ngsw) assure le cache des assets ; CETTE classe
 *   assure la persistance des DONNÉES transactionnelles (les ventes),
 *   ce qui est un besoin distinct du cache de fichiers statiques.
 * - synchronize() est appelée au retour de connexion (voir ConnectivityService).
 */
@Injectable({ providedIn: 'root' })
export class OfflineSaleService {
  private dbPromise: Promise<IDBPDatabase> | null = null;

  /** Nombre de ventes en attente de synchronisation, pour affichage d'un badge en caisse */
  readonly pendingCount = signal(0);

  constructor() {
    // Reflète dès le démarrage les ventes déjà en attente (ex: restées bloquées
    // suite à une session précédente), pas seulement les nouvelles mises en file.
    this.refreshPendingCount();
  }

  private getDb(): Promise<IDBPDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = openDB(environment.offlineDbName, environment.offlineDbVersion, {
        upgrade(db) {
          if (!db.objectStoreNames.contains(PENDING_SALES_STORE)) {
            db.createObjectStore(PENDING_SALES_STORE, { keyPath: 'clientGeneratedId' });
          }
        },
      });
    }
    return this.dbPromise;
  }

  async queueSale(payload: SaleUpsertDto): Promise<string> {
    const clientGeneratedId = crypto.randomUUID();
    const db = await this.getDb();
    const record: PendingSale = { clientGeneratedId, payload, createdAt: new Date().toISOString() };
    await db.put(PENDING_SALES_STORE, record);
    await this.refreshPendingCount();
    return clientGeneratedId;
  }

  async getPendingSales(): Promise<PendingSale[]> {
    const db = await this.getDb();
    return db.getAll(PENDING_SALES_STORE);
  }

  async removePendingSale(clientGeneratedId: string): Promise<void> {
    const db = await this.getDb();
    await db.delete(PENDING_SALES_STORE, clientGeneratedId);
    await this.refreshPendingCount();
  }

  private async refreshPendingCount(): Promise<void> {
    const db = await this.getDb();
    const count = await db.count(PENDING_SALES_STORE);
    this.pendingCount.set(count);
  }
}
