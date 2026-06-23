import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';

import {
  type ItemDto,
  type UnitOfMeasureDto,
  InventoryBomsClient,
  InventoryItemsClient,
  InventoryUnitsClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Create a bill of materials (POST /inventory/boms). */
@Component({
  selector: 'app-bom-create',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, DatePickerModule, Spinner],
  templateUrl: './bom-create.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BomCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(InventoryBomsClient);
  private readonly itemsApi = inject(InventoryItemsClient);
  private readonly unitsApi = inject(InventoryUnitsClient);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly localError = signal<string | null>(null);

  protected readonly items = signal<ItemDto[]>([]);
  protected readonly units = signal<UnitOfMeasureDto[]>([]);

  protected readonly finishedGoodOptions = computed(() =>
    this.items()
      .filter((i) => i.is_manufactured)
      .map((i) => ({ label: `${i.item_code} · ${i.name}`, value: i.id })),
  );
  protected readonly componentOptions = computed(() =>
    this.items().map((i) => ({ label: `${i.item_code} · ${i.name}`, value: i.id })),
  );
  protected readonly unitOptions = computed(() =>
    this.units().map((u) => ({ label: `${u.code} · ${u.name}`, value: u.id })),
  );

  protected readonly form = this.fb.nonNullable.group({
    bom_code: ['', [Validators.required]],
    finished_good_item_id: ['', [Validators.required]],
    unit_of_measure_id: ['', [Validators.required]],
    quantity: [1, [Validators.required, Validators.min(0.0001)]],
    version: [1],
    is_default: [true],
    effective_date: [null as Date | null],
    expiry_date: [null as Date | null],
    notes: [''],
    lines: this.fb.array<FormGroup>([]),
  });

  get lines(): FormArray<FormGroup> {
    return this.form.controls.lines;
  }

  ngOnInit(): void {
    forkJoin({ items: this.itemsApi.list(1, 500), units: this.unitsApi.list(1, 500) })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ items, units }) => {
          this.items.set(items.data ?? []);
          this.units.set((units.data ?? []).filter((u) => u.is_active));
          this.addLine();
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load reference data.')),
      });
  }

  onFinishedGoodChange(): void {
    const item = this.items().find((i) => i.id === this.form.controls.finished_good_item_id.value);
    if (item && !this.form.controls.unit_of_measure_id.value) {
      this.form.controls.unit_of_measure_id.setValue(item.base_unit_of_measure_id);
    }
  }

  addLine(): void {
    this.lines.push(
      this.fb.group({
        component_item_id: ['', [Validators.required]],
        unit_of_measure_id: ['', [Validators.required]],
        quantity_required: [1, [Validators.required, Validators.min(0.0001)]],
        scrap_factor: [0],
        operation_sequence: [this.lines.length + 1],
        is_critical: [false],
      }),
    );
  }

  removeLine(i: number): void {
    this.lines.removeAt(i);
  }

  onComponentChange(g: FormGroup): void {
    const item = this.items().find((i) => i.id === g.value.component_item_id);
    if (item) g.controls['unit_of_measure_id'].setValue(item.base_unit_of_measure_id);
  }

  submit(): void {
    if (this.saving()) return;
    this.localError.set(null);
    if (this.lines.length === 0) {
      this.localError.set('Add at least one component.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.localError.set('Fill in the header and each component.');
      return;
    }
    this.error.set(null);
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api
      .create({
        bom_code: v.bom_code.trim(),
        finished_good_item_id: v.finished_good_item_id,
        unit_of_measure_id: v.unit_of_measure_id,
        quantity: Number(v.quantity),
        version: Number(v.version) || 1,
        is_default: v.is_default,
        effective_date: v.effective_date ?? undefined,
        expiry_date: v.expiry_date ?? undefined,
        notes: v.notes?.trim() || undefined,
        lines: v.lines.map((l: any) => ({
          component_item_id: l.component_item_id,
          unit_of_measure_id: l.unit_of_measure_id,
          quantity_required: Number(l.quantity_required),
          scrap_factor: Number(l.scrap_factor) || 0,
          operation_sequence: Number(l.operation_sequence) || 0,
          is_critical: l.is_critical,
        })),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (created) => this.router.navigate(['/inventory/boms', created.id]),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the BOM.')),
      });
  }

  protected readonly shownError = computed(() => this.error() ?? this.localError());
}
