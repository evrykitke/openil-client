import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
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

/** Create a supplier (POST /procurement/suppliers). New suppliers start as Draft. */
@Component({
  selector: 'app-supplier-create',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, Spinner],
  templateUrl: './supplier-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupplierCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ProcurementSuppliersClient);
  private readonly currenciesApi = inject(CurrenciesClient);
  private readonly router = inject(Router);

  protected readonly heading = 'New supplier';
  protected readonly editing = false;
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
    ...this.suppliers().map((s) => ({ label: `${s.code} · ${s.name}`, value: s.id })),
  ]);

  protected readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required]],
    name: ['', [Validators.required]],
    trade_name: [''],
    supplier_type: ['Manufacturer', [Validators.required]],
    currency_code: ['', [Validators.required]],
    parent_supplier_id: [''],
    registration_number: [''],
    tax_id: [''],
    default_lead_time_days: [null as number | null],
    // Status is shown read-only in create; the backend starts suppliers as Draft.
    status: [{ value: 'Draft', disabled: true }],
    is_active: [{ value: true, disabled: true }],
  });

  ngOnInit(): void {
    forkJoin({ currencies: this.currenciesApi.list(), suppliers: this.api.list(1, 500) }).subscribe({
      next: ({ currencies, suppliers }) => {
        const active = currencies.filter((c) => c.is_active);
        this.currencies.set(active);
        this.suppliers.set(suppliers.data ?? []);
        if (active.length) this.form.controls.currency_code.setValue(active[0].code);
      },
      error: (err) => this.error.set(apiErrorMessage(err, 'Could not load reference data.')),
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
      .create({
        code: v.code.trim(),
        name: v.name.trim(),
        trade_name: v.trade_name?.trim() || undefined,
        supplier_type: v.supplier_type,
        currency_code: v.currency_code,
        parent_supplier_id: v.parent_supplier_id || undefined,
        registration_number: v.registration_number?.trim() || undefined,
        tax_id: v.tax_id?.trim() || undefined,
        default_lead_time_days: v.default_lead_time_days ?? undefined,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/procurement/suppliers'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the supplier.')),
      });
  }
}
