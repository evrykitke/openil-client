import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

import {
  SecuritySettingsClient,
  type SecuritySettingsDto,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { AppPermissions } from '../../../core/auth/permissions';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { ToastService } from '../../../shared/ui/toast/toast.service';

type SecurityTab = 'password' | 'lockout' | 'twoFactor';

/**
 * Administration → Security. A tabbed policy editor: password rules, login
 * lockout, and the two-factor requirement (gated on SMTP being configured).
 */
@Component({
  selector: 'app-security-settings',
  imports: [ReactiveFormsModule, Spinner],
  templateUrl: './security-settings.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SecuritySettings implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(SecuritySettingsClient);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly emailConfigured = signal(false);
  protected readonly tab = signal<SecurityTab>('password');

  protected readonly canEdit = this.auth.hasPermission(AppPermissions.Administration.Security.Edit);

  protected readonly tabs: readonly { id: SecurityTab; label: string }[] = [
    { id: 'password', label: 'Password policy' },
    { id: 'lockout', label: 'Login & lockout' },
    { id: 'twoFactor', label: 'Two-factor' },
  ];

  protected readonly form = this.fb.nonNullable.group({
    passwordMinLength: [12, [Validators.required, Validators.min(8), Validators.max(128)]],
    passwordRequireUppercase: [true],
    passwordRequireLowercase: [true],
    passwordRequireNumber: [true],
    passwordRequireSpecial: [true],
    passwordBlockCommon: [true],
    maxLoginAttempts: [5, [Validators.required, Validators.min(1)]],
    lockoutMinutes: [15, [Validators.required, Validators.min(1)]],
    twoFactorRequired: [false],
  });

  ngOnInit(): void {
    this.load();
  }

  protected select(tab: SecurityTab): void {
    this.tab.set(tab);
  }

  private load(): void {
    this.loading.set(true);
    this.api
      .get()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (s) => this.apply(s),
        error: (err) => this.toast.error(apiErrorMessage(err, 'Could not load security settings.')),
      });
  }

  private apply(s: SecuritySettingsDto): void {
    this.emailConfigured.set(s.emailConfigured);
    this.form.patchValue({
      passwordMinLength: s.passwordMinLength,
      passwordRequireUppercase: s.passwordRequireUppercase,
      passwordRequireLowercase: s.passwordRequireLowercase,
      passwordRequireNumber: s.passwordRequireNumber,
      passwordRequireSpecial: s.passwordRequireSpecial,
      passwordBlockCommon: s.passwordBlockCommon,
      maxLoginAttempts: s.maxLoginAttempts,
      lockoutMinutes: s.lockoutMinutes,
      twoFactorRequired: s.twoFactorRequired,
    });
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
        passwordMinLength: v.passwordMinLength,
        passwordRequireUppercase: v.passwordRequireUppercase,
        passwordRequireLowercase: v.passwordRequireLowercase,
        passwordRequireNumber: v.passwordRequireNumber,
        passwordRequireSpecial: v.passwordRequireSpecial,
        passwordBlockCommon: v.passwordBlockCommon,
        maxLoginAttempts: v.maxLoginAttempts,
        lockoutMinutes: v.lockoutMinutes,
        twoFactorRequired: v.twoFactorRequired && this.emailConfigured(),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (s) => {
          this.apply(s);
          this.toast.success('Security settings saved.');
        },
        error: (err) => this.toast.error(apiErrorMessage(err, 'Could not save security settings.')),
      });
  }
}
