import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { StockService } from '@core/services/stock.service';

@Component({
  selector: 'app-supplier-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatCardModule],
  templateUrl: './supplier-form.component.html',
  styleUrl: './supplier-form.component.scss',
})
export class SupplierFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly stockService = inject(StockService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly isEditMode = signal(false);
  readonly saving = signal(false);

  readonly form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    email: [''],
    phone: [''],
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;

    this.isEditMode.set(true);
    this.stockService.getSupplier(id).subscribe((supplier) => this.form.patchValue(supplier));
  }

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);

    const dto = this.form.getRawValue();
    const id = this.route.snapshot.paramMap.get('id');

    const request$ = id ? this.stockService.updateSupplier(id, dto) : this.stockService.createSupplier(dto);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.router.navigate(['/stock/suppliers']);
      },
      error: () => this.saving.set(false),
    });
  }
}
