import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import {
  type StockAdjustmentHeaderDto,
  InventoryStockAdjustmentsClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { type TableConfigDto } from '../../../core/tables/table-config';
import { TableConfigService } from '../../../core/tables/table-config.service';
import { DataTable } from '../../../shared/tables/data-table/data-table';
import { PageToolbar } from '../../../shared/ui/page-toolbar/page-toolbar';

/** Stock adjustments list (GET /inventory/stock-adjustments). */
@Component({
  selector: 'app-inventory-adjustments',
  imports: [DataTable, PageToolbar, ConfirmDialogModule],
  providers: [ConfirmationService],
  templateUrl: './adjustments.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Adjustments implements OnInit {
  private readonly api = inject(InventoryStockAdjustmentsClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly tableConfigs = inject(TableConfigService);
  private readonly router = inject(Router);

  protected readonly config = signal<TableConfigDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<StockAdjustmentHeaderDto[]>([]);

  ngOnInit(): void {
    this.tableConfigs.get('stock-adjustments').subscribe({ next: (c) => this.config.set(c) });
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
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load stock adjustments.')),
      });
  }

  onAction(event: { id: string; row: StockAdjustmentHeaderDto }): void {
    if (event.id === 'view') {
      this.router.navigate(['/inventory/stock-adjustments', event.row.id]);
    } else if (event.id === 'delete') {
      this.confirmDelete(event.row);
    }
  }

  private confirmDelete(row: StockAdjustmentHeaderDto): void {
    if (row.status !== 'Draft') {
      this.error.set('Only a draft adjustment can be deleted. Cancel it instead.');
      return;
    }
    this.confirm.confirm({
      header: 'Delete adjustment',
      message: `Delete draft “${row.adjustment_number}”? This cannot be undone.`,
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => {
        this.api.delete(row.id).subscribe({
          next: () => this.load(),
          error: (err) => this.error.set(apiErrorMessage(err, 'Could not delete the adjustment.')),
        });
      },
    });
  }
}
