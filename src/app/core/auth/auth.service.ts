import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';

import {
  AuthClient,
  ForgotPasswordRequest,
  LoginRequest,
  LoginResponse,
  OnboardingClient,
  OnboardRequest,
  OnboardResponse,
  ResetPasswordRequest,
} from '../api/service-proxies';
import { JwtClaims, SessionUser } from './auth.models';

const ACCESS_KEY = 'open_il.access_token';
const REFRESH_KEY = 'open_il.refresh_token';
const EMAIL_KEY = 'open_il.email';

/**
 * Owns the authenticated session: tokens (localStorage), decoded JWT claims, and
 * the derived current user. HTTP is delegated to the NSwag-generated service
 * proxies (AuthClient / OnboardingClient) — regenerate them with `npm run
 * api:proxies` whenever the API contract changes.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly authApi = inject(AuthClient);
  private readonly onboardingApi = inject(OnboardingClient);

  /** Decoded claims of the current access token, or null when signed out. */
  private readonly claims = signal<JwtClaims | null>(this.decode(this.accessToken));

  readonly isAuthenticated = computed(() => {
    const c = this.claims();
    return c != null && c.exp * 1000 > Date.now();
  });

  readonly currentUser = computed<SessionUser | null>(() => {
    const c = this.claims();
    if (!c) return null;
    const email = localStorage.getItem(EMAIL_KEY) ?? '';
    return {
      userId: c.sub,
      tenant: c.tenant,
      email,
      initials: this.initials(email, c.tenant),
      permissions: c.perms ?? [],
    };
  });

  /** Whether the signed-in user holds a given backend permission. */
  hasPermission(permission: string): boolean {
    return this.currentUser()?.permissions.includes(permission) ?? false;
  }

  get accessToken(): string | null {
    return localStorage.getItem(ACCESS_KEY);
  }
  get refreshToken(): string | null {
    return localStorage.getItem(REFRESH_KEY);
  }

  // --- API calls (delegated to generated proxies) --------------------------

  login(req: LoginRequest, tenant?: string): Observable<LoginResponse> {
    return this.authApi.login(req, tenant).pipe(
      tap((res) => {
        // A two-factor challenge carries no tokens — don't open a session yet.
        if (!res.requires_two_factor) this.storeSession(res, req.email);
      }),
    );
  }

  /** Second step of a two-factor login: exchange the challenge token + code. */
  verifyTwoFactor(twoFactorToken: string, code: string, email: string): Observable<LoginResponse> {
    return this.authApi
      .loginTwoFactor({ two_factor_token: twoFactorToken, code })
      .pipe(tap((res) => this.storeSession(res, email)));
  }

  /** Public company sign-up; returns a ready session (auto-login). */
  onboard(req: OnboardRequest): Observable<OnboardResponse> {
    return this.onboardingApi
      .onboard(req)
      .pipe(tap((res) => this.storeSession(res, req.admin_email)));
  }

  forgotPassword(tenant: string, body: ForgotPasswordRequest): Observable<void> {
    return this.authApi.forgotPassword(tenant, body);
  }

  resetPassword(tenant: string, body: ResetPasswordRequest): Observable<void> {
    return this.authApi.resetPassword(tenant, body);
  }

  /** Exchange the refresh token for a new pair (used by the interceptor on 401). */
  refresh(): Observable<LoginResponse> {
    return this.authApi
      .refresh({ refresh_token: this.refreshToken ?? '' })
      .pipe(tap((res) => this.storeSession(res, localStorage.getItem(EMAIL_KEY) ?? '')));
  }

  logout(): Observable<void> | void {
    const token = this.refreshToken;
    this.clearSession();
    if (token) {
      return this.authApi.logout({ refresh_token: token });
    }
  }

  // --- session helpers -----------------------------------------------------

  private storeSession(res: LoginResponse | OnboardResponse, email: string): void {
    if (!res.access_token || !res.refresh_token) return;
    localStorage.setItem(ACCESS_KEY, res.access_token);
    localStorage.setItem(REFRESH_KEY, res.refresh_token);
    localStorage.setItem(EMAIL_KEY, email);
    this.claims.set(this.decode(res.access_token));
  }

  clearSession(): void {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(EMAIL_KEY);
    this.claims.set(null);
  }

  private decode(token: string | null): JwtClaims | null {
    if (!token) return null;
    try {
      const payload = token.split('.')[1];
      const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
      return JSON.parse(json) as JwtClaims;
    } catch {
      return null;
    }
  }

  private initials(email: string, tenant: string): string {
    const handle = email.split('@')[0] || tenant;
    const parts = handle.split(/[.\-_]/).filter(Boolean);
    const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : handle.slice(0, 2);
    return letters.toUpperCase();
  }
}
