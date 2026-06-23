import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';

import {
  type ItemDto,
  type PurchaseOrderDto,
  type PurchaseOrderHeaderDto,
  type UnitOfMeasureDto,
  type WarehouseDto,
  InventoryItemsClient,
  InventoryUnitsClient,
  InventoryWarehousesClient,
  ProcurementGoodsReceiptsClient,
  ProcurementPurchaseOrdersClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

const INSPECTION_RESULTS = [
  { label: '— none —', value: '' },
  { label: 'Pass', value: 'Pass' },
  { label: 'Partial', value: 'Partial' },
  { label: 'Fail', value: 'Fail' },
];

/**
 * Create a goods receipt (POST /procurement/goods-receipts) against a purchase
 * order. Selecting a PO pulls in its outstanding lines, defaulting received and
 * accepted quantities to the remaining balance.
 */
@Component({
  selector: 'app-goods-receipt-create',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, DatePickerModule, DecimalPipe, Spinner],
  templateUrl: './goods-receipt-create.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GoodsReceiptCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ProcurementGoodsReceiptsClient);
  private readonly poApi = inject(ProcurementPurchaseOrdersClient);
  private readonly itemsApi = inject(InventoryItemsClient);
  private readonly unitsApi = inject(InventoryUnitsClient);
  private readonly warehousesApi = inject(InventoryWarehousesClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly localError = signal<string | null>(null);
  protected readonly inspectionResults = INSPECTION_RESULTS;

  protected readonly pos = signal<PurchaseOrderHeaderDto[]>([]);
  protected readonly items = signal<ItemDto[]>([]);
  protected readonly units = signal<UnitOfMeasureDto[]>([]);
  protected readonly warehouses = signal<WarehouseDto[]>([]);
  protected readonly selectedPo = signal<PurchaseOrderDto | null>(null);

  private readonly itemMap = computed(
    () => new Map(this.items().map((i) => [i.id, `${i.item_code} · ${i.name}`])),
  );
  private readonly unitMap = computed(() => new Map(this.units().map((u) => [u.id, u.code])));

  /** Receivable POs: sent/acknowledged/partially-received. */
  protected readonly poOptions = computed(() =>
    this.pos()
      .filter((p) => ['SentToSupplier', 'Acknowledged', 'PartiallyReceived'].includes(p.status))
      .map((p) => ({ label: `${p.po_number}`, value: p.id })),
  );
  protected readonly warehouseOptions = computed(() =>
    this.warehouses()
      .filter((w) => w.is_active && w.is_receiving_warehouse)
      .map((w) => ({ label: `${w.code} · ${w.name}`, value: w.id })),
  );

  protected readonly form = this.fb.nonNullable.group({
    purchase_order_id: ['', [Validators.required]],
    warehouse_id: ['', [Validators.required]],
    receipt_date: [new Date() as Date | null, [Validators.required]],
    supplier_delivery_note: [''],
    inspection_result: [''],
    notes: [''],
    lines: this.fb.array<FormGroup>([]),
  });

  get lines(): FormArray<FormGroup> {
    return this.form.controls.lines;
  }

  ngOnInit(): void {
    forkJoin({
      pos: this.poApi.list(1, 200),
      items: this.itemsApi.list(1, 500),
      units: this.unitsApi.list(1, 500),
      warehouses: this.warehousesApi.list(1, 200),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ pos, items, units, warehouses }) => {
          this.pos.set(pos.data ?? []);
          this.items.set(items.data ?? []);
          this.units.set(units.data ?? []);
          this.warehouses.set(warehouses.data ?? []);
          const poId = this.route.snapshot.queryParamMap.get('poId');
          if (poId) {
            this.form.controls.purchase_order_id.setValue(poId);
            this.loadPo(poId);
          }
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load reference data.')),
      });
  }

  onPoChange(): void {
    const id = this.form.controls.purchase_order_id.value;
    if (id) this.loadPo(id);
  }

  itemLabel(id: string): string {
    return this.itemMap().get(id) ?? id;
  }
  unitCode(id: string): string {
    return this.unitMap().get(id) ?? '';
  }

  private loadPo(id: string): void {
    this.poApi.get(id).subscribe({
      next: (po) => {
        this.selectedPo.set(po);
        this.lines.clear();
        for (const l of po.lines) {
          const remaining = Math.max(0, l.quantity - l.received_quantity);
          if (remaining <= 0) continue;
          this.lines.push(
            this.fb.group({
              purchase_order_line_id: [l.id],
              item_id: [l.item_id ?? ''],
              unit_of_measure_id: [l.unit_of_measure_id],
              ordered_quantity: [l.quantity],
              received_quantity: [remaining, [Validators.required, Validators.min(0)]],
              accepted_quantity: [remaining, [Validators.required, Validators.min(0)]],
              rejected_quantity: [0],
              unit_cost: [l.unit_price],
              batch_number: [''],
              condition_notes: [''],
            }),
          );
        }
        if (this.lines.length === 0) {
          this.localError.set('This purchase order has no outstanding quantity to receive.');
        } else {
          this.localError.set(null);
        }
      },
      error: (err) => this.error.set(apiErrorMessage(err, 'Could not load the purchase order.')),
    });
  }

  submit(): void {
    if (this.saving()) return;
    this.localError.set(null);
    if (this.lines.length === 0) {
      this.localError.set('Select a purchase order with outstanding lines.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.localError.set('Fill in the warehouse and line quantities.');
      return;
    }
    const po = this.selectedPo();
    this.error.set(null);
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api
      .create({
        purchase_order_id: v.purchase_order_id || undefined,
        supplier_id: po?.supplier_id ?? '',
        warehouse_id: v.warehouse_id,
        receipt_date: v.receipt_date ?? new Date(),
        supplier_delivery_note: v.supplier_delivery_note?.trim() || undefined,
        inspection_result: v.inspection_result || undefined,
        notes: v.notes?.trim() || undefined,
        lines: v.lines.map((l: any) => ({
          purchase_order_line_id: l.purchase_order_line_id || undefined,
          item_id: l.item_id,
          unit_of_measure_id: l.unit_of_measure_id,
          ordered_quantity: l.ordered_quantity ?? undefined,
          received_quantity: Number(l.received_quantity),
          accepted_quantity: Number(l.accepted_quantity),
          rejected_quantity: Number(l.rejected_quantity) || 0,
          unit_cost: l.unit_cost ?? undefined,
          batch_number: l.batch_number?.trim() || undefined,
          condition_notes: l.condition_notes?.trim() || undefined,
        })),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (created) => this.router.navigate(['/procurement/goods-receipts', created.id]),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the goods receipt.')),
      });
  }

  protected readonly shownError = computed(() => this.error() ?? this.localError());
}
