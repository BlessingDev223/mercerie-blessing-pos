import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { Product, ProductSearchResult, ProductUpsertDto } from '@core/models/product.model';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly api = inject(ApiService);

  list(): Observable<Product[]> {
    return this.api.get<Product[]>('products');
  }

  getById(id: string, includeInactive = false): Observable<Product> {
    return this.api.get<Product>(`products/${id}`, includeInactive ? { includeInactive: 'true' } : undefined);
  }

  create(dto: ProductUpsertDto): Observable<Product> {
    return this.api.post<Product>('products', dto);
  }

  update(id: string, dto: ProductUpsertDto): Observable<Product> {
    return this.api.patch<Product>(`products/${id}`, dto);
  }

  delete(id: string): Observable<void> {
    return this.api.delete<void>(`products/${id}`);
  }

  /**
   * Moteur de recherche prédictif du POS : recherche par nom, référence interne,
   * code EAN ou code couleur fabricant (ex: nuancier DMC). Débounce géré côté composant.
   */
  search(query: string): Observable<ProductSearchResult[]> {
    return this.api.get<ProductSearchResult[]>('products/search', { q: query });
  }
}
