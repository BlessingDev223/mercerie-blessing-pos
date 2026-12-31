import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { ProductService } from '@core/services/product.service';
import { StockService } from '@core/services/stock.service';
import { SellingUnit } from '@core/models/product.model';
import { Supplier } from '@core/models/stock.model';

/**
 * Formulaire de création/édition produit.
 * Modélise directement la "matrice de variantes" du CDC (2.1) via un FormArray
 * imbriqué : chaque variante porte elle-même un FormArray d'attributs libres
 * (Couleur, Taille, Matière...) pour rester extensible sans migration de schéma.
 */
@Component({
  selector: 'app-product-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatCheckboxModule,
  ],
  templateUrl: './product-form.component.html',
  styleUrl: './product-form.component.scss',
})
export class ProductFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly productService = inject(ProductService);
  private readonly stockService = inject(StockService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly isEditMode = signal(false);
  readonly saving = signal(false);
  readonly suppliers = signal<Supplier[]>([]);

  readonly form: FormGroup = this.fb.group({
    name: ['', Validators.required],
    description: [''],
    category: ['', Validators.required],
    sellingUnit: ['PIECE' as SellingUnit, Validators.required],
    metricUnit: ['M'],
    metricIncrement: [0.1],
    variants: this.fb.array([]),
  });

  get variants(): FormArray {
    return this.form.get('variants') as FormArray;
  }

  get isMetric(): boolean {
    return this.form.get('sellingUnit')?.value === 'METRIC';
  }

  ngOnInit(): void {
    this.stockService.listSuppliers().subscribe((suppliers) => this.suppliers.set(suppliers));
    const productId = this.route.snapshot.paramMap.get('id');
    if (productId) {
      this.isEditMode.set(true);
      this.productService.getById(productId, true).subscribe((product) => {
        this.form.patchValue(product);
        product.variants.forEach((variant) => this.variants.push(this.buildVariantGroup(variant)));
      });
    } else {
      this.addVariant();
    }
  }

  addVariant(): void {
    this.variants.push(this.buildVariantGroup());
  }

  removeVariant(index: number): void {
    this.variants.removeAt(index);
  }

  getAttributes(variantIndex: number): FormArray {
    return this.variants.at(variantIndex).get('attributes') as FormArray;
  }

  addAttribute(variantIndex: number): void {
    this.getAttributes(variantIndex).push(
      this.fb.group({
        attributeName: ['', Validators.required],
        value: ['', Validators.required],
        manufacturerCode: [''],
      }),
    );
  }

  removeAttribute(variantIndex: number, attributeIndex: number): void {
    this.getAttributes(variantIndex).removeAt(attributeIndex);
  }

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);

    const dto = this.form.getRawValue();
    const productId = this.route.snapshot.paramMap.get('id');

    const request$ = productId
      ? this.productService.update(productId, dto)
      : this.productService.create(dto);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.router.navigate(['/catalog']);
      },
      error: () => this.saving.set(false),
    });
  }

  private buildVariantGroup(existing?: {
    id: string;
    internalReference: string;
    eanCode?: string;
    unitPrice: number;
    stockQuantity: number;
    supplierId?: string;
    costPrice?: number;
    active: boolean;
    stockThresholds: { minThreshold: number; criticalThreshold: number };
    attributes: { attributeName: string; value: string; manufacturerCode?: string }[];
  }): FormGroup {
    const group = this.fb.group({
      id: [existing?.id ?? ''],
      internalReference: [existing?.internalReference ?? '', Validators.required],
      eanCode: [existing?.eanCode ?? ''],
      unitPrice: [existing?.unitPrice ?? 0, [Validators.required, Validators.min(0)]],
      costPrice: [existing?.costPrice ?? 0, [Validators.min(0)]],
      stockQuantity: this.fb.control(
        { value: existing?.stockQuantity ?? 0, disabled: !!existing },
        [Validators.required, Validators.min(0)],
      ),
      supplierId: [existing?.supplierId ?? ''],
      active: [existing ? existing.active : true],
      stockThresholds: this.fb.group({
        minThreshold: [existing?.stockThresholds?.minThreshold ?? 5],
        criticalThreshold: [existing?.stockThresholds?.criticalThreshold ?? 2],
      }),
      attributes: this.fb.array(
        (existing?.attributes ?? []).map((attr) =>
          this.fb.group({
            attributeName: [attr.attributeName, Validators.required],
            value: [attr.value, Validators.required],
            manufacturerCode: [attr.manufacturerCode ?? ''],
          }),
        ),
      ),
    });
    return group;
  }
}
