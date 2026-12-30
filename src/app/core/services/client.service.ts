import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { Client, ClientUpsertDto } from '@core/models/client.model';

@Injectable({ providedIn: 'root' })
export class ClientService {
  private readonly api = inject(ApiService);

  list(): Observable<Client[]> {
    return this.api.get<Client[]>('clients');
  }

  getById(id: string): Observable<Client> {
    return this.api.get<Client>(`clients/${id}`);
  }

  /** Recherche rapide pour la sélection du client en caisse (CDC 2.4) */
  search(query: string): Observable<Client[]> {
    return this.api.get<Client[]>('clients/search', { q: query });
  }

  create(dto: ClientUpsertDto): Observable<Client> {
    return this.api.post<Client>('clients', dto);
  }

  update(id: string, dto: ClientUpsertDto): Observable<Client> {
    return this.api.patch<Client>(`clients/${id}`, dto);
  }
}
