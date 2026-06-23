import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';

import {
  type ItemCategoryDto,
  type SupplierDto,
  type UnitOfMeasureDto,
  InventoryCategoriesClient,
  InventoryItemsClient,
  InventoryUnitsClient,
  ProcurementSuppliersClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { COSTING_METHODS, ITEM_TYPES, TRACKING_METHODS, VALUATION_METHODS } from './item-enums';

/** Create an item (POST /inventory/items). */
@Component({
  selector: 'app-item-create',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, Spinner],
  templateUrl: './item-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(InventoryItemsClient);
  private readonly unitsApi = inject(InventoryUnitsClient);
  private readonly categoriesApi = inject(InventoryCategoriesClient);
  private readonly suppliersApi = inject(ProcurementSuppliersClient);
  private readonly router = inject(Router);

  protected readonly heading = 'New item';
  protected readonly editing = false;
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly itemTypes = ITEM_TYPES;
  protected readonly costingMethods = COSTING_METHODS;
  protected readonly trackingMethods = TRACKING_METHODS;
  protected readonly valuationMethods = VALUATION_METHODS;

  protected readonly units = signal<UnitOfMeasureDto[]>([]);
  protected readonly categories = signal<ItemCategoryDto[]>([]);
  protected readonly suppliers = signal<SupplierDto[]>([]);

  protected readonly unitOptions = computed(() =>
    this.units().map((u) => ({ label: `${u.code} · ${u.name}`, value: u.id })),
  );
  protected readonly categoryOptions = computed(() => [
    { label: '— none —', value: '' },
    ...this.categories().map((c) => ({ label: c.path || c.name, value: c.id })),
  ]);
  protected readonly supplierOptions = computed(() => [
    { label: '— none —', value: '' },
    ...this.suppliers().map((s) => ({ label: `${s.code} · ${s.name}`, value: s.id })),
  ]);

  protected readonly form = this.fb.nonNullable.group({
    item_code: ['', [Validators.required]],
    name: ['', [Validators.required]],
    description: [''],
    item_type: ['RawMaterial', [Validators.required]],
    category_id: [''],
    base_unit_of_measure_id: ['', [Validators.required]],
    costing_method: ['WeightedAverage', [Validators.required]],
    valuation_method: ['Perpetual', [Validators.required]],
    tracking_method: ['None', [Validators.required]],
    standard_cost: [null as number | null],
    is_stock_item: [true],
    is_purchased: [true],
    is_sold: [false],
    is_manufactured: [false],
    preferred_supplier_id: [''],
    reorder_point: [null as number | null],
    safety_stock: [null as number | null],
    economic_order_qty: [null as number | null],
    lead_time_days: [null as number | null],
    shelf_life_days: [null as number | null],
    weight_kg: [null as number | null],
    volume_m3: [null as number | null],
    is_active: [true],
  });

  ngOnInit(): void {
    forkJoin({
      units: this.unitsApi.list(1, 500),
      categories: this.categoriesApi.list(1, 500),
      suppliers: this.suppliersApi.list(1, 500),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ units, categories, suppliers }) => {
          this.units.set((units.data ?? []).filter((u) => u.is_active));
          this.categories.set(categories.data ?? []);
          this.suppliers.set(suppliers.data ?? []);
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
        item_code: v.item_code.trim(),
        name: v.name.trim(),
        description: v.description?.trim() || undefined,
        item_type: v.item_type,
        category_id: v.category_id || undefined,
        base_unit_of_measure_id: v.base_unit_of_measure_id,
        costing_method: v.costing_method,
        valuation_method: v.valuation_method,
        tracking_method: v.tracking_method,
        standard_cost: v.standard_cost ?? undefined,
        is_stock_item: v.is_stock_item,
        is_purchased: v.is_purchased,
        is_sold: v.is_sold,
        is_manufactured: v.is_manufactured,
        preferred_supplier_id: v.preferred_supplier_id || undefined,
        reorder_point: v.reorder_point ?? undefined,
        safety_stock: v.safety_stock ?? undefined,
        economic_order_qty: v.economic_order_qty ?? undefined,
        lead_time_days: v.lead_time_days ?? undefined,
        shelf_life_days: v.shelf_life_days ?? undefined,
        weight_kg: v.weight_kg ?? undefined,
        volume_m3: v.volume_m3 ?? undefined,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/inventory/items'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the item.')),
      });
  }
}
