import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { finalize } from 'rxjs';

import { type TenantDto, TenantsClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/**
 * Tenants — the managed-tenant list (host control plane). Backed by
 * `GET /tenants`; gated on `Pages.Host.Tenants.View` via the route. The reserved
 * host tenant is excluded by the backend.
 */
@Component({
  selector: 'app-host-tenants',
  imports: [DatePipe, Spinner],
  templateUrl: './host-tenants.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HostTenants implements OnInit {
  private readonly api = inject(TenantsClient);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly tenants = signal<TenantDto[]>([]);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (rows) => this.tenants.set(rows ?? []),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load tenants.')),
      });
  }
}
