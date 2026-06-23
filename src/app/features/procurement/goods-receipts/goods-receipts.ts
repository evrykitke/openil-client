import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import {
  type GoodsReceiptHeaderDto,
  ProcurementGoodsReceiptsClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { type TableConfigDto } from '../../../core/tables/table-config';
import { TableConfigService } from '../../../core/tables/table-config.service';
import { DataTable } from '../../../shared/tables/data-table/data-table';
import { PageToolbar } from '../../../shared/ui/page-toolbar/page-toolbar';

/** Goods receipts list (GET /procurement/goods-receipts). */
@Component({
  selector: 'app-procurement-goods-receipts',
  imports: [DataTable, PageToolbar, ConfirmDialogModule],
  providers: [ConfirmationService],
  templateUrl: './goods-receipts.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GoodsReceipts implements OnInit {
  private readonly api = inject(ProcurementGoodsReceiptsClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly tableConfigs = inject(TableConfigService);
  private readonly router = inject(Router);

  protected readonly config = signal<TableConfigDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<GoodsReceiptHeaderDto[]>([]);

  ngOnInit(): void {
    this.tableConfigs.get('goods-receipts').subscribe({ next: (c) => this.config.set(c) });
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
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load goods receipts.')),
      });
  }

  onAction(event: { id: string; row: GoodsReceiptHeaderDto }): void {
    if (event.id === 'view') {
      this.router.navigate(['/procurement/goods-receipts', event.row.id]);
    } else if (event.id === 'delete') {
      this.confirmDelete(event.row);
    }
  }

  private confirmDelete(row: GoodsReceiptHeaderDto): void {
    if (row.status !== 'Draft') {
      this.error.set('Only a draft goods receipt can be deleted. Cancel it instead.');
      return;
    }
    this.confirm.confirm({
      header: 'Delete goods receipt',
      message: `Delete draft “${row.grn_number}”? This cannot be undone.`,
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => {
        this.api.delete(row.id).subscribe({
          next: () => this.load(),
          error: (err) => this.error.set(apiErrorMessage(err, 'Could not delete the goods receipt.')),
        });
      },
    });
  }
}
