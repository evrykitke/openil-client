import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';

import {
  type CurrencyDto,
  type SupplierDto,
  CurrenciesClient,
  ProcurementSuppliersClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { SUPPLIER_STATUSES, SUPPLIER_TYPES } from './supplier-enums';

/** Edit a supplier (PUT /procurement/suppliers/{id}). Status drives the lifecycle. */
@Component({
  selector: 'app-supplier-edit',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, Spinner],
  templateUrl: './supplier-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupplierEdit implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ProcurementSuppliersClient);
  private readonly currenciesApi = inject(CurrenciesClient);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly heading = 'Edit supplier';
  protected readonly editing = true;
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly supplierTypes = SUPPLIER_TYPES;
  protected readonly supplierStatuses = SUPPLIER_STATUSES;
  protected readonly currencies = signal<CurrencyDto[]>([]);
  protected readonly suppliers = signal<SupplierDto[]>([]);

  protected readonly currencyOptions = computed(() =>
    this.currencies().map((c) => ({ label: `${c.code} — ${c.name}`, value: c.code })),
  );
  protected readonly parentOptions = computed(() => [
    { label: '— none —', value: '' },
    ...this.suppliers()
      .filter((s) => s.id !== this.id())
      .map((s) => ({ label: `${s.code} · ${s.name}`, value: s.id })),
  ]);

  protected readonly form = this.fb.nonNullable.group({
    code: [{ value: '', disabled: true }],
    name: ['', [Validators.required]],
    trade_name: [''],
    supplier_type: ['Manufacturer', [Validators.required]],
    currency_code: ['', [Validators.required]],
    parent_supplier_id: [''],
    registration_number: [''],
    tax_id: [''],
    default_lead_time_days: [null as number | null],
    performance_score: [null as number | null],
    status: ['Draft', [Validators.required]],
    is_active: [true],
  });

  ngOnInit(): void {
    forkJoin({
      supplier: this.api.get(this.id()),
      currencies: this.currenciesApi.list(),
      suppliers: this.api.list(1, 500),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ supplier, currencies, suppliers }) => {
          this.currencies.set(currencies.filter((c) => c.is_active));
          this.suppliers.set(suppliers.data ?? []);
          this.form.patchValue({
            code: supplier.code,
            name: supplier.name,
            trade_name: supplier.trade_name ?? '',
            supplier_type: supplier.supplier_type,
            currency_code: supplier.currency_code,
            parent_supplier_id: supplier.parent_supplier_id ?? '',
            registration_number: supplier.registration_number ?? '',
            tax_id: supplier.tax_id ?? '',
            default_lead_time_days: supplier.default_lead_time_days ?? null,
            performance_score: supplier.performance_score ?? null,
            status: supplier.status,
            is_active: supplier.is_active,
          });
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load the supplier.')),
      });
  }

  submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api
      .update(this.id(), {
        name: v.name.trim(),
        trade_name: v.trade_name?.trim() || undefined,
        supplier_type: v.supplier_type,
        currency_code: v.currency_code,
        parent_supplier_id: v.parent_supplier_id || undefined,
        registration_number: v.registration_number?.trim() || undefined,
        tax_id: v.tax_id?.trim() || undefined,
        default_lead_time_days: v.default_lead_time_days ?? undefined,
        performance_score: v.performance_score ?? undefined,
        status: v.status,
        is_active: v.is_active,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/procurement/suppliers'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not update the supplier.')),
      });
  }
}
