import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { DailySalesReport, WeeklySalesReport, MonthlySalesReport } from '@core/models/stats.model';
import { AccountActivity } from '@core/models/account-activity.model';

@Injectable({ providedIn: 'root' })
export class StatsService {
  private readonly api = inject(ApiService);

  /** CDC "Statistiques" (Priorité 1) : ventes du jour + marge nette. Réservé au rôle ADMIN côté serveur. */
  getDailyReport(date: string): Observable<DailySalesReport> {
    return this.api.get<DailySalesReport>('stats/daily', { date });
  }

  /** Semaine (lundi -> dimanche) contenant la date donnée */
  getWeeklyReport(date: string): Observable<WeeklySalesReport> {
    return this.api.get<WeeklySalesReport>('stats/weekly', { date });
  }

  /** Mois calendaire complet */
  getMonthlyReport(year: number, month: number): Observable<MonthlySalesReport> {
    return this.api.get<MonthlySalesReport>('stats/monthly', { year, month });
  }

  /** Ventes, dettes, versements et remboursements par compte utilisateur */
  getAccountsActivity(): Observable<AccountActivity[]> {
    return this.api.get<AccountActivity[]>('stats/accounts-activity');
  }
}
