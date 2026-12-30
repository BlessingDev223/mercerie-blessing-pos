import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { ProductService } from '@core/services/product.service';
import { Product, ProductVariant } from '@core/models/product.model';
import { BarcodeComponent, BarcodeFormat } from '@shared/components/barcode/barcode.component';

interface LabelFormat {
  key: string;
  label: string;
  widthMm: number;
  heightMm: number;
}

/** Formats courants adaptés aux très petits articles de mercerie (CDC 1.1 : "très petits formats") */
const LABEL_FORMATS: LabelFormat[] = [
  { key: 'xs', label: 'Très petit (25 x 15 mm)', widthMm: 25, heightMm: 15 },
  { key: 'sm', label: 'Petit (40 x 25 mm)', widthMm: 40, heightMm: 25 },
  { key: 'md', label: 'Moyen (50 x 30 mm)', widthMm: 50, heightMm: 30 },
];

/** Une déclinaison + le nombre d'étiquettes à imprimer pour elle */
interface VariantLabelConfig {
  variant: ProductVariant;
  quantity: number;
}

@Component({
  selector: 'app-label-print',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatSelectModule,
    MatInputModule,
    BarcodeComponent,
  ],
  templateUrl: './label-print.component.html',
  styleUrl: './label-print.component.scss',
})
export class LabelPrintComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly productService = inject(ProductService);

  readonly labelFormats = LABEL_FORMATS;
  readonly selectedFormatKey = signal<string>('sm');
  readonly product = signal<Product | null>(null);
  readonly configs = signal<VariantLabelConfig[]>([]);
  readonly loading = signal(true);

  readonly selectedFormat = computed(
    () => this.labelFormats.find((f) => f.key === this.selectedFormatKey()) ?? this.labelFormats[1],
  );

  /** Liste à plat : une entrée par étiquette physique à imprimer (variante répétée selon sa quantité) */
  readonly flattenedLabels = computed(() => {
    const product = this.product();
    if (!product) return [];
    return this.configs().flatMap((config) =>
      Array.from({ length: Math.max(0, config.quantity) }, () => ({
        product,
        variant: config.variant,
      })),
    );
  });

  ngOnInit(): void {
    const productId = this.route.snapshot.paramMap.get('id');
    if (!productId) return;

    this.productService.getById(productId).subscribe({
      next: (product) => {
        this.product.set(product);
        this.configs.set(product.variants.map((variant) => ({ variant, quantity: 1 })));
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  updateQuantity(variantId: string, quantity: number): void {
    this.configs.update((list) =>
      list.map((c) => (c.variant.id === variantId ? { ...c, quantity: Math.max(0, quantity) } : c)),
    );
  }

  /**
   * Détermine le meilleur format de code-barres pour une variante :
   * EAN13/EAN8 si un code EAN valide est renseigné, sinon CODE128 sur la
   * référence interne (CDC 2.1 : "génération de codes internes pour les
   * articles n'ayant pas de code EAN fabricant").
   */
  barcodeFor(variant: ProductVariant): { value: string; format: BarcodeFormat } {
    const ean = variant.eanCode?.trim();
    if (ean && /^\d{13}$/.test(ean)) return { value: ean, format: 'EAN13' };
    if (ean && /^\d{8}$/.test(ean)) return { value: ean, format: 'EAN8' };
    return { value: variant.internalReference, format: 'CODE128' };
  }

  print(): void {
    window.print();
  }
}
