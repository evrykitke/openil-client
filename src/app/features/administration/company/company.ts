import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';

import {
  CompanyClient,
  type CompanyDto,
  CurrenciesClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { AppPermissions } from '../../../core/auth/permissions';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { ToastService } from '../../../shared/ui/toast/toast.service';

/** Accepted logo MIME types (jpg/jpeg/png/gif). */
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/gif'];

/** Fallback currency list (incl. KES) used if the accounting registry is not
 * readable by this user. */
const FALLBACK_CURRENCIES: { label: string; value: string }[] = [
  { label: 'KES — Kenyan Shilling', value: 'KES' },
  { label: 'USD — US Dollar', value: 'USD' },
  { label: 'EUR — Euro', value: 'EUR' },
  { label: 'GBP — British Pound', value: 'GBP' },
  { label: 'TZS — Tanzanian Shilling', value: 'TZS' },
  { label: 'UGX — Ugandan Shilling', value: 'UGX' },
  { label: 'NGN — Nigerian Naira', value: 'NGN' },
  { label: 'ZAR — South African Rand', value: 'ZAR' },
];

/**
 * Administration → Company. Edit the tenant's company profile and manage its
 * logo (jpg/jpeg/png/gif). The logo is stored in the tenant database and served
 * via an authed endpoint, fetched here as a blob.
 */
@Component({
  selector: 'app-company',
  imports: [ReactiveFormsModule, Spinner, SelectModule],
  templateUrl: './company.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Company implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(CompanyClient);
  private readonly currenciesApi = inject(CurrenciesClient);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly uploadingLogo = signal(false);
  protected readonly hasLogo = signal(false);
  protected readonly logoUrl = signal<string | null>(null);

  /** Options for the default-currency picker (registry, with static fallback). */
  protected readonly currencyOptions = signal(FALLBACK_CURRENCIES);

  protected readonly canEdit = this.auth.hasPermission(AppPermissions.Administration.Company.Edit);

  protected readonly form = this.fb.nonNullable.group({
    companyName: ['', [Validators.required]],
    legalName: [''],
    currencyCode: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(3)]],
    country: [''],
  });

  ngOnInit(): void {
    this.loadCurrencies();
    this.load();
  }

  /** Populate the picker from the accounting currency registry; keep the static
   * fallback (incl. KES) if the user can't read it. */
  private loadCurrencies(): void {
    this.currenciesApi.list().subscribe({
      next: (rows) => {
        const active = rows.filter((c) => c.is_active);
        if (active.length) {
          this.currencyOptions.set(
            active.map((c) => ({ label: `${c.code} — ${c.name}`, value: c.code })),
          );
        }
      },
      error: () => {
        /* keep fallback */
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    this.api
      .get()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (c) => this.apply(c),
        error: (err) => this.toast.error(apiErrorMessage(err, 'Could not load company profile.')),
      });
  }

  private apply(c: CompanyDto): void {
    // Ensure the currently-saved currency is always selectable.
    if (c.currencyCode && !this.currencyOptions().some((o) => o.value === c.currencyCode)) {
      this.currencyOptions.update((opts) => [
        { label: c.currencyCode, value: c.currencyCode },
        ...opts,
      ]);
    }
    this.form.patchValue({
      companyName: c.companyName,
      legalName: c.legalName ?? '',
      currencyCode: c.currencyCode,
      country: c.country ?? '',
    });
    this.hasLogo.set(c.hasLogo);
    if (c.hasLogo) this.loadLogo();
    else this.setLogoUrl(null);
  }

  private loadLogo(): void {
    this.api.getLogo().subscribe({
      next: (file) => this.setLogoUrl(URL.createObjectURL(file.data)),
      error: () => this.setLogoUrl(null),
    });
  }

  private setLogoUrl(url: string | null): void {
    const prev = this.logoUrl();
    if (prev) URL.revokeObjectURL(prev);
    this.logoUrl.set(url);
  }

  save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api
      .update({
        companyName: v.companyName,
        legalName: v.legalName || undefined,
        currencyCode: v.currencyCode,
        country: v.country || undefined,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (c) => {
          this.apply(c);
          this.toast.success('Company profile saved.');
        },
        error: (err) => this.toast.error(apiErrorMessage(err, 'Could not save company profile.')),
      });
  }

  onLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) {
      this.toast.error('Logo must be a jpg, jpeg, png, or gif image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      this.toast.error('Logo must be 2 MB or smaller.');
      return;
    }
    this.uploadingLogo.set(true);
    this.api
      .uploadLogo(file)
      .pipe(finalize(() => this.uploadingLogo.set(false)))
      .subscribe({
        next: (c) => {
          this.hasLogo.set(c.hasLogo);
          this.loadLogo();
          this.toast.success('Logo updated.');
        },
        error: (err) => console.log(err),
      });
  }

  removeLogo(): void {
    if (this.uploadingLogo()) return;
    this.uploadingLogo.set(true);
    this.api
      .deleteLogo()
      .pipe(finalize(() => this.uploadingLogo.set(false)))
      .subscribe({
        next: (c) => {
          this.hasLogo.set(c.hasLogo);
          this.setLogoUrl(null);
          this.toast.success('Logo removed.');
        },
        error: (err) => this.toast.error(apiErrorMessage(err, 'Could not remove the logo.')),
      });
  }
}
