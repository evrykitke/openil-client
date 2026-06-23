import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { finalize } from 'rxjs';
import { toDataURL } from 'qrcode';
import {
  Check,
  Lock,
  type LucideIconData,
  LucideAngularModule,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  User,
} from 'lucide-angular';

import { AuthClient, TwoFactorClient, TwoFactorEnrollmentDto } from '../../core/api/service-proxies';
import { AuthService } from '../../core/auth/auth.service';
import { apiErrorMessage } from '../../core/auth/api-error';
import { Spinner } from '../../shared/ui/spinner/spinner';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { ThemeService } from '../../core/services/theme.service';

/** Sections shown in the profile's left-hand nav. Extend as features land. */
export type ProfileSection = 'general' | 'security' | 'preferences';

interface ProfileNavItem {
  id: ProfileSection;
  label: string;
  description: string;
  icon: LucideIconData;
}

/** Mismatch validator: new_password must equal confirm. */
function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const a = group.get('new_password')?.value;
  const b = group.get('confirm')?.value;
  return a && b && a !== b ? { mismatch: true } : null;
}

/**
 * User profile — a two-pane settings shell: a left nav of sections and the
 * active section's content on the right. Built to grow (preferences,
 * notifications, sessions, …); only General + Security exist today.
 */
@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, Spinner, LucideAngularModule],
  templateUrl: './profile.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Profile {
  private readonly fb = inject(FormBuilder);
  private readonly authApi = inject(AuthClient);
  private readonly twoFactorApi = inject(TwoFactorClient);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  protected readonly theme = inject(ThemeService);

  protected readonly user = this.auth.currentUser;
  protected readonly Icons = { Sun, Moon, Check, ShieldCheck };

  protected readonly section = signal<ProfileSection>('general');
  protected readonly nav: readonly ProfileNavItem[] = [
    { id: 'general', label: 'General', description: 'Your account details', icon: User },
    { id: 'security', label: 'Security', description: 'Password & sign-in', icon: Lock },
    { id: 'preferences', label: 'Preferences', description: 'Theme & appearance', icon: SlidersHorizontal },
  ];

  protected readonly saving = signal(false);

  protected readonly form = this.fb.nonNullable.group(
    {
      current_password: ['', [Validators.required]],
      new_password: ['', [Validators.required, Validators.minLength(8)]],
      confirm: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  // --- Two-factor (TOTP) ---------------------------------------------------
  /** Whether 2FA is active for the account (null until loaded). */
  protected readonly twoFactorEnabled = signal<boolean | null>(null);
  /** Active enrollment (secret + QR), shown while setting up. */
  protected readonly enrollment = signal<TwoFactorEnrollmentDto | null>(null);
  /** Data-URL of the QR code for the current enrollment. */
  protected readonly qrDataUrl = signal<string | null>(null);
  protected readonly twoFactorBusy = signal(false);

  protected readonly codeForm = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  constructor() {
    this.loadTwoFactorStatus();
  }

  select(id: ProfileSection): void {
    this.section.set(id);
  }

  private loadTwoFactorStatus(): void {
    this.twoFactorApi.status().subscribe({
      next: (s) => this.twoFactorEnabled.set(s.enabled),
      error: () => this.twoFactorEnabled.set(false),
    });
  }

  /** Begin enrollment: fetch a fresh secret + QR and show the confirm step. */
  startEnrollment(): void {
    if (this.twoFactorBusy()) return;
    this.twoFactorBusy.set(true);
    this.twoFactorApi
      .enroll()
      .pipe(finalize(() => this.twoFactorBusy.set(false)))
      .subscribe({
        next: (e) => {
          this.enrollment.set(e);
          this.codeForm.reset();
          toDataURL(e.otpauthUri, { margin: 1, width: 200 })
            .then((url) => this.qrDataUrl.set(url))
            .catch(() => this.qrDataUrl.set(null));
        },
        error: (err) => this.toast.error(apiErrorMessage(err, 'Could not start setup.')),
      });
  }

  /** Verify the first code, activating 2FA. */
  confirmEnrollment(): void {
    if (this.codeForm.invalid || this.twoFactorBusy()) {
      this.codeForm.markAllAsTouched();
      return;
    }
    this.twoFactorBusy.set(true);
    this.twoFactorApi
      .confirm({ code: this.codeForm.getRawValue().code })
      .pipe(finalize(() => this.twoFactorBusy.set(false)))
      .subscribe({
        next: () => {
          this.toast.success('Two-factor authentication enabled.');
          this.cancelEnrollment();
          this.twoFactorEnabled.set(true);
        },
        error: (err) => this.toast.error(apiErrorMessage(err, 'Invalid code. Try again.')),
      });
  }

  /** Disable 2FA — requires a current authenticator code. */
  disableTwoFactor(): void {
    if (this.codeForm.invalid || this.twoFactorBusy()) {
      this.codeForm.markAllAsTouched();
      return;
    }
    this.twoFactorBusy.set(true);
    this.twoFactorApi
      .disable({ code: this.codeForm.getRawValue().code })
      .pipe(finalize(() => this.twoFactorBusy.set(false)))
      .subscribe({
        next: () => {
          this.toast.success('Two-factor authentication disabled.');
          this.codeForm.reset();
          this.twoFactorEnabled.set(false);
        },
        error: (err) => this.toast.error(apiErrorMessage(err, 'Invalid code. Try again.')),
      });
  }

  cancelEnrollment(): void {
    this.enrollment.set(null);
    this.qrDataUrl.set(null);
    this.codeForm.reset();
  }

  changePassword(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);

    const { current_password, new_password } = this.form.getRawValue();
    this.authApi
      .changePassword({ current_password, new_password })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toast.success('Password changed.');
          this.form.reset();
        },

        error: (err) => this.toast.error(apiErrorMessage(err, 'Could not change password.')),
      });
  }
}
