import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { InputOtpModule } from 'primeng/inputotp';

import { AuthService } from '../../core/auth/auth.service';
import { apiErrorMessage } from '../../core/auth/api-error';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, InputOtpModule],
  templateUrl: './login.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  /** When set, the password step succeeded and a TOTP code is required. */
  protected readonly twoFactorToken = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
    tenant: [''],
  });

  protected readonly codeForm = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  submit(): void {
    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.loading.set(true);

    const { email, password, tenant } = this.form.getRawValue();
    this.auth.login({ email, password }, tenant.trim() || undefined).subscribe({
      next: (res) => {
        if (res.requires_two_factor) {
          this.twoFactorToken.set(res.two_factor_token ?? '');
          this.loading.set(false);
          return;
        }
        this.goToApp();
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(err, 'Invalid email or password.'));
      },
    });
  }

  /** Auto-verify once all six digits have been entered. */
  onCodeChange(event: { value?: string | null }): void {
    if ((event.value ?? '').length === 6 && !this.loading()) {
      this.submitCode();
    }
  }

  submitCode(): void {
    const token = this.twoFactorToken();
    if (!token || this.codeForm.invalid || this.loading()) {
      this.codeForm.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.loading.set(true);

    const email = this.form.getRawValue().email;
    this.auth.verifyTwoFactor(token, this.codeForm.getRawValue().code, email).subscribe({
      next: () => this.goToApp(),
      error: (err) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(err, 'Invalid authentication code.'));
      },
    });
  }

  /** Abandon the 2FA step and return to the password form. */
  cancelTwoFactor(): void {
    this.twoFactorToken.set(null);
    this.codeForm.reset();
    this.error.set(null);
  }

  private goToApp(): void {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/dashboard';
    this.router.navigateByUrl(returnUrl);
  }
}
