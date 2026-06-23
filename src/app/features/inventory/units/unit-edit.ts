import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { InventoryUnitsClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Edit a unit of measure (PUT /inventory/units/{id}). */
@Component({
  selector: 'app-unit-edit',
  imports: [ReactiveFormsModule, RouterLink, Spinner],
  templateUrl: './unit-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UnitEdit implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(InventoryUnitsClient);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly heading = 'Edit unit of measure';
  protected readonly editing = true;
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    code: [{ value: '', disabled: true }],
    name: ['', [Validators.required]],
    description: [''],
    is_active: [true],
  });

  ngOnInit(): void {
    this.api
      .get(this.id())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (u) =>
          this.form.patchValue({
            code: u.code,
            name: u.name,
            description: u.description ?? '',
            is_active: u.is_active,
          }),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load the unit.')),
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
        description: v.description?.trim() || undefined,
        is_active: v.is_active,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/inventory/units-of-measure'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not update the unit.')),
      });
  }
}
