import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import {
  type StockTransferHeaderDto,
  InventoryStockTransfersClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { type TableConfigDto } from '../../../core/tables/table-config';
import { TableConfigService } from '../../../core/tables/table-config.service';
import { DataTable } from '../../../shared/tables/data-table/data-table';
import { PageToolbar } from '../../../shared/ui/page-toolbar/page-toolbar';

/** Stock transfers list (GET /inventory/stock-transfers). */
@Component({
  selector: 'app-inventory-transfers',
  imports: [DataTable, PageToolbar, ConfirmDialogModule],
  providers: [ConfirmationService],
  templateUrl: './transfers.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Transfers implements OnInit {
  private readonly api = inject(InventoryStockTransfersClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly tableConfigs = inject(TableConfigService);
  private readonly router = inject(Router);

  protected readonly config = signal<TableConfigDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<StockTransferHeaderDto[]>([]);

  ngOnInit(): void {
    this.tableConfigs.get('stock-transfers').subscribe({ next: (c) => this.config.set(c) });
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
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load stock transfers.')),
      });
  }

  onAction(event: { id: string; row: StockTransferHeaderDto }): void {
    if (event.id === 'view') {
      this.router.navigate(['/inventory/stock-transfers', event.row.id]);
    } else if (event.id === 'delete') {
      this.confirmDelete(event.row);
    }
  }

  private confirmDelete(row: StockTransferHeaderDto): void {
    if (row.status !== 'Draft') {
      this.error.set('Only a draft transfer can be deleted. Cancel it instead.');
      return;
    }
    this.confirm.confirm({
      header: 'Delete transfer',
      message: `Delete draft “${row.transfer_number}”? This cannot be undone.`,
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => {
        this.api.delete(row.id).subscribe({
          next: () => this.load(),
          error: (err) => this.error.set(apiErrorMessage(err, 'Could not delete the transfer.')),
        });
      },
    });
  }
}
