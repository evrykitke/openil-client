import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { finalize } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import {
  type JournalEntryDetailDto,
  type JournalEntryDto,
  JournalEntriesClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { type TableConfigDto } from '../../../core/tables/table-config';
import { TableConfigService } from '../../../core/tables/table-config.service';
import { DataTable } from '../../../shared/tables/data-table/data-table';
import { PageToolbar } from '../../../shared/ui/page-toolbar/page-toolbar';

/** Journal entries list (GET /journal-entries). Entries are immutable: view + reverse. */
@Component({
  selector: 'app-journal-entries',
  imports: [DataTable, PageToolbar, DialogModule, ConfirmDialogModule, DatePipe],
  providers: [ConfirmationService],
  templateUrl: './journal-entries.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JournalEntries implements OnInit {
  private readonly api = inject(JournalEntriesClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly tableConfigs = inject(TableConfigService);

  protected readonly config = signal<TableConfigDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<JournalEntryDto[]>([]);

  protected readonly detail = signal<JournalEntryDetailDto | null>(null);
  protected readonly dialogVisible = signal(false);

  ngOnInit(): void {
    this.tableConfigs.get('journal_entries').subscribe({ next: (c) => this.config.set(c) });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list(1, 100)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (page) => this.rows.set(page.data ?? []),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load journal entries.')),
      });
  }

  onAction(event: { id: string; row: JournalEntryDto }): void {
    if (event.id === 'view') {
      this.openDetail(event.row.id);
    } else if (event.id === 'reverse') {
      this.confirmReverse(event.row);
    }
  }

  private openDetail(id: string): void {
    this.api.get(id).subscribe({
      next: (d) => {
        this.detail.set(d);
        this.dialogVisible.set(true);
      },
      error: (err) => this.error.set(apiErrorMessage(err, 'Could not load the entry.')),
    });
  }

  private confirmReverse(row: JournalEntryDto): void {
    if (row.status !== 'posted') {
      this.error.set('Only a posted entry can be reversed.');
      return;
    }
    this.confirm.confirm({
      header: 'Reverse entry',
      message: `Post a reversing entry for ${row.entry_number}? The original stays on record.`,
      acceptLabel: 'Reverse',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => {
        this.api.reverse(row.id, {}).subscribe({
          next: () => this.load(),
          error: (err) => this.error.set(apiErrorMessage(err, 'Could not reverse the entry.')),
        });
      },
    });
  }
}
