import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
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

/** Edit a storage location (PUT /inventory/locations/{id}). */
@Component({
  selector: 'app-location-edit',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, Spinner],
  templateUrl: './location-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationEdit implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(InventoryLocationsClient);
  private readonly warehousesApi = inject(InventoryWarehousesClient);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly heading = 'Edit location';
  protected readonly editing = true;
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly locationTypes = LOCATION_TYPES;
  protected readonly warehouses = signal<WarehouseDto[]>([]);
  protected readonly siblings = signal<LocationDto[]>([]);

  protected readonly warehouseOptions = computed(() =>
    this.warehouses().map((w) => ({ label: `${w.code} · ${w.name}`, value: w.id })),
  );
  /** Candidate parents: same warehouse, excluding self. */
  protected readonly parentOptions = computed(() => [
    { label: '— none (warehouse root) —', value: '' },
    ...this.siblings()
      .filter((l) => l.id !== this.id())
      .map((l) => ({ label: l.path || l.name, value: l.id })),
  ]);

  protected readonly form = this.fb.nonNullable.group({
    warehouse_id: [{ value: '', disabled: true }, [Validators.required]],
    code: [{ value: '', disabled: true }],
    name: ['', [Validators.required]],
    location_type: ['Storage', [Validators.required]],
    parent_location_id: [''],
    capacity_weight_kg: [null as number | null],
    capacity_volume_m3: [null as number | null],
    is_active: [true],
  });

  ngOnInit(): void {
    forkJoin({ location: this.api.get(this.id()), warehouses: this.warehousesApi.list(1, 500) })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ location, warehouses }) => {
          this.warehouses.set(warehouses.data ?? []);
          this.form.patchValue({
            warehouse_id: location.warehouse_id,
            code: location.code,
            name: location.name,
            location_type: location.location_type,
            parent_location_id: location.parent_location_id ?? '',
            capacity_weight_kg: location.capacity_weight_kg ?? null,
            capacity_volume_m3: location.capacity_volume_m3 ?? null,
            is_active: location.is_active,
          });
          this.api
            .list(1, 500, location.warehouse_id)
            .subscribe({ next: (p) => this.siblings.set(p.data ?? []) });
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load the location.')),
      });
  }

  /** Warehouse is fixed in edit; no-op kept so the shared template can bind it. */
  onWarehouseChange(): void {}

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
        location_type: v.location_type,
        parent_location_id: v.parent_location_id || undefined,
        capacity_weight_kg: v.capacity_weight_kg ?? undefined,
        capacity_volume_m3: v.capacity_volume_m3 ?? undefined,
        is_active: v.is_active,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/inventory/locations'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not update the location.')),
      });
  }
}
