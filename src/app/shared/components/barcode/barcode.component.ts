import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import JsBarcode from 'jsbarcode';

export type BarcodeFormat = 'EAN13' | 'EAN8' | 'CODE128';

/**
 * Rend un code-barres en SVG à partir d'une valeur (CDC 2.1 : "Prise en charge
 * des codes-barres standards (EAN) et génération de codes internes"). Standalone
 * et réutilisable (étiquettes catalogue, tickets de caisse, etc.).
 */
@Component({
  selector: 'app-barcode',
  standalone: true,
  template: `<svg #svgEl></svg>`,
})
export class BarcodeComponent implements AfterViewInit, OnChanges {
  @Input({ required: true }) value!: string;
  @Input() format: BarcodeFormat = 'CODE128';
  @Input() displayValue = true;
  @Input() height = 40;
  @Input() width = 1.5;
  @Input() fontSize = 12;

  @ViewChild('svgEl', { static: true }) svgEl!: ElementRef<SVGElement>;

  private rendered = false;

  ngAfterViewInit(): void {
    this.render();
    this.rendered = true;
  }

  ngOnChanges(changes: SimpleChanges): void {
    // Ignore le tout premier appel (déjà géré par ngAfterViewInit)
    if (this.rendered && (changes['value'] || changes['format'])) {
      this.render();
    }
  }

  private render(): void {
    if (!this.value) return;
    try {
      JsBarcode(this.svgEl.nativeElement, this.value, {
        format: this.format,
        displayValue: this.displayValue,
        height: this.height,
        width: this.width,
        fontSize: this.fontSize,
        margin: 4,
      });
    } catch {
      // Valeur incompatible avec le format demandé (ex: EAN13 mal formé)
      // -> on retente en CODE128, qui accepte à peu près n'importe quelle chaîne.
      JsBarcode(this.svgEl.nativeElement, this.value, {
        format: 'CODE128',
        displayValue: this.displayValue,
        height: this.height,
        width: this.width,
        fontSize: this.fontSize,
        margin: 4,
      });
    }
  }
}
