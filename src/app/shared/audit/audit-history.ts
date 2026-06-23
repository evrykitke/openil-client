import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { finalize } from 'rxjs';

import { AuditLogsClient, type AuditLogDto } from '../../core/api/service-proxies';
import { apiErrorMessage } from '../../core/auth/api-error';
import { Spinner } from '../ui/spinner/spinner';
import { AuditTimeline } from './audit-timeline';

const PAGE_SIZE = 20;

/**
 * The full audit history of a single object, rendered as a timeline. Drop it on
 * any detail/edit page: `<app-audit-history resourceType="User" [resourceId]="id" />`.
 * Loads lazily on first render (and whenever the inputs change) and supports
 * "load more" pagination.
 */
@Component({
  selector: 'app-audit-history',
  imports: [Spinner, AuditTimeline],
  templateUrl: './audit-history.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditHistory {
  /** Logical resource type, matching the audit `resource_type` (e.g. "User"). */
  readonly resourceType = input.required<string>();
  /** Affected resource id. */
  readonly resourceId = input.required<string>();

  private readonly api = inject(AuditLogsClient);

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly logs = signal<AuditLogDto[]>([]);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);

  constructor() {
    // (Re)load whenever the target resource changes.
    effect(() => {
      const type = this.resourceType();
      const id = this.resourceId();
      if (type && id) this.reset(type, id);
    });
  }

  private reset(type: string, id: string): void {
    this.logs.set([]);
    this.page.set(1);
    this.load(type, id, 1);
  }

  private load(type: string, id: string, page: number): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .resourceHistory(type, id, page, PAGE_SIZE)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.logs.update((cur) => (page === 1 ? (res.data ?? []) : [...cur, ...(res.data ?? [])]));
          this.page.set(res.meta?.page ?? page);
          this.totalPages.set(res.meta?.total_pages ?? 1);
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load the history.')),
      });
  }

  protected loadMore(): void {
    if (this.page() < this.totalPages() && !this.loading()) {
      this.load(this.resourceType(), this.resourceId(), this.page() + 1);
    }
  }

  protected hasMore(): boolean {
    return this.page() < this.totalPages();
  }
}
