import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/**
 * Layout dédié au module Caisse : volontairement minimal, plein écran,
 * sans le menu de navigation admin (isolation exigée par CDC 4.1).
 */
@Component({
  selector: 'app-pos-layout',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <div class="pos-layout">
      <router-outlet />
    </div>
  `,
  styles: [
    `
      .pos-layout {
        height: 100vh;
        width: 100vw;
      }
    `,
  ],
})
export class PosLayoutComponent {}
