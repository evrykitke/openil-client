import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { finalize } from 'rxjs';

import { type DashboardDto, SystemClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Tone of a dependency/health pill. */
type Tone = 'ok' | 'muted' | 'danger';

/**
 * Host overview — operational snapshot of the platform: process health, API
 * version, external dependency status, and tenant counts. Backed by
 * `GET /admin/dashboard`; gated on `Pages.Host.Tenants.View` via the route.
 */
@Component({
  selector: 'app-host-overview',
  imports: [Spinner],
  templateUrl: './host-overview.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HostOverview implements OnInit {
  private readonly api = inject(SystemClient);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly stats = signal<DashboardDto | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .dashboard()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (s) => this.stats.set(s),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load dashboard.')),
      });
  }

  /** Map a dependency status string to a display label + pill tone. */
  protected dependency(status: string | undefined): { label: string; tone: Tone } {
    switch (status) {
      case 'ok':
        return { label: 'Healthy', tone: 'ok' };
      case 'disabled':
        return { label: 'Disabled', tone: 'muted' };
      default:
        return { label: 'Unreachable', tone: 'danger' };
    }
  }
}
