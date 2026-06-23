import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';

import {
  type AccountDto,
  AccountsClient,
  type CurrencyDto,
  CurrenciesClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

const ACCOUNT_TYPES = ['asset', 'liability', 'equity', 'revenue', 'expense'];

/** Create a GL account (POST /accounts). */
@Component({
  selector: 'app-account-create',
  imports: [ReactiveFormsModule, RouterLink, Spinner, SelectModule],
  templateUrl: './account-create.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(AccountsClient);
  private readonly currenciesApi = inject(CurrenciesClient);
  private readonly router = inject(Router);

  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly currencies = signal<CurrencyDto[]>([]);
  protected readonly parents = signal<AccountDto[]>([]);

  protected readonly accountTypeOptions = ACCOUNT_TYPES.map((t) => ({ label: t, value: t }));
  protected readonly parentOptions = computed(() => [
    { label: '— none —', value: '' },
    ...this.parents().map((p) => ({ label: `${p.code} · ${p.name}`, value: p.id })),
  ]);
  protected readonly currencyOptions = computed(() =>
    this.currencies().map((c) => ({ label: `${c.code} — ${c.name}`, value: c.code })),
  );

  protected readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required]],
    name: ['', [Validators.required]],
    account_type: ['asset', [Validators.required]],
    parent_id: [''],
    currency_code: ['', [Validators.required]],
    is_bank_account: [false],
    opening_balance: [0],
  });

  ngOnInit(): void {
    forkJoin({
      currencies: this.currenciesApi.list(),
      accounts: this.api.list(1, 500),
    }).subscribe({
      next: ({ currencies, accounts }) => {
        const active = currencies.filter((c) => c.is_active);
        this.currencies.set(active);
        this.parents.set(accounts.data ?? []);
        // Default to the first currency (registry is seeded base-first).
        if (active.length && !this.form.controls.currency_code.value) {
          this.form.controls.currency_code.setValue(active[0].code);
        }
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
    const payload: any = {
      code: v.code,
      name: v.name,
      account_type: v.account_type,
      parent_id: v.parent_id || undefined,
      currency_code: v.currency_code,
      is_bank_account: v.is_bank_account,
      opening_balance: (v.opening_balance ?? 0).toString(),
    };
    this.api
      .create(payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/accounting/accounts'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the account.')),
      });
  }
}
