import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { ClientService } from '@core/services/client.service';
import { DebtService } from '@core/services/debt.service';
import { OutstandingDebtSale } from '@core/models/debt.model';

@Component({
  selector: 'app-client-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule,
    MatButtonModule,
    MatCardModule,
    MatListModule,
    MatIconModule,
  ],
  templateUrl: './client-form.component.html',
  styleUrl: './client-form.component.scss',
})
export class ClientFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly clientService = inject(ClientService);
  private readonly debtService = inject(DebtService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly isEditMode = signal(false);
  readonly saving = signal(false);
  /** Stats en lecture seule, calculées côté serveur à chaque vente (CDC 2.4) */
  readonly loyalty = signal<{ totalSpent: number; totalMetersPurchased: number; points: number } | null>(
    null,
  );

  /** Module Dettes / Restes dus */
  readonly debts = signal<OutstandingDebtSale[]>([]);
  readonly paymentAmounts = signal<Record<string, number>>({});
  readonly recordingPaymentFor = signal<string | null>(null);
  readonly debtError = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    fullName: ['', Validators.required],
    email: [''],
    phone: [''],
    isProfessional: [false],
  });

  ngOnInit(): void {
    const clientId = this.route.snapshot.paramMap.get('id');
    if (!clientId) return;

    this.isEditMode.set(true);
    this.clientService.getById(clientId).subscribe((client) => {
      this.form.patchValue(client);
      this.loyalty.set(client.loyalty);
    });

    this.loadDebts(clientId);
  }

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);

    const dto = this.form.getRawValue();
    const clientId = this.route.snapshot.paramMap.get('id');

    const request$ = clientId
      ? this.clientService.update(clientId, dto)
      : this.clientService.create(dto);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.router.navigate(['/clients']);
      },
      error: () => this.saving.set(false),
    });
  }

  paymentAmountFor(saleId: string): number {
    return this.paymentAmounts()[saleId] ?? 0;
  }

  setPaymentAmount(saleId: string, amount: number): void {
    this.paymentAmounts.update((map) => ({ ...map, [saleId]: amount }));
  }

  recordPayment(saleId: string): void {
    const amount = this.paymentAmountFor(saleId);
    if (!amount || amount <= 0) return;

    this.recordingPaymentFor.set(saleId);
    this.debtError.set(null);

    this.debtService.recordPayment({ saleId, amount }).subscribe({
      next: () => {
        this.recordingPaymentFor.set(null);
        this.paymentAmounts.update((map) => ({ ...map, [saleId]: 0 }));
        const clientId = this.route.snapshot.paramMap.get('id');
        if (clientId) this.loadDebts(clientId);
      },
      error: (err) => {
        this.recordingPaymentFor.set(null);
        this.debtError.set(err?.error?.message ?? "Erreur lors de l'enregistrement du versement.");
      },
    });
  }

  private loadDebts(clientId: string): void {
    this.debtService.listByClient(clientId).subscribe((debts) => this.debts.set(debts));
  }
}
