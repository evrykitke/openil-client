import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';

import { InventoryWarehousesClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { WAREHOUSE_TYPES } from './warehouse-types';

/** Edit a warehouse (PUT /inventory/warehouses/{id}). */
@Component({
  selector: 'app-warehouse-edit',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, Spinner],
  templateUrl: './warehouse-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WarehouseEdit implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(InventoryWarehousesClient);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly heading = 'Edit warehouse';
  protected readonly editing = true;
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly warehouseTypes = WAREHOUSE_TYPES;

  protected readonly form = this.fb.nonNullable.group({
    code: [{ value: '', disabled: true }],
    name: ['', [Validators.required]],
    warehouse_type: ['Owned', [Validators.required]],
    address: [''],
    contact_name: [''],
    contact_email: [''],
    contact_phone: [''],
    is_receiving_warehouse: [true],
    is_shipping_warehouse: [true],
    is_active: [true],
  });

  ngOnInit(): void {
    this.api
      .get(this.id())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (w) =>
          this.form.patchValue({
            code: w.code,
            name: w.name,
            warehouse_type: w.warehouse_type,
            address: w.address ?? '',
            contact_name: w.contact_name ?? '',
            contact_email: w.contact_email ?? '',
            contact_phone: w.contact_phone ?? '',
            is_receiving_warehouse: w.is_receiving_warehouse,
            is_shipping_warehouse: w.is_shipping_warehouse,
            is_active: w.is_active,
          }),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load the warehouse.')),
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
        warehouse_type: v.warehouse_type,
        address: v.address?.trim() || undefined,
        contact_name: v.contact_name?.trim() || undefined,
        contact_email: v.contact_email?.trim() || undefined,
        contact_phone: v.contact_phone?.trim() || undefined,
        is_receiving_warehouse: v.is_receiving_warehouse,
        is_shipping_warehouse: v.is_shipping_warehouse,
        is_active: v.is_active,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/inventory/warehouses'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not update the warehouse.')),
      });
  }
}
