import { Injectable, signal } from '@angular/core';

import { type Toast, type ToastOptions, type ToastSeverity } from './toast.model';

/** Default auto-dismiss per severity (ms). Errors linger; 0 means sticky. */
const DEFAULT_DURATION: Record<ToastSeverity, number> = {
  success: 4000,
  info: 4000,
  warning: 6000,
  error: 7000,
};

/** Time (ms) the leave animation runs before a toast is removed. */
const LEAVE_MS = 200;

/**
 * App-wide transient notifications. Rendered by `ToastHost` (mounted once at the
 * app root). Use the severity shorthands or {@link show} for full control.
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly _toasts = signal<Toast[]>([]);
  readonly toasts = this._toasts.asReadonly();

  private seq = 0;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  success(message: string, opts?: Partial<ToastOptions>): number {
    return this.show({ ...opts, message, severity: 'success' });
  }
  error(message: string, opts?: Partial<ToastOptions>): number {
    return this.show({ ...opts, message, severity: 'error' });
  }
  warning(message: string, opts?: Partial<ToastOptions>): number {
    return this.show({ ...opts, message, severity: 'warning' });
  }
  info(message: string, opts?: Partial<ToastOptions>): number {
    return this.show({ ...opts, message, severity: 'info' });
  }

  show(opts: ToastOptions): number {
    const id = ++this.seq;
    const severity = opts.severity ?? 'info';
    const toast: Toast = {
      id,
      title: opts.title,
      message: opts.message,
      severity,
      duration: opts.duration ?? DEFAULT_DURATION[severity],
      dismissable: opts.dismissable ?? true,
      closing: signal(false),
    };
    this._toasts.update((list) => [...list, toast]);
    if (toast.duration > 0) {
      this.timers.set(
        id,
        setTimeout(() => this.dismiss(id), toast.duration),
      );
    }
    return id;
  }

  /** Begin the leave animation, then remove the toast. */
  dismiss(id: number): void {
    const toast = this._toasts().find((t) => t.id === id);
    if (!toast || toast.closing()) return;
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
    toast.closing.set(true);
    setTimeout(() => this._toasts.update((list) => list.filter((t) => t.id !== id)), LEAVE_MS);
  }
}
