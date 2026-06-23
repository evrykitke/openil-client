import { Injectable, signal } from '@angular/core';

/**
 * Shared UI chrome state (sidebar collapse + mobile drawer).
 * Singleton service ≈ a registered DI service in .NET; injected wherever needed.
 */
@Injectable({ providedIn: 'root' })
export class LayoutService {
  /** Desktop: rail (icon-only) vs expanded sidebar. */
  readonly collapsed = signal(false);
  /** Mobile: off-canvas drawer open/closed. */
  readonly mobileOpen = signal(false);

  toggleCollapsed(): void {
    this.collapsed.update((v) => !v);
  }

  toggleMobile(): void {
    this.mobileOpen.update((v) => !v);
  }

  closeMobile(): void {
    this.mobileOpen.set(false);
  }
}
