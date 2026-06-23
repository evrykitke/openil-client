import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';

import {
  type ItemDto,
  type UnitOfMeasureDto,
  type WarehouseDto,
  InventoryItemsClient,
  InventoryStockTransfersClient,
  InventoryUnitsClient,
  InventoryWarehousesClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Create a stock transfer (POST /inventory/stock-transfers). Saved as Draft. */
@Component({
  selector: 'app-transfer-create',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, DatePickerModule, Spinner],
  templateUrl: './transfer-create.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TransferCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(InventoryStockTransfersClient);
  private readonly itemsApi = inject(InventoryItemsClient);
  private readonly unitsApi = inject(InventoryUnitsClient);
  private readonly warehousesApi = inject(InventoryWarehousesClient);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly localError = signal<string | null>(null);

  protected readonly items = signal<ItemDto[]>([]);
  protected readonly units = signal<UnitOfMeasureDto[]>([]);
  protected readonly warehouses = signal<WarehouseDto[]>([]);

  protected readonly itemOptions = computed(() =>
    this.items().map((i) => ({ label: `${i.item_code} · ${i.name}`, value: i.id })),
  );
  protected readonly unitOptions = computed(() =>
    this.units().map((u) => ({ label: `${u.code} · ${u.name}`, value: u.id })),
  );
  protected readonly warehouseOptions = computed(() =>
    this.warehouses().filter((w) => w.is_active).map((w) => ({ label: `${w.code} · ${w.name}`, value: w.id })),
  );

  protected readonly form = this.fb.nonNullable.group({
    source_warehouse_id: ['', [Validators.required]],
    destination_warehouse_id: ['', [Validators.required]],
    transfer_date: [new Date() as Date | null, [Validators.required]],
    reason: [''],
    notes: [''],
    lines: this.fb.array<FormGroup>([]),
  });

  get lines(): FormArray<FormGroup> {
    return this.form.controls.lines;
  }

  ngOnInit(): void {
    forkJoin({
      items: this.itemsApi.list(1, 500),
      units: this.unitsApi.list(1, 500),
      warehouses: this.warehousesApi.list(1, 200),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ items, units, warehouses }) => {
          this.items.set((items.data ?? []).filter((i) => i.is_stock_item));
          this.units.set(units.data ?? []);
          this.warehouses.set(warehouses.data ?? []);
          this.addLine();
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load reference data.')),
      });
  }

  addLine(): void {
    this.lines.push(
      this.fb.group({
        item_id: ['', [Validators.required]],
        unit_of_measure_id: ['', [Validators.required]],
        quantity: [1, [Validators.required, Validators.min(0.0001)]],
        batch_number: [''],
        notes: [''],
      }),
    );
  }

  removeLine(i: number): void {
    this.lines.removeAt(i);
  }

  onItemChange(g: FormGroup): void {
    const item = this.items().find((i) => i.id === g.value.item_id);
    if (item) g.controls['unit_of_measure_id'].setValue(item.base_unit_of_measure_id);
  }

  submit(): void {
    if (this.saving()) return;
    this.localError.set(null);
    const v = this.form.getRawValue();
    if (v.source_warehouse_id && v.source_warehouse_id === v.destination_warehouse_id) {
      this.localError.set('Source and destination warehouses must differ.');
      return;
    }
    if (this.lines.length === 0) {
      this.localError.set('Add at least one line.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.localError.set('Fill in the warehouses and each line.');
      return;
    }
    this.error.set(null);
    this.saving.set(true);
    this.api
      .create({
        source_warehouse_id: v.source_warehouse_id,
        destination_warehouse_id: v.destination_warehouse_id,
        transfer_date: v.transfer_date ?? new Date(),
        reason: v.reason?.trim() || undefined,
        notes: v.notes?.trim() || undefined,
        lines: v.lines.map((l: any) => ({
          item_id: l.item_id,
          unit_of_measure_id: l.unit_of_measure_id,
          quantity: Number(l.quantity),
          batch_number: l.batch_number?.trim() || undefined,
          notes: l.notes?.trim() || undefined,
        })),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (created) => this.router.navigate(['/inventory/stock-transfers', created.id]),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the transfer.')),
      });
  }

  protected readonly shownError = computed(() => this.error() ?? this.localError());
}
