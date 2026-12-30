import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTabsModule } from '@angular/material/tabs';
import { StatsService } from '@core/services/stats.service';
import { DebtService } from '@core/services/debt.service';
import { DailySalesReport, WeeklySalesReport, MonthlySalesReport } from '@core/models/stats.model';

interface ClientDebtSummary {
  clientId: string;
  clientName: string;
  totalDue: number;
}

/**
 * Route protégée par roleGuard(['ADMIN']) dans app.routes.ts.
 * CDC 4.3 : "Interdiction de navigation vers les écrans statistiques" pour le profil Caissier.
 * CDC 3 (Priorité 1) : "Rapport des ventes quotidiennes et calcul automatique des marges nettes".
 * + Rapports hebdomadaire/mensuel et total des dettes accordées (module Dettes / Restes dus).
 */
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatTabsModule,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly statsService = inject(StatsService);
  private readonly debtService = inject(DebtService);

  // --- Rapport quotidien ---
  readonly selectedDate = signal(this.today());
  readonly dailyReport = signal<DailySalesReport | null>(null);
  readonly loadingDaily = signal(false);
  readonly dailyError = signal<string | null>(null);

  // --- Rapport hebdomadaire ---
  readonly selectedWeekDate = signal(this.today());
  readonly weeklyReport = signal<WeeklySalesReport | null>(null);
  readonly loadingWeekly = signal(false);
  readonly weeklyError = signal<string | null>(null);

  // --- Rapport mensuel ---
  readonly selectedMonth = signal(this.currentYearMonth());
  readonly monthlyReport = signal<MonthlySalesReport | null>(null);
  readonly loadingMonthly = signal(false);
  readonly monthlyError = signal<string | null>(null);

  // --- Dettes en cours (vue d'ensemble, toutes périodes confondues) ---
  readonly totalOutstandingDebt = signal(0);
  readonly debtByClient = signal<ClientDebtSummary[]>([]);
  readonly showDebtDetail = signal(false);

  readonly dailyMarginRate = computed(() => this.marginRateOf(this.dailyReport()));
  readonly weeklyMarginRate = computed(() => this.marginRateOf(this.weeklyReport()));
  readonly monthlyMarginRate = computed(() => this.marginRateOf(this.monthlyReport()));

  ngOnInit(): void {
    this.loadDailyReport();
    this.loadWeeklyReport();
    this.loadMonthlyReport();
    this.loadOutstandingDebts();
  }

  onDateChange(value: string): void {
    this.selectedDate.set(value);
    this.loadDailyReport();
  }

  onWeekDateChange(value: string): void {
    this.selectedWeekDate.set(value);
    this.loadWeeklyReport();
  }

  onMonthChange(value: string): void {
    this.selectedMonth.set(value);
    this.loadMonthlyReport();
  }

  toggleDebtDetail(): void {
    this.showDebtDetail.update((v) => !v);
  }

  private loadDailyReport(): void {
    this.loadingDaily.set(true);
    this.dailyError.set(null);

    this.statsService.getDailyReport(this.selectedDate()).subscribe({
      next: (report) => {
        this.dailyReport.set(report);
        this.loadingDaily.set(false);
      },
      error: () => {
        this.dailyError.set('Impossible de charger le rapport pour cette date.');
        this.loadingDaily.set(false);
      },
    });
  }

  private loadWeeklyReport(): void {
    this.loadingWeekly.set(true);
    this.weeklyError.set(null);

    this.statsService.getWeeklyReport(this.selectedWeekDate()).subscribe({
      next: (report) => {
        this.weeklyReport.set(report);
        this.loadingWeekly.set(false);
      },
      error: () => {
        this.weeklyError.set('Impossible de charger le rapport pour cette semaine.');
        this.loadingWeekly.set(false);
      },
    });
  }

  private loadMonthlyReport(): void {
    this.loadingMonthly.set(true);
    this.monthlyError.set(null);

    const [year, month] = this.selectedMonth().split('-').map(Number);

    this.statsService.getMonthlyReport(year, month).subscribe({
      next: (report) => {
        this.monthlyReport.set(report);
        this.loadingMonthly.set(false);
      },
      error: () => {
        this.monthlyError.set('Impossible de charger le rapport pour ce mois.');
        this.loadingMonthly.set(false);
      },
    });
  }

  private loadOutstandingDebts(): void {
    this.debtService.listOutstanding().subscribe((debts) => {
      let total = 0;
      const byClient = new Map<string, ClientDebtSummary>();

      for (const { sale, clientName } of debts) {
        total += Number(sale.amountDue);
        if (!sale.clientId) continue;

        const existing = byClient.get(sale.clientId);
        if (existing) {
          existing.totalDue += Number(sale.amountDue);
        } else {
          byClient.set(sale.clientId, {
            clientId: sale.clientId,
            clientName: clientName ?? 'Client inconnu',
            totalDue: Number(sale.amountDue),
          });
        }
      }

      this.totalOutstandingDebt.set(this.round(total));
      this.debtByClient.set([...byClient.values()].sort((a, b) => b.totalDue - a.totalDue));
    });
  }

  private marginRateOf(report: { revenue: number; netMargin: number } | null): number {
    if (!report || report.revenue === 0) return 0;
    return Math.round((report.netMargin / report.revenue) * 1000) / 10;
  }

  private round(value: number): number {
    return Math.round(value * 100) / 100;
  }

  private today(): string {
    return new Date().toISOString().slice(0, 10);
  }

  /** Format attendu par <input type="month"> : YYYY-MM */
  private currentYearMonth(): string {
    const now = new Date();
    return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  }
}
