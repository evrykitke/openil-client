import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';
import { MultiSelectModule } from 'primeng/multiselect';
import { DatePickerModule } from 'primeng/datepicker';

import {
  type ItemDto,
  type SupplierDto,
  type UnitOfMeasureDto,
  InventoryItemsClient,
  InventoryUnitsClient,
  ProcurementRfqsClient,
  ProcurementSuppliersClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Create a request for quotation (POST /procurement/rfqs). Saved as Draft. */
@Component({
  selector: 'app-rfq-create',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, MultiSelectModule, DatePickerModule, Spinner],
  templateUrl: './rfq-create.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RfqCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ProcurementRfqsClient);
  private readonly itemsApi = inject(InventoryItemsClient);
  private readonly unitsApi = inject(InventoryUnitsClient);
  private readonly suppliersApi = inject(ProcurementSuppliersClient);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly localError = signal<string | null>(null);

  protected readonly items = signal<ItemDto[]>([]);
  protected readonly units = signal<UnitOfMeasureDto[]>([]);
  protected readonly suppliers = signal<SupplierDto[]>([]);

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

  protected readonly form = this.fb.nonNullable.group({
    invited_suppliers: [[] as string[]],
    submission_deadline: [null as Date | null],
    required_date: [null as Date | null],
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
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ items, units, suppliers }) => {
          this.items.set((items.data ?? []).filter((i) => i.is_purchased));
          this.units.set((units.data ?? []).filter((u) => u.is_active));
          this.suppliers.set((suppliers.data ?? []).filter((s) => s.status === 'Active' || s.is_system));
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
        specifications: [''],
      }),
    );
  }

  removeLine(i: number): void {
    this.lines.removeAt(i);
  }

  onItemChange(g: FormGroup): void {
    const item = this.items().find((i) => i.id === g.value.item_id);
    if (!item) return;
    if (!g.value.description) g.controls['description'].setValue(item.name);
    g.controls['unit_of_measure_id'].setValue(item.base_unit_of_measure_id);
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
      this.localError.set('Fill in each line.');
      return;
    }
    this.error.set(null);
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api
      .create({
        invited_suppliers: v.invited_suppliers,
        submission_deadline: v.submission_deadline ?? undefined,
        required_date: v.required_date ?? undefined,
        lines: v.lines.map((l: any) => ({
          item_id: l.item_id || undefined,
          description: (l.description || '').trim(),
          unit_of_measure_id: l.unit_of_measure_id,
          quantity: Number(l.quantity),
          specifications: l.specifications?.trim() || undefined,
        })),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (created) => this.router.navigate(['/procurement/rfqs', created.id]),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the RFQ.')),
      });
  }

  protected readonly shownError = computed(() => this.error() ?? this.localError());
}
