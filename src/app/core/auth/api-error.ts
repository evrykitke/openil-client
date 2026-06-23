import { HttpErrorResponse } from '@angular/common/http';
import { ApiException } from '../api/service-proxies';

/**
 * Extract a human-readable message from an API error. The Rust API returns
 * `{ "error": "..." }` (or `{ "message": "..." }`) on failures; fall back to a
 * status-based message otherwise.
 */
export function apiErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {

  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Cannot reach the server. Is the API running?';
    const body = err.error;
    const parsed = typeof body === 'string' ? safeJson(body) : body;
    const msg = parsed?.error ?? parsed?.message ?? parsed?.detail;
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (err.status === 503) return 'Service unavailable at the moment.';
  }

  if (err instanceof ApiException){
    const body = err.response
    console.log(body);
     const parsed = typeof body === 'string' ? safeJson(body) : body;
      const msg = parsed?.error ?? parsed?.message ?? parsed?.detail;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }

  return fallback;
}

function safeJson(s: string): any {
  try {
    return JSON.parse(s);
  } catch {
    return undefined;
  }
}
