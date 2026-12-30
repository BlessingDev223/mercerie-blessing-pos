import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, Subject, switchMap, of } from 'rxjs';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ClientService } from '@core/services/client.service';
import { DebtService } from '@core/services/debt.service';
import { Client } from '@core/models/client.model';

/**
 * Écran clients & fidélité (CDC 2.4, Priorité 3).
 * Affiche le cumul dépensé, le métrage acheté, les points fidélité et,
 * le cas échéant, une créance en cours (module Dettes / Restes dus).
 */
@Component({
  selector: 'app-client-list',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  templateUrl: './client-list.component.html',
  styleUrl: './client-list.component.scss',
})
export class ClientListComponent implements OnInit {
  private readonly clientService = inject(ClientService);
  private readonly debtService = inject(DebtService);
  private readonly searchTerm$ = new Subject<string>();

  readonly clients = signal<Client[]>([]);
  readonly debtByClientId = signal<Map<string, number>>(new Map());
  readonly searchQuery = signal('');
  readonly loading = signal(true);
  readonly displayedColumns = [
    'fullName',
    'contact',
    'professional',
    'totalSpent',
    'meters',
    'points',
    'debt',
    'actions',
  ];

  ngOnInit(): void {
    this.loadAll();
    this.loadDebts();

    this.searchTerm$
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        switchMap((query) => (query.length >= 2 ? this.clientService.search(query) : this.clientService.list())),
      )
      .subscribe((clients) => this.clients.set(clients));
  }

  onSearchInput(value: string): void {
    this.searchQuery.set(value);
    this.searchTerm$.next(value);
  }

  debtFor(clientId: string): number {
    return this.debtByClientId().get(clientId) ?? 0;
  }

  private loadAll(): void {
    this.clientService.list().subscribe({
      next: (clients) => {
        this.clients.set(clients);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  private loadDebts(): void {
    this.debtService.listOutstanding().subscribe((debts) => {
      const map = new Map<string, number>();
      for (const { sale } of debts) {
        if (!sale.clientId) continue;
        map.set(sale.clientId, (map.get(sale.clientId) ?? 0) + Number(sale.amountDue));
      }
      this.debtByClientId.set(map);
    });
  }
}
