import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { ApiService } from './api.service';
import { AuthResponse, ChangePasswordDto, LoginDto, User, UserRole } from '@core/models/user.model';

const ACCESS_TOKEN_KEY = 'mercerie_access_token';
const REFRESH_TOKEN_KEY = 'mercerie_refresh_token';
const USER_KEY = 'mercerie_user';

/**
 * Gère l'authentification JWT contre l'API NestJS (endpoint /auth/login).
 * L'état utilisateur est exposé via un signal pour piloter le RBAC (guards, *ngIf dans les templates).
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  private readonly currentUserSignal = signal<User | null>(this.readStoredUser());

  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUserSignal() !== null);
  readonly isAdmin = computed(() => this.currentUserSignal()?.role === 'ADMIN');

  login(credentials: LoginDto) {
    return this.api.post<AuthResponse>('auth/login', credentials).pipe(
      tap((response) => this.persistSession(response)),
    );
  }

  /**
   * Échange le refresh token contre un nouveau couple access/refresh token.
   * Utilisé par authInterceptor quand une requête échoue avec 401 (access
   * token expiré) — voir core/interceptors/auth.interceptor.ts.
   */
  refreshSession() {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      throw new Error('Aucun refresh token disponible.');
    }
    return this.api
      .post<AuthResponse>('auth/refresh', { refreshToken })
      .pipe(tap((response) => this.persistSession(response)));
  }

  changePassword(dto: ChangePasswordDto) {
    return this.api.post<{ message: string }>('auth/change-password', dto);
  }

  logout(): void {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.currentUserSignal.set(null);
    this.router.navigate(['/login']);
  }

  getAccessToken(): string | null {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  }

  getRefreshToken(): string | null {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  }

  hasRole(role: UserRole): boolean {
    return this.currentUserSignal()?.role === role;
  }

  private persistSession(response: AuthResponse): void {
    localStorage.setItem(ACCESS_TOKEN_KEY, response.accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, response.refreshToken);
    localStorage.setItem(USER_KEY, JSON.stringify(response.user));
    this.currentUserSignal.set(response.user);
  }

  private readStoredUser(): User | null {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  }
}
