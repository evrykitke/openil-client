import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { forkJoin, finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import {
  type LocationDto,
  type WarehouseDto,
  InventoryLocationsClient,
  InventoryWarehousesClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { type TableConfigDto } from '../../../core/tables/table-config';
import { TableConfigService } from '../../../core/tables/table-config.service';
import { DataTable } from '../../../shared/tables/data-table/data-table';
import { PageToolbar } from '../../../shared/ui/page-toolbar/page-toolbar';

/** Storage locations list (GET /inventory/locations), filterable by warehouse. */
@Component({
  selector: 'app-inventory-locations',
  imports: [DataTable, PageToolbar, FormsModule, SelectModule, ConfirmDialogModule],
  providers: [ConfirmationService],
  templateUrl: './locations.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Locations implements OnInit {
  private readonly api = inject(InventoryLocationsClient);
  private readonly warehousesApi = inject(InventoryWarehousesClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly tableConfigs = inject(TableConfigService);
  private readonly router = inject(Router);

  protected readonly config = signal<TableConfigDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<LocationDto[]>([]);
  protected readonly warehouses = signal<WarehouseDto[]>([]);
  protected readonly warehouseId = signal<string>('');

  /** Map warehouse id → label so the table can render a human-readable column. */
  protected readonly lookups = computed(() => ({
    warehouse_id: new Map(this.warehouses().map((w) => [w.id, `${w.code} · ${w.name}`])),
  }));

  protected readonly warehouseOptions = computed(() => [
    { label: 'All warehouses', value: '' },
    ...this.warehouses().map((w) => ({ label: `${w.code} · ${w.name}`, value: w.id })),
  ]);

  ngOnInit(): void {
    this.tableConfigs.get('locations').subscribe({ next: (c) => this.config.set(c) });
    forkJoin({ warehouses: this.warehousesApi.list(1, 500) }).subscribe({
      next: ({ warehouses }) => this.warehouses.set(warehouses.data ?? []),
    });
    this.load();
  }

  onWarehouseChange(value: string): void {
    this.warehouseId.set(value);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list(1, 500, this.warehouseId() || undefined)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (page) => this.rows.set(page.data ?? []),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load locations.')),
      });
  }

  onAction(event: { id: string; row: LocationDto }): void {
    if (event.id === 'view') {
      this.router.navigate(['/inventory/locations', event.row.id, 'edit']);
    } else if (event.id === 'delete') {
      this.confirmDelete(event.row);
    }
  }

  private confirmDelete(row: LocationDto): void {
    this.confirm.confirm({
      header: 'Delete location',
      message: `Delete the location “${row.name}”? Stock referencing it will be affected.`,
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => {
        this.api.delete(row.id).subscribe({
          next: () => this.load(),
          error: (err) => this.error.set(apiErrorMessage(err, 'Could not delete the location.')),
        });
      },
    });
  }
}
