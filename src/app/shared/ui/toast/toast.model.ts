import { WritableSignal } from '@angular/core';

export type ToastSeverity = 'success' | 'error' | 'warning' | 'info';

/** Options accepted by `ToastService.show()` and the shorthand helpers. */
export interface ToastOptions {
  title?: string;
  message: string;
  severity?: ToastSeverity;
  /** Auto-dismiss delay in ms; `0` keeps it until manually closed. */
  duration?: number;
  dismissable?: boolean;
}

/** A live toast in the stack. */
export interface Toast {
  readonly id: number;
  readonly title?: string;
  readonly message: string;
  readonly severity: ToastSeverity;
  readonly duration: number;
  readonly dismissable: boolean;
  /** Toggled true while the leave animation plays, before removal. */
  readonly closing: WritableSignal<boolean>;
}
