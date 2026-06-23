import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { type Observable, forkJoin, finalize } from 'rxjs';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import {
  type ItemDto,
  type StockTransferDto,
  type UnitOfMeasureDto,
  type WarehouseDto,
  InventoryItemsClient,
  InventoryStockTransfersClient,
  InventoryUnitsClient,
  InventoryWarehousesClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { AppPermissions } from '../../../core/auth/permissions';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/**
 * Stock-transfer detail + workflow. A draft can be shipped (depleting source
 * stock) or cancelled; a shipped/in-transit transfer can be received at the
 * destination, completing the move.
 */
@Component({
  selector: 'app-transfer-detail',
  imports: [DatePipe, DecimalPipe, RouterLink, ConfirmDialogModule, Spinner],
  providers: [ConfirmationService],
  templateUrl: './transfer-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TransferDetail implements OnInit {
  private readonly api = inject(InventoryStockTransfersClient);
  private readonly itemsApi = inject(InventoryItemsClient);
  private readonly unitsApi = inject(InventoryUnitsClient);
  private readonly warehousesApi = inject(InventoryWarehousesClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly acting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly tr = signal<StockTransferDto | null>(null);
  protected readonly items = signal<ItemDto[]>([]);
  protected readonly units = signal<UnitOfMeasureDto[]>([]);
  protected readonly warehouses = signal<WarehouseDto[]>([]);

  private readonly itemMap = computed(
    () => new Map(this.items().map((i) => [i.id, `${i.item_code} · ${i.name}`])),
  );
  private readonly unitMap = computed(() => new Map(this.units().map((u) => [u.id, u.code])));
  private readonly whMap = computed(
    () => new Map(this.warehouses().map((w) => [w.id, `${w.code} · ${w.name}`])),
  );

  private readonly canManage = () => this.auth.hasPermission(AppPermissions.Inventory.Stock.Manage);
  protected readonly showShip = computed(() => this.tr()?.status === 'Draft' && this.canManage());
  protected readonly showReceive = computed(() => {
    const s = this.tr()?.status;
    return (s === 'Shipped' || s === 'InTransit') && this.canManage();
  });
  protected readonly showCancel = computed(() => {
    const s = this.tr()?.status;
    return !!s && !['Received', 'Cancelled'].includes(s) && this.canManage();
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({
      tr: this.api.get(this.id()),
      items: this.itemsApi.list(1, 500),
      units: this.unitsApi.list(1, 500),
      warehouses: this.warehousesApi.list(1, 200),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ tr, items, units, warehouses }) => {
          this.tr.set(tr);
          this.items.set(items.data ?? []);
          this.units.set(units.data ?? []);
          this.warehouses.set(warehouses.data ?? []);
        },
        error: (err) => this.loadError.set(apiErrorMessage(err, 'Could not load the transfer.')),
      });
  }

  itemLabel(id: string): string {
    return this.itemMap().get(id) ?? id;
  }
  unitCode(id: string): string {
    return this.unitMap().get(id) ?? '';
  }
  warehouseLabel(id: string): string {
    return this.whMap().get(id) ?? id;
  }

  confirmShip(): void {
    this.confirm.confirm({
      header: 'Ship transfer',
      message: 'Ship this transfer? Stock leaves the source warehouse now.',
      acceptLabel: 'Ship',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-primary p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => this.run(() => this.api.ship(this.id()), 'ship'),
    });
  }
  confirmReceive(): void {
    this.confirm.confirm({
      header: 'Receive transfer',
      message: 'Receive this transfer at the destination warehouse?',
      acceptLabel: 'Receive',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-primary p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => this.run(() => this.api.receive(this.id()), 'receive'),
    });
  }
  confirmCancel(): void {
    this.confirm.confirm({
      header: 'Cancel transfer',
      message: 'Cancel this transfer? This cannot be undone.',
      acceptLabel: 'Cancel transfer',
      rejectLabel: 'Keep',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => this.run(() => this.api.cancel(this.id()), 'cancel'),
    });
  }

  private run(call: () => Observable<unknown>, label: string): void {
    if (this.acting()) return;
    this.error.set(null);
    this.acting.set(true);
    call()
      .pipe(finalize(() => this.acting.set(false)))
      .subscribe({
        next: () => this.load(),
        error: (err: unknown) => this.error.set(apiErrorMessage(err, `Could not ${label} the transfer.`)),
      });
  }

  protected statusClass(status: string): string {
    switch (status) {
      case 'Received':
        return 'text-emerald-600';
      case 'Cancelled':
        return 'text-danger-600';
      case 'Shipped':
      case 'InTransit':
        return 'text-amber-600';
      default:
        return 'text-content';
    }
  }
}
