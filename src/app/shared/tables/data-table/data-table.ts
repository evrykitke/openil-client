import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { PopoverModule } from 'primeng/popover';

import { AuthService } from '../../../core/auth/auth.service';
import { TableIoService, type ImportSummary } from '../../../core/tables/table-io.service';
import { ModalService } from '../../ui/modal/modal.service';
import { ToastService } from '../../ui/toast/toast.service';
import { CsvImportModal, type CsvImportData } from './csv-import-modal';
import {
  badgeFor,
  CELL_RENDERERS,
  expandRoute,
  type TableActionDto,
  type TableColumnDto,
  type TableConfigDto,
} from '../../../core/tables/table-config';
import { Spinner } from '../../ui/spinner/spinner';

/**
 * Generic, config-driven table on top of PrimeNG. The config is the
 * backend-owned `TableConfigDto`; this component is a pure interpreter — columns,
 * routes (as `:id` templates), badges (value→severity maps), row actions, and the
 * "⋮" features menu all come from the descriptor.
 */
@Component({
  selector: 'app-data-table',
  imports: [TableModule, TagModule, PopoverModule, RouterLink, DatePipe, Spinner],
  templateUrl: './data-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTable<T = any> implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly io = inject(TableIoService);
  private readonly modal = inject(ModalService);
  private readonly toast = inject(ToastService);

  ngOnInit(): void {
    const raw = localStorage.getItem(this.storageKey());
    if (raw) {
      try {
        this.hidden.set(new Set(JSON.parse(raw) as string[]));
      } catch {
        /* ignore corrupt state */
      }
    }
  }

  private storageKey(): string {
    const cfg = this.config();
    return `open_il.table.${cfg.key ?? cfg.title ?? 'default'}.hiddenColumns`;
  }

  readonly config = input.required<TableConfigDto>();
  readonly data = input<T[]>([]);
  readonly loading = input(false);
  /**
   * Per-column display maps for `lookup` cells: `{ <columnField>: Map<id, label> }`.
   * Lets a relation column show a human-readable label (e.g. the category name)
   * while the row still carries the raw foreign-key id.
   */
  readonly lookups = input<Record<string, Map<unknown, string>>>({});

  /** Emitted by row actions flagged `emit: true` (e.g. delete). */
  readonly action = output<{ id: string; row: T }>();
  /** Emitted after a successful import so the host can reload. */
  readonly refresh = output<void>();
  /** Emitted whenever the row selection changes (for future bulk actions). */
  readonly selectionChange = output<T[]>();

  // --- column visibility ---------------------------------------------------
  private readonly hidden = signal<ReadonlySet<string>>(new Set());
  protected readonly visibleColumns = computed(() =>
    this.config().columns.filter((c) => !this.hidden().has(c.field)),
  );
  protected readonly colSpan = computed(
    () =>
      (this.config().enableCheckbox ? 1 : 0) +
      this.visibleColumns().length +
      (this.config().rowActions?.length ? 1 : 0),
  );

  /** Whether the leading per-row selection checkbox column is shown. */
  protected get enableCheckbox(): boolean {
    return !!this.config().enableCheckbox;
  }

  protected isColumnVisible(field: string): boolean {
    return !this.hidden().has(field);
  }
  protected toggleColumn(field: string): void {
    this.hidden.update((set) => {
      const next = new Set(set);
      next.has(field) ? next.delete(field) : next.add(field);
      return next;
    });
    localStorage.setItem(this.storageKey(), JSON.stringify([...this.hidden()]));
  }

  // --- row selection (leading checkbox; bulk actions come later) -----------
  private readonly selectedKeys = signal<ReadonlySet<unknown>>(new Set());

  /** Stable identity for a row — `config.dataKey`, else `id`, else the row. */
  private rowKey(row: T): unknown {
    const key = this.config().dataKey;
    const record = row as Record<string, unknown>;
    return key ? record[key] : (record['id'] ?? row);
  }

  protected isSelected(row: T): boolean {
    return this.selectedKeys().has(this.rowKey(row));
  }
  protected readonly allSelected = computed(() => {
    const rows = this.data();
    const sel = this.selectedKeys();
    return rows.length > 0 && rows.every((r) => sel.has(this.rowKey(r)));
  });
  protected readonly someSelected = computed(() => {
    const sel = this.selectedKeys();
    return this.data().some((r) => sel.has(this.rowKey(r))) && !this.allSelected();
  });

  protected toggleRow(row: T): void {
    const key = this.rowKey(row);
    this.selectedKeys.update((set) => {
      const next = new Set(set);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
    this.emitSelection();
  }
  protected toggleAll(checked: boolean): void {
    this.selectedKeys.set(checked ? new Set(this.data().map((r) => this.rowKey(r))) : new Set());
    this.emitSelection();
  }
  private emitSelection(): void {
    const sel = this.selectedKeys();
    this.selectionChange.emit(this.data().filter((r) => sel.has(this.rowKey(r))));
  }

  // --- bulk actions (subtle bar shown while rows are selected) --------------
  /** Count of currently selected rows. */
  protected readonly selectedCount = computed(() => this.selectedKeys().size);
  /** True while at least one row is selected. */
  protected readonly anySelected = computed(() => this.selectedKeys().size > 0);

  /** Permission-gated bulk actions from the config. */
  protected bulkActions(): TableActionDto[] {
    return (this.config().bulkActions ?? []).filter((a) => this.can(a.permission));
  }

  protected clearSelection(): void {
    this.selectedKeys.set(new Set());
    this.emitSelection();
  }

  /** POST the selected ids to the action's route, confirming destructive ones. */
  protected async runBulkAction(action: TableActionDto): Promise<void> {
    const url = action.actionUrl;
    if (!url || this.busy()) return;
    const ids = [...this.selectedKeys()];
    if (ids.length === 0) return;

    if (action.severity === 'danger') {
      const ok = await this.modal.confirm({
        title: action.label,
        message: `${action.label.toLowerCase()} — apply to ${ids.length} selected row(s)? This cannot be undone.`,
        confirmText: action.label,
        severity: 'danger',
      });
      if (!ok) return;
    }

    this.busy.set(true);
    this.io
      .bulkAction(url, ids)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (result) => {
          this.toast.success(`${action.label}: ${result.affected} row(s) updated.`);
          this.clearSelection();
          this.refresh.emit();
        },
        error: () => this.toast.error(`Could not complete: ${action.label}.`),
      });
  }

  // --- features menu visibility --------------------------------------------
  protected get features() {
    return this.config().features;
  }
  protected get canExport(): boolean {
    return !!this.features?.export && this.can(this.features.export.permission);
  }
  protected get canImport(): boolean {
    return !!this.features?.import && this.can(this.features.import.permission);
  }
  protected get hasMenu(): boolean {
    return !!this.features?.columnToggle || this.canExport || this.canImport;
  }

  // --- export / import -----------------------------------------------------
  protected readonly busy = signal(false);

  protected doExport(): void {
    const cfg = this.features?.export;
    if (!cfg || this.busy()) return;
    this.busy.set(true);
    this.io
      .download(cfg.url, cfg.filename ?? 'export.csv')
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe();
  }

  protected doDownloadTemplate(): void {
    const cfg = this.features?.import;
    if (!cfg || this.busy()) return;
    this.busy.set(true);
    this.io
      .download(cfg.templateUrl, cfg.templateFilename ?? 'template.csv')
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe();
  }

  protected openImport(): void {
    const cfg = this.features?.import;
    if (!cfg) return;
    const data: CsvImportData = {
      importUrl: cfg.url,
      templateUrl: cfg.templateUrl,
      templateFilename: cfg.templateFilename,
    };
    const ref = this.modal.open<ImportSummary, CsvImportData>(CsvImportModal, {
      title: 'Import CSV',
      size: 'md',
      data,
    });
    ref.closed.then((summary) => {
      if (summary && summary.created > 0) this.refresh.emit();
    });
  }

  // --- row helpers ---------------------------------------------------------
  protected can(permission?: string): boolean {
    return !permission || this.auth.hasPermission(permission);
  }
  protected resolve(action: TableActionDto, row: T): unknown[] | null {
    return expandRoute(action.routeTemplate, row as Record<string, unknown>);
  }
  protected visibleActions(): TableActionDto[] {
    return (this.config().rowActions ?? []).filter((a) => this.can(a.permission));
  }
  protected cellValue(row: T, col: TableColumnDto): any {
    return (row as Record<string, unknown>)?.[col.field];
  }
  /** Badge rule for a cell (value→label/severity), or null. */
  protected badge(row: T, col: TableColumnDto) {
    return badgeFor(col, this.cellValue(row, col));
  }
  /** Render a non-date/badge custom cell via the renderer registry. */
  protected renderCell(row: T, col: TableColumnDto): string {
    const value = this.cellValue(row, col);
    if (col.cellType === 'lookup') {
      return this.lookups()[col.field]?.get(value) ?? (value ?? '');
    }
    const renderer = col.cellType ? CELL_RENDERERS[col.cellType] : undefined;
    return renderer ? renderer(value, row) : (value ?? '');
  }

  /** Resolve a lookup label for a value (used by host detail views). */
  lookupLabel(field: string, value: unknown): string {
    return this.lookups()[field]?.get(value) ?? String(value ?? '');
  }
  protected onEmit(action: TableActionDto, row: T): void {
    this.action.emit({ id: action.id, row });
  }
}
