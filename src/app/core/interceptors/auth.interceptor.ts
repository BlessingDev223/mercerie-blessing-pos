import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { BehaviorSubject, catchError, filter, switchMap, take, throwError } from 'rxjs';
import { AuthService } from '@core/services/auth.service';

// Partagé entre toutes les requêtes de cette instance de l'app (hors DI, volontairement
// module-scope) : évite de déclencher plusieurs rafraîchissements en parallèle si
// plusieurs requêtes échouent en 401 au même moment (ex: plusieurs appels API simultanés
// au retour d'une mise en veille avec un access token expiré entre-temps).
let isRefreshing = false;
const refreshedToken$ = new BehaviorSubject<string | null>(null);

/**
 * Ajoute le Bearer token JWT à chaque requête vers l'API NestJS.
 * En cas de 401 (access token expiré) sur une requête AUTRE que login/refresh,
 * tente un rafraîchissement automatique via le refresh token puis rejoue la
 * requête d'origine avec le nouveau token. Si le refresh échoue aussi (refresh
 * token expiré/invalide), déconnexion propre.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.getAccessToken();

  const authorizedReq = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authorizedReq).pipe(
    catchError((error: HttpErrorResponse) => {
      const isAuthEndpoint = req.url.includes('/auth/login') || req.url.includes('/auth/refresh');

      if (error.status !== 401 || isAuthEndpoint) {
        return throwError(() => error);
      }

      if (!isRefreshing) {
        isRefreshing = true;
        refreshedToken$.next(null);

        return authService.refreshSession().pipe(
          switchMap((response) => {
            isRefreshing = false;
            refreshedToken$.next(response.accessToken);
            return next(req.clone({ setHeaders: { Authorization: `Bearer ${response.accessToken}` } }));
          }),
          catchError((refreshError) => {
            isRefreshing = false;
            authService.logout();
            return throwError(() => refreshError);
          }),
        );
      }

      // Un rafraîchissement est déjà en cours : on attend son résultat plutôt
      // que d'en déclencher un second, puis on rejoue la requête avec le
      // nouveau token une fois disponible.
      return refreshedToken$.pipe(
        filter((newToken): newToken is string => newToken !== null),
        take(1),
        switchMap((newToken) => next(req.clone({ setHeaders: { Authorization: `Bearer ${newToken}` } }))),
      );
    }),
  );
};
