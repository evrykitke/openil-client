import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import { type CurrencyDto, CurrenciesClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { type TableConfigDto } from '../../../core/tables/table-config';
import { TableConfigService } from '../../../core/tables/table-config.service';
import { DataTable } from '../../../shared/tables/data-table/data-table';
import { PageToolbar } from '../../../shared/ui/page-toolbar/page-toolbar';

/** Currency registry for the current tenant (GET /currencies). */
@Component({
  selector: 'app-currencies',
  imports: [DataTable, PageToolbar, ConfirmDialogModule],
  providers: [ConfirmationService],
  templateUrl: './currencies.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Currencies implements OnInit {
  private readonly api = inject(CurrenciesClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly tableConfigs = inject(TableConfigService);

  protected readonly config = signal<TableConfigDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<CurrencyDto[]>([]);

  ngOnInit(): void {
    this.tableConfigs.get('currencies').subscribe({ next: (c) => this.config.set(c) });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (rows) => this.rows.set(rows),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load currencies.')),
      });
  }

  onAction(event: { id: string; row: CurrencyDto }): void {
    if (event.id === 'delete') {
      this.confirmDelete(event.row);
    }
  }

  private confirmDelete(row: CurrencyDto): void {
    this.confirm.confirm({
      header: 'Delete currency',
      message: `Remove ${row.code} (${row.name}) from the registry?`,
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => {
        this.api.delete(row.id).subscribe({
          next: () => this.load(),
          error: (err) => this.error.set(apiErrorMessage(err, 'Could not delete the currency.')),
        });
      },
    });
  }
}
