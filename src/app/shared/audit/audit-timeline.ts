import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TimelineModule } from 'primeng/timeline';

import { type AuditLogDto } from '../../core/api/service-proxies';
import { computeAuditDiff, formatValue, type FieldDiff } from '../../core/audit/audit-diff';

interface TimelineEntry {
  log: AuditLogDto;
  diff: FieldDiff[];
  hasSnapshot: boolean;
}

/**
 * Fancy vertical timeline of audit entries (PrimeNG `p-timeline`). Each event
 * shows the action, actor, and time; expanding an event reveals the field-level
 * diff computed from its `state_before` / `state_after` snapshots, plus the raw
 * object state. Reused by the Audit page and the per-object History tab.
 */
@Component({
  selector: 'app-audit-timeline',
  imports: [DatePipe, RouterLink, TimelineModule],
  templateUrl: './audit-timeline.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      /* PrimeNG reserves an equal-width 'opposite' column even when unused,
         pushing content to the right. Collapse it so the timeline hugs the left. */
      :host ::ng-deep .customized-timeline .p-timeline-event-opposite {
        flex: 0;
        padding: 0;
      }
      :host ::ng-deep .customized-timeline .p-timeline-event-content {
        padding-left: 1rem;
      }
    `,
  ],
})
export class AuditTimeline {
  /** Audit entries, most-recent first. */
  readonly logs = input<AuditLogDto[]>([]);
  /** Hide the per-event "open resource" link (e.g. when already on it). */
  readonly hideLinks = input(false);

  protected readonly formatValue = formatValue;
  private readonly expanded = signal<Set<string>>(new Set());

  protected readonly entries = computed<TimelineEntry[]>(() =>
    this.logs().map((log) => ({
      log,
      diff: computeAuditDiff(log.state_before, log.state_after),
      hasSnapshot: log.state_before != null || log.state_after != null,
    })),
  );

  protected isExpanded(id: string): boolean {
    return this.expanded().has(id);
  }

  protected toggle(id: string): void {
    const next = new Set(this.expanded());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.expanded.set(next);
  }

  protected prettyJson(value: unknown): string {
    return value == null ? '—' : JSON.stringify(value, null, 2);
  }

  /** PrimeNG marker dot color by action verb. */
  protected markerClass(action: string): string {
    switch (action) {
      case 'create':
        return 'bg-success-500';
      case 'delete':
        return 'bg-danger-500';
      case 'update':
        return 'bg-primary-500';
      case 'restore':
        return 'bg-warning-500';
      default:
        return 'bg-surface-400';
    }
  }

  /** Tailwind classes for the small action badge. */
  protected actionClass(action: string): string {
    switch (action) {
      case 'create':
        return 'bg-success-50 text-success-700 dark:bg-success-500/10 dark:text-success-400';
      case 'delete':
        return 'bg-danger-50 text-danger-700 dark:bg-danger-500/10 dark:text-danger-400';
      case 'update':
        return 'bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300';
      case 'restore':
        return 'bg-warning-50 text-warning-700 dark:bg-warning-500/10 dark:text-warning-400';
      default:
        return 'bg-surface-muted text-muted';
    }
  }

  protected iconClass(action: string): string {
    switch (action) {
      case 'create':
        return 'pi pi-plus';
      case 'delete':
        return 'pi pi-trash';
      case 'update':
        return 'pi pi-pencil';
      case 'restore':
        return 'pi pi-replay';
      case 'login':
        return 'pi pi-sign-in';
      case 'logout':
        return 'pi pi-sign-out';
      default:
        return 'pi pi-circle';
    }
  }
}
