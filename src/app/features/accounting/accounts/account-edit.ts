import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';

import { type AccountDto, AccountsClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Edit a GL account (PUT /accounts/{id}). System accounts are read-only. */
@Component({
  selector: 'app-account-edit',
  imports: [ReactiveFormsModule, RouterLink, Spinner, SelectModule],
  templateUrl: './account-edit.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountEdit implements OnInit {
  readonly id = input.required<string>();

  private readonly fb = inject(FormBuilder);
  private readonly api = inject(AccountsClient);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly current = signal<AccountDto | null>(null);
  protected readonly parents = signal<AccountDto[]>([]);

  protected readonly parentOptions = computed(() => [
    { label: '— none —', value: '' },
    ...this.parents().map((p) => ({ label: `${p.code} · ${p.name}`, value: p.id })),
  ]);

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    parent_id: [''],
    is_bank_account: [false],
    is_active: [true],
    opening_balance: [0],
  });

  ngOnInit(): void {
    forkJoin({
      account: this.api.get(this.id()),
      accounts: this.api.list(1, 500),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ account, accounts }) => {
          this.current.set(account);
          this.parents.set((accounts.data ?? []).filter((a) => a.id !== account.id));
          this.form.patchValue({
            name: account.name,
            parent_id: account.parent_id ?? '',
            is_bank_account: account.is_bank_account,
            is_active: account.is_active,
            opening_balance:
              account.opening_balance != null ? parseFloat(account.opening_balance as any) : 0,
          });
          if (account.is_system_account) {
            this.form.disable();
          }
        },
        error: (err) => this.loadError.set(apiErrorMessage(err, 'Could not load the account.')),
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
      name: v.name,
      parent_id: v.parent_id || undefined,
      is_bank_account: v.is_bank_account,
      is_active: v.is_active,
      opening_balance: (v.opening_balance ?? 0).toString(),
    };
    this.api
      .update(this.id(), payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/accounting/accounts'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not update the account.')),
      });
  }
}
