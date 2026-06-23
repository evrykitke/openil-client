import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';

import {
  type CurrencyDto,
  type ItemDto,
  type RequisitionHeaderDto,
  type SupplierDto,
  type UnitOfMeasureDto,
  CurrenciesClient,
  InventoryItemsClient,
  InventoryUnitsClient,
  ProcurementPurchaseOrdersClient,
  ProcurementRequisitionsClient,
  ProcurementSuppliersClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Create a purchase order (POST /procurement/purchase-orders). Saved as Draft. */
@Component({
  selector: 'app-purchase-order-create',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, DatePickerModule, DecimalPipe, Spinner],
  templateUrl: './purchase-order-create.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PurchaseOrderCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ProcurementPurchaseOrdersClient);
  private readonly itemsApi = inject(InventoryItemsClient);
  private readonly unitsApi = inject(InventoryUnitsClient);
  private readonly suppliersApi = inject(ProcurementSuppliersClient);
  private readonly requisitionsApi = inject(ProcurementRequisitionsClient);
  private readonly currenciesApi = inject(CurrenciesClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly localError = signal<string | null>(null);

  protected readonly items = signal<ItemDto[]>([]);
  protected readonly units = signal<UnitOfMeasureDto[]>([]);
  protected readonly suppliers = signal<SupplierDto[]>([]);
  protected readonly currencies = signal<CurrencyDto[]>([]);
  protected readonly requisitions = signal<RequisitionHeaderDto[]>([]);

  protected readonly itemOptions = computed(() => [
    { label: '— free text —', value: '' },
    ...this.items().map((i) => ({ label: `${i.item_code} · ${i.name}`, value: i.id })),
  ]);
  protected readonly unitOptions = computed(() =>
    this.units().map((u) => ({ label: `${u.code} · ${u.name}`, value: u.id })),
  );
  protected readonly supplierOptions = computed(() =>
    this.suppliers().map((s) => ({ label: `${s.code} · ${s.name}`, value: s.id })),
  );
  protected readonly currencyOptions = computed(() =>
    this.currencies().map((c) => ({ label: `${c.code} — ${c.name}`, value: c.code })),
  );
  /** Approved requisitions are the candidates for conversion to a PO. */
  protected readonly requisitionOptions = computed(() => [
    { label: '— none —', value: '' },
    ...this.requisitions()
      .filter((r) => r.status === 'Approved' || r.status === 'PartiallyConverted')
      .map((r) => ({ label: `${r.requisition_number} (${r.priority})`, value: r.id })),
  ]);

  protected readonly form = this.fb.nonNullable.group({
    supplier_id: ['', [Validators.required]],
    currency_code: ['', [Validators.required]],
    order_date: [new Date() as Date | null, [Validators.required]],
    required_date: [null as Date | null],
    requisition_id: [''],
    discount_amount: [0],
    shipping_amount: [0],
    terms_conditions: [''],
    lines: this.fb.array<FormGroup>([]),
  });

  get lines(): FormArray<FormGroup> {
    return this.form.controls.lines;
  }

  ngOnInit(): void {
    forkJoin({
      items: this.itemsApi.list(1, 500),
      units: this.unitsApi.list(1, 500),
      suppliers: this.suppliersApi.list(1, 500),
      currencies: this.currenciesApi.list(),
      requisitions: this.requisitionsApi.list(1, 200),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ items, units, suppliers, currencies, requisitions }) => {
          this.items.set((items.data ?? []).filter((i) => i.is_purchased));
          this.units.set((units.data ?? []).filter((u) => u.is_active));
          this.suppliers.set(
            (suppliers.data ?? []).filter((s) => s.status === 'Active' || s.is_system),
          );
          const active = currencies.filter((c) => c.is_active);
          this.currencies.set(active);
          this.requisitions.set(requisitions.data ?? []);
          if (active.length) this.form.controls.currency_code.setValue(active[0].code);

          const reqId = this.route.snapshot.queryParamMap.get('requisitionId');
          if (reqId) {
            this.form.controls.requisition_id.setValue(reqId);
            this.loadFromRequisition(reqId);
          } else {
            this.addLine();
          }
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load reference data.')),
      });
  }

  /** Pull lines from an approved requisition when one is chosen. */
  onRequisitionChange(): void {
    const id = this.form.controls.requisition_id.value;
    if (id) this.loadFromRequisition(id);
  }

  private loadFromRequisition(id: string): void {
    this.requisitionsApi.get(id).subscribe({
      next: (req) => {
        this.form.controls.currency_code.setValue(req.currency_code);
        this.lines.clear();
        for (const l of req.lines) {
          this.lines.push(
            this.fb.group({
              item_id: [l.item_id ?? ''],
              description: [l.description, [Validators.required]],
              unit_of_measure_id: [l.unit_of_measure_id, [Validators.required]],
              quantity: [l.quantity, [Validators.required, Validators.min(0.0001)]],
              unit_price: [l.estimated_unit_price ?? 0, [Validators.required, Validators.min(0)]],
              tax_rate: [0],
            }),
          );
        }
        if (this.lines.length === 0) this.addLine();
      },
      error: (err) => this.error.set(apiErrorMessage(err, 'Could not load the requisition.')),
    });
  }

  addLine(): void {
    this.lines.push(
      this.fb.group({
        item_id: [''],
        description: ['', [Validators.required]],
        unit_of_measure_id: ['', [Validators.required]],
        quantity: [1, [Validators.required, Validators.min(0.0001)]],
        unit_price: [0, [Validators.required, Validators.min(0)]],
        tax_rate: [0],
      }),
    );
  }

  removeLine(i: number): void {
    this.lines.removeAt(i);
  }

  onItemChange(g: FormGroup): void {
    const id = g.value.item_id;
    if (!id) return;
    const item = this.items().find((i) => i.id === id);
    if (!item) return;
    if (!g.value.description) g.controls['description'].setValue(item.name);
    g.controls['unit_of_measure_id'].setValue(item.base_unit_of_measure_id);
    if (item.standard_cost != null && !g.value.unit_price) {
      g.controls['unit_price'].setValue(item.standard_cost);
    }
  }

  lineNet(g: FormGroup): number {
    return (Number(g.value.quantity) || 0) * (Number(g.value.unit_price) || 0);
  }
  lineTax(g: FormGroup): number {
    return (this.lineNet(g) * (Number(g.value.tax_rate) || 0)) / 100;
  }
  subtotal(): number {
    return this.lines.controls.reduce((s, g) => s + this.lineNet(g), 0);
  }
  taxTotal(): number {
    return this.lines.controls.reduce((s, g) => s + this.lineTax(g), 0);
  }
  grandTotal(): number {
    const v = this.form.getRawValue();
    return this.subtotal() + this.taxTotal() + (Number(v.shipping_amount) || 0) - (Number(v.discount_amount) || 0);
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
      this.localError.set('Fill in the required header and line fields.');
      return;
    }
    this.error.set(null);
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api
      .create({
        supplier_id: v.supplier_id,
        currency_code: v.currency_code,
        order_date: v.order_date ?? new Date(),
        required_date: v.required_date ?? undefined,
        requisition_id: v.requisition_id || undefined,
        discount_amount: Number(v.discount_amount) || 0,
        shipping_amount: Number(v.shipping_amount) || 0,
        terms_conditions: v.terms_conditions?.trim() || undefined,
        lines: v.lines.map((l: any) => ({
          item_id: l.item_id || undefined,
          description: (l.description || '').trim(),
          unit_of_measure_id: l.unit_of_measure_id,
          quantity: Number(l.quantity),
          unit_price: Number(l.unit_price),
          tax_rate: Number(l.tax_rate) || 0,
        })),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (created) => this.router.navigate(['/procurement/purchase-orders', created.id]),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the purchase order.')),
      });
  }

  protected readonly shownError = computed(() => this.error() ?? this.localError());
}
