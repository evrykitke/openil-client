import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import {
  type WarehouseDto,
  InventoryWarehousesClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { type TableConfigDto } from '../../../core/tables/table-config';
import { TableConfigService } from '../../../core/tables/table-config.service';
import { DataTable } from '../../../shared/tables/data-table/data-table';
import { PageToolbar } from '../../../shared/ui/page-toolbar/page-toolbar';

/** Warehouses list (GET /inventory/warehouses). */
@Component({
  selector: 'app-inventory-warehouses',
  imports: [DataTable, PageToolbar, ConfirmDialogModule],
  providers: [ConfirmationService],
  templateUrl: './warehouses.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Warehouses implements OnInit {
  private readonly api = inject(InventoryWarehousesClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly tableConfigs = inject(TableConfigService);
  private readonly router = inject(Router);

  protected readonly config = signal<TableConfigDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<WarehouseDto[]>([]);

  ngOnInit(): void {
    this.tableConfigs.get('warehouses').subscribe({ next: (c) => this.config.set(c) });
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
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load warehouses.')),
      });
  }

  onAction(event: { id: string; row: WarehouseDto }): void {
    if (event.id === 'view') {
      this.router.navigate(['/inventory/warehouses', event.row.id, 'edit']);
    } else if (event.id === 'delete') {
      this.confirmDelete(event.row);
    }
  }

  private confirmDelete(row: WarehouseDto): void {
    this.confirm.confirm({
      header: 'Delete warehouse',
      message: `Delete the warehouse “${row.name}”? Stock and locations referencing it will be affected.`,
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => {
        this.api.delete(row.id).subscribe({
          next: () => this.load(),
          error: (err) => this.error.set(apiErrorMessage(err, 'Could not delete the warehouse.')),
        });
      },
    });
  }
}
