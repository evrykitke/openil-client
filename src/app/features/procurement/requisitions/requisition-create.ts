import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';

import {
  type CurrencyDto,
  type ItemDto,
  type SupplierDto,
  type UnitOfMeasureDto,
  CurrenciesClient,
  InventoryItemsClient,
  InventoryUnitsClient,
  ProcurementRequisitionsClient,
  ProcurementSuppliersClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

const PRIORITIES = [
  { label: 'Low', value: 'Low' },
  { label: 'Normal', value: 'Normal' },
  { label: 'High', value: 'High' },
  { label: 'Urgent', value: 'Urgent' },
];

/** Create a purchase requisition (POST /procurement/requisitions). Saved as Draft. */
@Component({
  selector: 'app-requisition-create',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, DatePickerModule, DecimalPipe, Spinner],
  templateUrl: './requisition-create.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RequisitionCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ProcurementRequisitionsClient);
  private readonly itemsApi = inject(InventoryItemsClient);
  private readonly unitsApi = inject(InventoryUnitsClient);
  private readonly suppliersApi = inject(ProcurementSuppliersClient);
  private readonly currenciesApi = inject(CurrenciesClient);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly localError = signal<string | null>(null);
  protected readonly priorities = PRIORITIES;

  protected readonly items = signal<ItemDto[]>([]);
  protected readonly units = signal<UnitOfMeasureDto[]>([]);
  protected readonly suppliers = signal<SupplierDto[]>([]);
  protected readonly currencies = signal<CurrencyDto[]>([]);

  protected readonly itemOptions = computed(() => [
    { label: '— free text —', value: '' },
    ...this.items().map((i) => ({ label: `${i.item_code} · ${i.name}`, value: i.id })),
  ]);
  protected readonly unitOptions = computed(() =>
    this.units().map((u) => ({ label: `${u.code} · ${u.name}`, value: u.id })),
  );
  protected readonly supplierOptions = computed(() => [
    { label: '— none —', value: '' },
    ...this.suppliers().map((s) => ({ label: `${s.code} · ${s.name}`, value: s.id })),
  ]);
  protected readonly currencyOptions = computed(() =>
    this.currencies().map((c) => ({ label: `${c.code} — ${c.name}`, value: c.code })),
  );

  protected readonly form = this.fb.nonNullable.group({
    currency_code: ['', [Validators.required]],
    priority: ['Normal', [Validators.required]],
    required_date: [null as Date | null],
    justification: [''],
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
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ items, units, suppliers, currencies }) => {
          this.items.set((items.data ?? []).filter((i) => i.is_purchased));
          this.units.set((units.data ?? []).filter((u) => u.is_active));
          this.suppliers.set(suppliers.data ?? []);
          const active = currencies.filter((c) => c.is_active);
          this.currencies.set(active);
          if (active.length) this.form.controls.currency_code.setValue(active[0].code);
          this.addLine();
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load reference data.')),
      });
  }

  addLine(): void {
    this.lines.push(
      this.fb.group({
        item_id: [''],
        description: ['', [Validators.required]],
        unit_of_measure_id: ['', [Validators.required]],
        quantity: [1, [Validators.required, Validators.min(0.0001)]],
        estimated_unit_price: [null as number | null],
        suggested_supplier_id: [''],
      }),
    );
  }

  removeLine(i: number): void {
    this.lines.removeAt(i);
  }

  /** Auto-fill description and base unit when an item is picked. */
  onItemChange(g: FormGroup): void {
    const id = g.value.item_id;
    if (!id) return;
    const item = this.items().find((i) => i.id === id);
    if (!item) return;
    if (!g.value.description) g.controls['description'].setValue(item.name);
    g.controls['unit_of_measure_id'].setValue(item.base_unit_of_measure_id);
    if (item.standard_cost != null && g.value.estimated_unit_price == null) {
      g.controls['estimated_unit_price'].setValue(item.standard_cost);
    }
  }

  lineTotal(g: FormGroup): number {
    const qty = Number(g.value.quantity) || 0;
    const price = Number(g.value.estimated_unit_price) || 0;
    return qty * price;
  }

  total(): number {
    return this.lines.controls.reduce((sum, g) => sum + this.lineTotal(g), 0);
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
      this.localError.set('Fill in the required fields on every line.');
      return;
    }
    this.error.set(null);
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api
      .create({
        currency_code: v.currency_code,
        priority: v.priority,
        required_date: v.required_date ?? undefined,
        justification: v.justification?.trim() || undefined,
        lines: v.lines.map((l: any) => ({
          item_id: l.item_id || undefined,
          description: (l.description || '').trim(),
          unit_of_measure_id: l.unit_of_measure_id,
          quantity: Number(l.quantity),
          estimated_unit_price:
            l.estimated_unit_price === null || l.estimated_unit_price === ''
              ? undefined
              : Number(l.estimated_unit_price),
          suggested_supplier_id: l.suggested_supplier_id || undefined,
        })),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (created) => this.router.navigate(['/procurement/requisitions', created.id]),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the requisition.')),
      });
  }

  protected readonly shownError = computed(() => this.error() ?? this.localError());
}
