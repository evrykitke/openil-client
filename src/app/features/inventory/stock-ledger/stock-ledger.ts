import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';

import {
  type ItemDto,
  type OnHandBalanceDto,
  type StockLedgerEntryDto,
  type UnitOfMeasureDto,
  type WarehouseDto,
  InventoryItemsClient,
  InventoryStockLedgerClient,
  InventoryUnitsClient,
  InventoryWarehousesClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/**
 * Read-only perpetual stock ledger. Pick an item to see its on-hand balance per
 * warehouse and the chronological movements that produced it.
 */
@Component({
  selector: 'app-inventory-stock-ledger',
  imports: [DatePipe, DecimalPipe, FormsModule, SelectModule, Spinner],
  templateUrl: './stock-ledger.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StockLedger implements OnInit {
  private readonly ledgerApi = inject(InventoryStockLedgerClient);
  private readonly itemsApi = inject(InventoryItemsClient);
  private readonly unitsApi = inject(InventoryUnitsClient);
  private readonly warehousesApi = inject(InventoryWarehousesClient);

  protected readonly loadingRef = signal(true);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly items = signal<ItemDto[]>([]);
  protected readonly units = signal<UnitOfMeasureDto[]>([]);
  protected readonly warehouses = signal<WarehouseDto[]>([]);
  protected readonly itemId = signal<string>('');
  protected readonly entries = signal<StockLedgerEntryDto[]>([]);
  protected readonly onHand = signal<OnHandBalanceDto[]>([]);

  protected readonly itemOptions = computed(() =>
    this.items().map((i) => ({ label: `${i.item_code} · ${i.name}`, value: i.id })),
  );
  private readonly whMap = computed(
    () => new Map(this.warehouses().map((w) => [w.id, `${w.code} · ${w.name}`])),
  );
  private readonly unitMap = computed(() => new Map(this.units().map((u) => [u.id, u.code])));

  ngOnInit(): void {
    forkJoin({
      items: this.itemsApi.list(1, 500),
      units: this.unitsApi.list(1, 500),
      warehouses: this.warehousesApi.list(1, 200),
    })
      .pipe(finalize(() => this.loadingRef.set(false)))
      .subscribe({
        next: ({ items, units, warehouses }) => {
          this.items.set((items.data ?? []).filter((i) => i.is_stock_item));
          this.units.set(units.data ?? []);
          this.warehouses.set(warehouses.data ?? []);
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load reference data.')),
      });
  }

  warehouseLabel(id: string): string {
    return this.whMap().get(id) ?? id;
  }
  unitCode(id: string): string {
    return this.unitMap().get(id) ?? '';
  }

  onItemChange(id: string): void {
    this.itemId.set(id);
    if (!id) {
      this.entries.set([]);
      this.onHand.set([]);
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      entries: this.ledgerApi.list(id, 1, 200),
      onHand: this.ledgerApi.onHand(id),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ entries, onHand }) => {
          this.entries.set(entries.data ?? []);
          this.onHand.set(onHand ?? []);
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load the stock ledger.')),
      });
  }

  protected totalOnHand(): number {
    return this.onHand().reduce((s, r) => s + r.quantity_on_hand, 0);
  }
}
