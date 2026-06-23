import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';

import { InventoryWarehousesClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { WAREHOUSE_TYPES } from './warehouse-types';

/** Create a warehouse (POST /inventory/warehouses). */
@Component({
  selector: 'app-warehouse-create',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, Spinner],
  templateUrl: './warehouse-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WarehouseCreate {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(InventoryWarehousesClient);
  private readonly router = inject(Router);

  protected readonly heading = 'New warehouse';
  protected readonly editing = false;
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly warehouseTypes = WAREHOUSE_TYPES;

  protected readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required]],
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
        warehouse_type: v.warehouse_type,
        address: v.address?.trim() || undefined,
        contact_name: v.contact_name?.trim() || undefined,
        contact_email: v.contact_email?.trim() || undefined,
        contact_phone: v.contact_phone?.trim() || undefined,
        is_receiving_warehouse: v.is_receiving_warehouse,
        is_shipping_warehouse: v.is_shipping_warehouse,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/inventory/warehouses'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the warehouse.')),
      });
  }
}
