import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import { type AccountDto, AccountsClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { type TableConfigDto } from '../../../core/tables/table-config';
import { TableConfigService } from '../../../core/tables/table-config.service';
import { DataTable } from '../../../shared/tables/data-table/data-table';
import { PageToolbar } from '../../../shared/ui/page-toolbar/page-toolbar';

/** Chart of Accounts list for the current tenant (GET /accounts). */
@Component({
  selector: 'app-accounts',
  imports: [DataTable, PageToolbar, DialogModule, ConfirmDialogModule],
  providers: [ConfirmationService],
  templateUrl: './accounts.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Accounts implements OnInit {
  private readonly api = inject(AccountsClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly tableConfigs = inject(TableConfigService);

  protected readonly config = signal<TableConfigDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<AccountDto[]>([]);

  protected readonly selected = signal<AccountDto | null>(null);
  protected readonly dialogVisible = signal(false);

  ngOnInit(): void {
    this.tableConfigs.get('accounts').subscribe({ next: (c) => this.config.set(c) });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list(1, 200)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (page) => this.rows.set(page.data ?? []),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load accounts.')),
      });
  }

  onAction(event: { id: string; row: AccountDto }): void {
    if (event.id === 'view') {
      this.selected.set(event.row);
      this.dialogVisible.set(true);
    } else if (event.id === 'delete') {
      this.confirmDelete(event.row);
    }
  }

  private confirmDelete(row: AccountDto): void {
    if (row.is_system_account) {
      this.error.set('System accounts cannot be deleted.');
      return;
    }
    this.confirm.confirm({
      header: 'Delete account',
      message: `Delete account ${row.code} ${row.name}? This cannot be undone.`,
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => {
        this.api.delete(row.id).subscribe({
          next: () => this.load(),
          error: (err) => this.error.set(apiErrorMessage(err, 'Could not delete the account.')),
        });
      },
    });
  }
}
