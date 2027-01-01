import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { ChangePasswordDialogComponent } from '@shared/components/change-password-dialog/change-password-dialog.component';
import { AuthService } from '@core/services/auth.service';

/**
 * Layout de l'interface d'administration/back-office.
 * Les entrées "Statistiques" et "Administration" ne sont affichées que pour
 * le rôle ADMIN. "Ventes & remboursements" est accessible aux caissiers et
 * aux administrateurs (défense en profondeur : le routage est déjà protégé
 * par roleGuard).
 */
@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
  ],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
})
export class MainLayoutComponent {
  readonly authService = inject(AuthService);
  private readonly dialog = inject(MatDialog);

  openChangePassword(): void {
    this.dialog.open(ChangePasswordDialogComponent, { width: '420px' });
  }

  logout(): void {
    this.authService.logout();
  }
}
