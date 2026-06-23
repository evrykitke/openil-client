import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { apiErrorMessage } from '../../core/auth/api-error';

/** Public self-serve company sign-up (POST /onboarding) — auto-logs in on success. */
@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Register {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly currencies = ['USD', 'EUR', 'GBP', 'KES', 'NGN', 'ZAR', 'INR', 'AED'];

  protected readonly form = this.fb.nonNullable.group({
    company_name: ['', [Validators.required]],
    currency_code: ['USD', [Validators.required]],
    country: [''],
    admin_first_name: ['', [Validators.required]],
    admin_last_name: ['', [Validators.required]],
    admin_email: ['', [Validators.required, Validators.email]],
    admin_password: ['', [Validators.required, Validators.minLength(8)]],
  });

  submit(): void {
    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.loading.set(true);

    const value = this.form.getRawValue();
    this.auth
      .onboard({ ...value, country: value.country.trim() || undefined })
      .subscribe({
        next: () => this.router.navigateByUrl('/dashboard'),
        error: (err) => {
          this.loading.set(false);
          this.error.set(apiErrorMessage(err, 'Could not create your account.'));
        },
      });
  }
}
