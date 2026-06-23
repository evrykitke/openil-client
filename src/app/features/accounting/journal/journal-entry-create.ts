import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';

import {
  type AccountDto,
  AccountsClient,
  CompanyClient,
  type CurrencyDto,
  CurrenciesClient,
  JournalEntriesClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Create and post a balanced manual journal entry (POST /journal-entries). */
@Component({
  selector: 'app-journal-entry-create',
  imports: [ReactiveFormsModule, RouterLink, Spinner, DecimalPipe, SelectModule, DatePickerModule],
  templateUrl: './journal-entry-create.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JournalEntryCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(JournalEntriesClient);
  private readonly accountsApi = inject(AccountsClient);
  private readonly currenciesApi = inject(CurrenciesClient);
  private readonly companyApi = inject(CompanyClient);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly accounts = signal<AccountDto[]>([]);
  protected readonly currencies = signal<CurrencyDto[]>([]);
  protected readonly baseCurrency = signal('');

  /** PrimeNG select option lists. */
  protected readonly accountOptions = computed(() =>
    this.accounts().map((a) => ({ label: `${a.code} · ${a.name}`, value: a.id })),
  );
  protected readonly currencyOptions = computed(() =>
    this.currencies().map((c) => ({ label: `${c.code} — ${c.name}`, value: c.code })),
  );

  protected readonly form = this.fb.nonNullable.group({
    entry_date: [new Date() as Date | null, [Validators.required]],
    description: ['', [Validators.required]],
    lines: this.fb.array<FormGroup>([]),
  });

  get lines(): FormArray<FormGroup> {
    return this.form.controls.lines;
  }

  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  /** Live base-currency totals (re-read from the controls on every form change). */
  protected readonly totals = computed(() => {
    this.formValue();
    return this.computeTotals();
  });

  /** Sum debit/credit in base currency straight from the line controls. */
  private computeTotals(): { debit: number; credit: number; balanced: boolean } {
    let debit = 0;
    let credit = 0;
    for (const g of this.lines.controls) {
      const rate = Number(g.value.exchange_rate) || 0;
      debit += (Number(g.value.debit) || 0) * rate;
      credit += (Number(g.value.credit) || 0) * rate;
    }
    return { debit, credit, balanced: debit > 0 && Math.abs(debit - credit) < 0.000001 };
  }

  ngOnInit(): void {
    forkJoin({
      accounts: this.accountsApi.list(1, 500),
      currencies: this.currenciesApi.list(),
      company: this.companyApi.get(),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ accounts, currencies, company }) => {
          // Only active, postable (leaf) accounts: a parent that owns children is
          // a roll-up node, not something you post against.
          const all = accounts.data ?? [];
          const parentIds = new Set(all.map((a) => a.parent_id).filter(Boolean));
          this.accounts.set(all.filter((a) => a.is_active && !parentIds.has(a.id)));
          this.currencies.set(currencies.filter((c) => c.is_active));
          this.baseCurrency.set(company.currencyCode);
          this.addLine();
          this.addLine();
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load reference data.')),
      });
  }

  addLine(): void {
    this.lines.push(
      this.fb.group({
        account_id: ['', [Validators.required]],
        currency_code: [this.baseCurrency()],
        exchange_rate: [1, [Validators.required, Validators.min(0.000001)]],
        debit: [0],
        credit: [0],
        description: [''],
      }),
    );
  }

  removeLine(i: number): void {
    this.lines.removeAt(i);
  }

  isBase(g: FormGroup): boolean {
    return (g.value.currency_code || this.baseCurrency()) === this.baseCurrency();
  }

  onCurrencyChange(g: FormGroup): void {
    if (this.isBase(g)) {
      g.controls['exchange_rate'].setValue(1);
    }
  }

  submit(): void {
    if (this.saving()) return;
    this.error.set(null);

    // Explicit, user-visible validation (never a silent no-op).
    if (!this.form.controls.entry_date.value) {
      this.error.set('Pick an entry date.');
      return;
    }
    if (!this.form.controls.description.value?.trim()) {
      this.form.markAllAsTouched();
      this.error.set('Enter a description.');
      return;
    }
    if (this.lines.controls.some((g) => !g.value.account_id)) {
      this.form.markAllAsTouched();
      this.error.set('Select an account on every line.');
      return;
    }
    const t = this.computeTotals();
    if (!t.balanced) {
      this.error.set('Entry must balance: total debit must equal total credit and be greater than zero.');
      return;
    }

    this.saving.set(true);
    const v = this.form.getRawValue();
    const payload: any = {
      entry_date: this.toIsoDate(v.entry_date as Date),
      description: v.description,
      lines: v.lines.map((l: any) => ({
        account_id: l.account_id,
        currency_code: l.currency_code || undefined,
        exchange_rate: (Number(l.exchange_rate) || 1).toString(),
        debit: (Number(l.debit) || 0).toString(),
        credit: (Number(l.credit) || 0).toString(),
        description: l.description || undefined,
      })),
    };
    this.api
      .create(payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/accounting/journal-entries'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not post the entry.')),
      });
  }

  /** Local-date `YYYY-MM-DD` (avoids the UTC shift of `toISOString`). */
  private toIsoDate(d: Date): string {
    const pad = (n: number) => `${n}`.padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
}
