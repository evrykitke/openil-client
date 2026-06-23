import { HttpErrorResponse, HttpHandlerFn, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, catchError, filter, switchMap, take, throwError } from 'rxjs';

import { AuthService } from './auth.service';

/** Pre-auth endpoints: no Bearer, and a 401 must not trigger a refresh retry. */
const PUBLIC_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/confirm-email',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/refresh',
  '/onboarding',
];

// Single-flight refresh: while one refresh is in progress, queued 401s wait for it.
let refreshing = false;
const refreshed$ = new BehaviorSubject<string | null>(null);

/**
 * Attaches `Authorization: Bearer <token>` to API requests and, on a 401,
 * transparently refreshes the token once and retries. Public auth calls
 * (login/register/refresh/…) are passed through untouched.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  // The generated proxies always send `X-Tenant` (empty when omitted); the API
  // reads an empty header as a real tenant key. Drop it so email-based tenant
  // resolution works (e.g. logging in without a workspace).
  const cleaned =
    req.headers.get('X-Tenant') === ''
      ? req.clone({ headers: req.headers.delete('X-Tenant') })
      : req;

  if (PUBLIC_PATHS.some((p) => cleaned.url.endsWith(p))) {
    return next(cleaned);
  }

  const token = auth.accessToken;
  const authReq = token ? withBearer(cleaned, token) : cleaned;

  return next(authReq).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401 || !auth.refreshToken) {
        return throwError(() => err);
      }
      return handle401(cleaned, next, auth, router);
    }),
  );
};

function withBearer(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}

function handle401(
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
  auth: AuthService,
  router: Router,
) {
  if (refreshing) {
    // Wait for the in-flight refresh, then retry with the new token.
    return refreshed$.pipe(
      filter((t): t is string => t !== null),
      take(1),
      switchMap((t) => next(withBearer(req, t))),
    );
  }

  refreshing = true;
  refreshed$.next(null);

  return auth.refresh().pipe(
    switchMap((res) => {
      refreshing = false;
      // A refresh always returns a full session (never a 2FA challenge).
      const token = res.access_token ?? '';
      refreshed$.next(token);
      return next(withBearer(req, token));
    }),
    catchError((err) => {
      refreshing = false;
      auth.clearSession();
      router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
      return throwError(() => err);
    }),
  );
}
