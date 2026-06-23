import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';

import {
  type LocationDto,
  type WarehouseDto,
  InventoryLocationsClient,
  InventoryWarehousesClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { LOCATION_TYPES } from './location-types';

/** Create a storage location (POST /inventory/locations). */
@Component({
  selector: 'app-location-create',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, Spinner],
  templateUrl: './location-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(InventoryLocationsClient);
  private readonly warehousesApi = inject(InventoryWarehousesClient);
  private readonly router = inject(Router);

  protected readonly heading = 'New location';
  protected readonly editing = false;
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly locationTypes = LOCATION_TYPES;
  protected readonly warehouses = signal<WarehouseDto[]>([]);
  protected readonly siblings = signal<LocationDto[]>([]);

  protected readonly warehouseOptions = computed(() =>
    this.warehouses().map((w) => ({ label: `${w.code} · ${w.name}`, value: w.id })),
  );
  protected readonly parentOptions = computed(() => [
    { label: '— none (warehouse root) —', value: '' },
    ...this.siblings().map((l) => ({ label: l.path || l.name, value: l.id })),
  ]);

  protected readonly form = this.fb.nonNullable.group({
    warehouse_id: ['', [Validators.required]],
    code: ['', [Validators.required]],
    name: ['', [Validators.required]],
    location_type: ['Storage', [Validators.required]],
    parent_location_id: [''],
    capacity_weight_kg: [null as number | null],
    capacity_volume_m3: [null as number | null],
    is_active: [true],
  });

  ngOnInit(): void {
    this.warehousesApi.list(1, 500).subscribe({ next: (p) => this.warehouses.set(p.data ?? []) });
  }

  /** When the warehouse changes, reload candidate parents within it. */
  onWarehouseChange(): void {
    const wid = this.form.controls.warehouse_id.value;
    this.form.controls.parent_location_id.setValue('');
    if (!wid) {
      this.siblings.set([]);
      return;
    }
    this.api.list(1, 500, wid).subscribe({ next: (p) => this.siblings.set(p.data ?? []) });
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
        warehouse_id: v.warehouse_id,
        code: v.code.trim(),
        name: v.name.trim(),
        location_type: v.location_type,
        parent_location_id: v.parent_location_id || undefined,
        capacity_weight_kg: v.capacity_weight_kg ?? undefined,
        capacity_volume_m3: v.capacity_volume_m3 ?? undefined,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/inventory/locations'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the location.')),
      });
  }
}
