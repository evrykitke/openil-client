import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { finalize } from 'rxjs';

import { AuditLogsClient, type AuditLogDto } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { ModalService } from '../../../shared/ui/modal/modal.service';
import {
  AuditHistoryDialog,
  type AuditHistoryDialogData,
} from '../../../shared/audit/audit-history-dialog';

const PAGE_SIZE = 20;

/** Quick time-range presets for the filter bar. */
type Preset = 'today' | '7d' | '30d' | 'all';

const ACTIONS = ['create', 'update', 'delete', 'restore', 'login', 'logout', 'export', 'import'];

interface AuditFilters {
  actor: string;
  resourceType: string;
  action: string;
  from: string; // yyyy-mm-dd
  to: string;
}

/**
 * Administration → Audit. A filterable, paginated table of the tenant's audit
 * trail (most-recent first). Filter by actor, entity, action, and time period;
 * each row can open the affected object's full timeline in a side sheet.
 */
@Component({
  selector: 'app-audit',
  imports: [DatePipe, Spinner],
  templateUrl: './audit.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Audit implements OnInit {
  private readonly api = inject(AuditLogsClient);
  private readonly modal = inject(ModalService);

  protected readonly actions = ACTIONS;

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly logs = signal<AuditLogDto[]>([]);

  protected readonly page = signal(1);
  protected readonly totalItems = signal(0);
  protected readonly totalPages = signal(1);

  // Filter facets + current selection.
  protected readonly actors = signal<string[]>([]);
  protected readonly resourceTypes = signal<string[]>([]);
  protected readonly preset = signal<Preset>('all');
  protected readonly filters = signal<AuditFilters>({
    actor: '',
    resourceType: '',
    action: '',
    from: '',
    to: '',
  });

  protected readonly rangeStart = computed(() =>
    this.totalItems() === 0 ? 0 : (this.page() - 1) * PAGE_SIZE + 1,
  );
  protected readonly rangeEnd = computed(() => Math.min(this.page() * PAGE_SIZE, this.totalItems()));

  ngOnInit(): void {
    this.api.facets().subscribe({
      next: (f) => {
        this.actors.set(f.actors ?? []);
        this.resourceTypes.set(f.resource_types ?? []);
      },
      error: () => {
        /* facets are best-effort; filters still work via free entry */
      },
    });
    this.load(1);
  }

  private dateBounds(): { from?: Date; to?: Date } {
    const f = this.filters();
    const from = f.from ? new Date(f.from + 'T00:00:00') : undefined;
    const to = f.to ? new Date(f.to + 'T23:59:59') : undefined;
    return { from, to };
  }

  protected load(page: number): void {
    this.loading.set(true);
    this.error.set(null);
    const f = this.filters();
    const { from, to } = this.dateBounds();
    this.api
      .list(
        page,
        PAGE_SIZE,
        f.actor || undefined,
        f.resourceType || undefined,
        undefined,
        f.action || undefined,
        from,
        to,
      )
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.logs.set(res.data ?? []);
          this.page.set(res.meta?.page ?? page);
          this.totalItems.set(res.meta?.total_items ?? 0);
          this.totalPages.set(res.meta?.total_pages ?? 1);
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load the audit trail.')),
      });
  }

  protected patch<K extends keyof AuditFilters>(key: K, value: AuditFilters[K]): void {
    this.filters.update((f) => ({ ...f, [key]: value }));
    if (key === 'from' || key === 'to') this.preset.set('all');
    this.load(1);
  }

  protected applyPreset(preset: Preset): void {
    this.preset.set(preset);
    const now = new Date();
    let from = '';
    if (preset === 'today') {
      from = now.toISOString().slice(0, 10);
    } else if (preset === '7d') {
      from = new Date(now.getTime() - 7 * 864e5).toISOString().slice(0, 10);
    } else if (preset === '30d') {
      from = new Date(now.getTime() - 30 * 864e5).toISOString().slice(0, 10);
    }
    this.filters.update((f) => ({ ...f, from, to: '' }));
    this.load(1);
  }

  protected clearFilters(): void {
    this.preset.set('all');
    this.filters.set({ actor: '', resourceType: '', action: '', from: '', to: '' });
    this.load(1);
  }

  protected hasFilters(): boolean {
    const f = this.filters();
    return !!(f.actor || f.resourceType || f.action || f.from || f.to);
  }

  protected openHistory(log: AuditLogDto): void {
    if (!log.resource_id) return;
    this.modal.openSheet<void, AuditHistoryDialogData>(AuditHistoryDialog, {
      size: 'lg',
      data: {
        resourceType: log.resource_type,
        resourceId: log.resource_id,
        title: log.summary,
      },
    });
  }

  protected prev(): void {
    if (this.page() > 1) this.load(this.page() - 1);
  }

  protected next(): void {
    if (this.page() < this.totalPages()) this.load(this.page() + 1);
  }

  /** Tailwind classes for the small action badge, keyed by the action verb. */
  protected actionClass(action: string): string {
    switch (action) {
      case 'create':
        return 'bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400';
      case 'delete':
        return 'bg-danger-50 text-danger-700 dark:bg-danger-500/10 dark:text-danger-400';
      case 'update':
        return 'bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300';
      case 'login':
      case 'logout':
        return 'bg-surface-muted text-muted';
      default:
        return 'bg-surface-muted text-muted';
    }
  }
}
