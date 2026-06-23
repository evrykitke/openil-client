import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { type CurrencyDto, CurrenciesClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Edit a currency (PUT /currencies/{id}). */
@Component({
  selector: 'app-currency-edit',
  imports: [ReactiveFormsModule, RouterLink, Spinner],
  templateUrl: './currency-edit.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CurrencyEdit implements OnInit {
  readonly id = input.required<string>();

  private readonly fb = inject(FormBuilder);
  private readonly api = inject(CurrenciesClient);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly current = signal<CurrencyDto | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    symbol: [''],
    decimal_places: [2, [Validators.min(0), Validators.max(6)]],
    is_active: [true],
  });

  ngOnInit(): void {
    this.api
      .get(this.id())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (c) => {
          this.current.set(c);
          this.form.patchValue({
            name: c.name,
            symbol: c.symbol,
            decimal_places: c.decimal_places,
            is_active: c.is_active,
          });
        },
        error: (err) => this.loadError.set(apiErrorMessage(err, 'Could not load the currency.')),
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
        name: v.name,
        symbol: v.symbol,
        decimal_places: v.decimal_places,
        is_active: v.is_active,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/accounting/currencies'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not update the currency.')),
      });
  }
}
