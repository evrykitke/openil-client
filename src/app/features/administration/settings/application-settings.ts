import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

import {
  ApplicationSettingsClient,
  type ApplicationSettingsDto,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { AppPermissions } from '../../../core/auth/permissions';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { ToastService } from '../../../shared/ui/toast/toast.service';

/**
 * Administration → Settings. Tenant-wide application configuration: outbound
 * email (SMTP) and audit-trail policy. The SMTP password is write-only.
 */
@Component({
  selector: 'app-application-settings',
  imports: [ReactiveFormsModule, Spinner],
  templateUrl: './application-settings.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApplicationSettings implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApplicationSettingsClient);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly passwordSet = signal(false);
  protected readonly smtpConfigured = signal(false);

  protected readonly canEdit = this.auth.hasPermission(AppPermissions.Administration.Settings.Edit);

  protected readonly form = this.fb.nonNullable.group({
    smtpEnabled: [false],
    smtpHost: [''],
    smtpPort: [587 as number | null],
    smtpUsername: [''],
    smtpPassword: [''],
    smtpFromEmail: [''],
    smtpFromName: [''],
    smtpUseTls: [true],
    auditEnabled: [false],
    auditRetentionDays: [30, [Validators.required, Validators.min(1)]],
  });

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.api
      .get()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (s) => this.apply(s),
        error: (err) => this.toast.error(apiErrorMessage(err, 'Could not load settings.')),
      });
  }

  private apply(s: ApplicationSettingsDto): void {
    this.passwordSet.set(s.smtpPasswordSet);
    this.smtpConfigured.set(s.smtpConfigured);
    this.form.patchValue({
      smtpEnabled: s.smtpEnabled,
      smtpHost: s.smtpHost ?? '',
      smtpPort: s.smtpPort ?? null,
      smtpUsername: s.smtpUsername ?? '',
      smtpPassword: '',
      smtpFromEmail: s.smtpFromEmail ?? '',
      smtpFromName: s.smtpFromName ?? '',
      smtpUseTls: s.smtpUseTls,
      auditEnabled: s.auditEnabled,
      auditRetentionDays: s.auditRetentionDays,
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
        smtpEnabled: v.smtpEnabled,
        smtpHost: v.smtpHost || undefined,
        smtpPort: v.smtpPort ?? undefined,
        smtpUsername: v.smtpUsername || undefined,
        smtpFromEmail: v.smtpFromEmail || undefined,
        smtpFromName: v.smtpFromName || undefined,
        smtpUseTls: v.smtpUseTls,
        smtpPassword: v.smtpPassword || undefined,
        auditEnabled: v.auditEnabled,
        auditRetentionDays: v.auditRetentionDays,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (s) => {
          this.apply(s);
          this.toast.success('Settings saved.');
        },
        error: (err) => this.toast.error(apiErrorMessage(err, 'Could not save settings.')),
      });
  }
}
