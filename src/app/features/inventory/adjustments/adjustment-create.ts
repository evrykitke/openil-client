import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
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
  InventoryStockAdjustmentsClient,
  InventoryStockLedgerClient,
  InventoryUnitsClient,
  InventoryWarehousesClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

const REASON_CODES = [
  { label: 'Cycle count', value: 'CycleCount' },
  { label: 'Damage', value: 'Damage' },
  { label: 'Theft / loss', value: 'Theft' },
  { label: 'Expiry', value: 'Expiry' },
  { label: 'Correction', value: 'Correction' },
];

/**
 * Create a stock adjustment (POST /inventory/stock-adjustments). For each line the
 * on-hand quantity is pulled in as the system figure; the counted quantity drives
 * the variance that will post when the adjustment is approved and posted.
 */
@Component({
  selector: 'app-adjustment-create',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, DatePickerModule, DecimalPipe, Spinner],
  templateUrl: './adjustment-create.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdjustmentCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(InventoryStockAdjustmentsClient);
  private readonly itemsApi = inject(InventoryItemsClient);
  private readonly unitsApi = inject(InventoryUnitsClient);
  private readonly warehousesApi = inject(InventoryWarehousesClient);
  private readonly ledgerApi = inject(InventoryStockLedgerClient);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly localError = signal<string | null>(null);
  protected readonly reasonCodes = REASON_CODES;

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
    warehouse_id: ['', [Validators.required]],
    adjustment_date: [new Date() as Date | null, [Validators.required]],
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
        system_quantity: [0, [Validators.required]],
        counted_quantity: [0, [Validators.required]],
        reason_code: ['CycleCount', [Validators.required]],
        unit_cost: [null as number | null],
        batch_number: [''],
        notes: [''],
      }),
    );
  }

  removeLine(i: number): void {
    this.lines.removeAt(i);
  }

  /** On item pick, default the unit and pull the current on-hand as the system qty. */
  onItemChange(g: FormGroup): void {
    const itemId = g.value.item_id;
    if (!itemId) return;
    const item = this.items().find((i) => i.id === itemId);
    if (item) {
      g.controls['unit_of_measure_id'].setValue(item.base_unit_of_measure_id);
      if (item.standard_cost != null) g.controls['unit_cost'].setValue(item.standard_cost);
    }
    const wid = this.form.controls.warehouse_id.value || undefined;
    this.ledgerApi.onHand(itemId, wid).subscribe({
      next: (rows) => {
        const onHand = rows.reduce((s, r) => s + r.quantity_on_hand, 0);
        g.controls['system_quantity'].setValue(onHand);
        if (!g.value.counted_quantity) g.controls['counted_quantity'].setValue(onHand);
      },
    });
  }

  variance(g: FormGroup): number {
    return (Number(g.value.counted_quantity) || 0) - (Number(g.value.system_quantity) || 0);
  }

  submit(): void {
    if (this.saving()) return;
    this.localError.set(null);
    if (this.lines.length === 0) {
      this.localError.set('Add at least one line.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.localError.set('Fill in the warehouse and each line.');
      return;
    }
    this.error.set(null);
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api
      .create({
        warehouse_id: v.warehouse_id,
        adjustment_date: v.adjustment_date ?? new Date(),
        reason: v.reason?.trim() || undefined,
        notes: v.notes?.trim() || undefined,
        lines: v.lines.map((l: any) => ({
          item_id: l.item_id,
          unit_of_measure_id: l.unit_of_measure_id,
          system_quantity: Number(l.system_quantity),
          counted_quantity: Number(l.counted_quantity),
          reason_code: l.reason_code,
          unit_cost: l.unit_cost === null || l.unit_cost === '' ? undefined : Number(l.unit_cost),
          batch_number: l.batch_number?.trim() || undefined,
          notes: l.notes?.trim() || undefined,
        })),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (created) => this.router.navigate(['/inventory/stock-adjustments', created.id]),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the adjustment.')),
      });
  }

  protected readonly shownError = computed(() => this.error() ?? this.localError());
}
