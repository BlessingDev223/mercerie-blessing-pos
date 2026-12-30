import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '@core/services/auth.service';
import { UserRole } from '@core/models/user.model';

/**
 * Factory de guard : permet de protéger une route pour un ou plusieurs rôles.
 * Ex: cahier des charges -> écrans Statistiques et Configuration des prix
 * interdits au profil Vendeur/Caissier.
 *
 * Usage dans les routes :
 *   { path: 'stats', canActivate: [roleGuard(['ADMIN'])], loadChildren: ... }
 */
export function roleGuard(allowedRoles: UserRole[]): CanActivateFn {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    const currentUser = authService.currentUser();

    if (currentUser && allowedRoles.includes(currentUser.role)) {
      return true;
    }

    router.navigate(['/pos']);
    return false;
  };
}
