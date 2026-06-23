import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { CurrenciesClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Add a currency to the registry (POST /currencies). */
@Component({
  selector: 'app-currency-create',
  imports: [ReactiveFormsModule, RouterLink, Spinner],
  templateUrl: './currency-create.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CurrencyCreate {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(CurrenciesClient);
  private readonly router = inject(Router);

  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(3)]],
    name: ['', [Validators.required]],
    symbol: [''],
    decimal_places: [2, [Validators.min(0), Validators.max(6)]],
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
        code: v.code.toUpperCase(),
        name: v.name,
        symbol: v.symbol,
        decimal_places: v.decimal_places,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/accounting/currencies'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not add the currency.')),
      });
  }
}
