/**
 * Session-only types. Request/response DTOs come from the generated service
 * proxies (src/app/core/api/service-proxies.ts) — don't duplicate them here.
 */

/** Decoded JWT access-token claims (see crates/core/auth/src/claims.rs). */
export interface JwtClaims {
  sub: string;
  tenant: string;
  tenant_id: string;
  tenant_db: string;
  perms: string[];
  iat: number;
  exp: number;
}

/** What the UI needs about the signed-in user. */
export interface SessionUser {
  userId: string;
  tenant: string;
  email: string;
  initials: string;
  permissions: string[];
}
