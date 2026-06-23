import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { apiErrorMessage } from '../../core/auth/api-error';

/**
 * Two-step password reset. Both steps require the workspace key (the API's
 * X-Tenant header). The OTP is currently logged server-side, not emailed.
 */
@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './reset-password.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPassword {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** 'request' = ask for OTP, 'reset' = enter OTP + new password. */
  protected readonly step = signal<'request' | 'reset'>('request');
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  protected readonly requestForm = this.fb.nonNullable.group({
    workspace: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
  });

  protected readonly resetForm = this.fb.nonNullable.group({
    otp: ['', [Validators.required]],
    new_password: ['', [Validators.required, Validators.minLength(8)]],
  });

  requestCode(): void {
    if (this.requestForm.invalid || this.loading()) {
      this.requestForm.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.loading.set(true);
    const { workspace, email } = this.requestForm.getRawValue();

    this.auth.forgotPassword(workspace.trim(), { email }).subscribe({
      next: () => {
        this.loading.set(false);
        this.step.set('reset');
        this.notice.set(`If ${email} exists, a reset code was issued.`);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(err, 'Could not request a reset code.'));
      },
    });
  }

  resetPassword(): void {
    if (this.resetForm.invalid || this.loading()) {
      this.resetForm.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.loading.set(true);
    const { workspace, email } = this.requestForm.getRawValue();
    const { otp, new_password } = this.resetForm.getRawValue();

    this.auth.resetPassword(workspace.trim(), { email, otp: otp.trim(), new_password }).subscribe({
      next: () => this.router.navigate(['/login'], { queryParams: { reset: '1' } }),
      error: (err) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(err, 'Invalid or expired code.'));
      },
    });
  }
}
