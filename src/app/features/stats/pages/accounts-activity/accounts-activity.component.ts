import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { StatsService } from '@core/services/stats.service';
import { AccountActivity } from '@core/models/account-activity.model';

@Component({
  selector: 'app-accounts-activity',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './accounts-activity.component.html',
  styleUrl: './accounts-activity.component.scss',
})
export class AccountsActivityComponent implements OnInit {
  private readonly statsService = inject(StatsService);

  readonly accounts = signal<AccountActivity[]>([]);
  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly searchQuery = signal('');
  readonly selectedUserId = signal<string | null>(null);

  readonly filteredAccounts = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) return this.accounts();
    return this.accounts().filter((account) =>
      [account.user.fullName, account.user.username, account.user.role]
        .join(' ')
        .toLowerCase()
        .includes(query),
    );
  });

  readonly selectedAccount = computed(
    () => this.accounts().find((account) => account.user.id === this.selectedUserId()) ?? null,
  );

  readonly selectedDebtSales = computed(() =>
    (this.selectedAccount()?.sales ?? []).filter((sale) => sale.debtGranted > 0),
  );

  ngOnInit(): void {
    this.statsService.getAccountsActivity().subscribe({
      next: (accounts) => {
        this.accounts.set(accounts);
        this.loading.set(false);
      },
      error: (err) => {
        this.errorMessage.set(
          err?.error?.message ?? "Impossible de charger l'activité des comptes.",
        );
        this.loading.set(false);
      },
    });
  }

  onSearch(value: string): void {
    this.searchQuery.set(value);
  }

  selectAccount(account: AccountActivity): void {
    this.selectedUserId.set(account.user.id);
  }

  closeDetail(): void {
    this.selectedUserId.set(null);
  }

  roleLabel(role: string): string {
    return role === 'ADMIN' ? 'Administrateur' : 'Caissier';
  }

  statusLabel(status: string): string {
    return (
      {
        COMPLETED: 'Finalisée',
        PARTIALLY_REFUNDED: 'Partiellement remboursée',
        REFUNDED: 'Remboursée',
      }[status] ?? status
    );
  }

  dateLabel(value: string): string {
    return new Date(value).toLocaleString('fr-FR');
  }
}
