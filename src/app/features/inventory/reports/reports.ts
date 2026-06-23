import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe, PercentPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';

import {
  type AbcRowDto,
  type ItemDto,
  type ValuationReportDto,
  type WarehouseDto,
  InventoryItemsClient,
  InventoryReportsClient,
  InventoryWarehousesClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Inventory analytics: stock valuation by warehouse and ABC classification. */
@Component({
  selector: 'app-inventory-reports',
  imports: [DecimalPipe, PercentPipe, FormsModule, SelectModule, Spinner],
  templateUrl: './reports.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Reports implements OnInit {
  private readonly reportsApi = inject(InventoryReportsClient);
  private readonly itemsApi = inject(InventoryItemsClient);
  private readonly warehousesApi = inject(InventoryWarehousesClient);

  protected readonly loading = signal(true);
  protected readonly valuationLoading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly items = signal<ItemDto[]>([]);
  protected readonly warehouses = signal<WarehouseDto[]>([]);
  protected readonly valuation = signal<ValuationReportDto | null>(null);
  protected readonly abc = signal<AbcRowDto[]>([]);
  protected readonly warehouseId = signal<string>('');

  protected readonly warehouseOptions = computed(() => [
    { label: 'All warehouses', value: '' },
    ...this.warehouses().map((w) => ({ label: `${w.code} · ${w.name}`, value: w.id })),
  ]);
  private readonly itemMap = computed(
    () => new Map(this.items().map((i) => [i.id, `${i.item_code} · ${i.name}`])),
  );
  private readonly whMap = computed(
    () => new Map(this.warehouses().map((w) => [w.id, `${w.code} · ${w.name}`])),
  );

  ngOnInit(): void {
    forkJoin({
      items: this.itemsApi.list(1, 500),
      warehouses: this.warehousesApi.list(1, 200),
      valuation: this.reportsApi.valuation(undefined),
      abc: this.reportsApi.abc(),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ items, warehouses, valuation, abc }) => {
          this.items.set(items.data ?? []);
          this.warehouses.set(warehouses.data ?? []);
          this.valuation.set(valuation);
          this.abc.set(abc ?? []);
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load inventory reports.')),
      });
  }

  itemLabel(id: string): string {
    return this.itemMap().get(id) ?? id;
  }
  warehouseLabel(id: string): string {
    return this.whMap().get(id) ?? id;
  }

  onWarehouseChange(value: string): void {
    this.warehouseId.set(value);
    this.valuationLoading.set(true);
    this.reportsApi
      .valuation(value || undefined)
      .pipe(finalize(() => this.valuationLoading.set(false)))
      .subscribe({
        next: (v) => this.valuation.set(v),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load valuation.')),
      });
  }

  protected abcClass(c: string): string {
    switch (c) {
      case 'A':
        return 'text-emerald-600';
      case 'B':
        return 'text-amber-600';
      default:
        return 'text-muted';
    }
  }
}
