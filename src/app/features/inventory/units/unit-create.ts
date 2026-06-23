import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { InventoryUnitsClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Create a unit of measure (POST /inventory/units). */
@Component({
  selector: 'app-unit-create',
  imports: [ReactiveFormsModule, RouterLink, Spinner],
  templateUrl: './unit-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UnitCreate {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(InventoryUnitsClient);
  private readonly router = inject(Router);

  protected readonly heading = 'New unit of measure';
  protected readonly editing = false;
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required]],
    name: ['', [Validators.required]],
    description: [''],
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
      .create({ code: v.code.trim(), name: v.name.trim(), description: v.description?.trim() || undefined })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/inventory/units-of-measure'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the unit.')),
      });
  }
}
