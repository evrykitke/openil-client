import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { TabsModule } from 'primeng/tabs';
import { MultiSelectModule } from 'primeng/multiselect';

import {
  RolesClient,
  UsersClient,
  type RoleDto,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import {
  PermissionsEditor,
  type OverridePayload,
} from '../../../shared/permissions/permissions-editor';
import { AuditHistory } from '../../../shared/audit/audit-history';

/** Edit a user: profile, roles & granular permissions, and change history. */
@Component({
  selector: 'app-user-edit',
  imports: [
    ReactiveFormsModule,
    FormsModule,
    RouterLink,
    Spinner,
    TabsModule,
    MultiSelectModule,
    PermissionsEditor,
    AuditHistory,
  ],
  templateUrl: './user-edit.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserEdit implements OnInit {
  /** Route param `:id` (via component input binding). */
  readonly id = input.required<string>();

  private readonly fb = inject(FormBuilder);
  private readonly api = inject(UsersClient);
  private readonly roles = inject(RolesClient);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly email = signal('');

  protected readonly form = this.fb.nonNullable.group({
    first_name: ['', [Validators.required]],
    last_name: ['', [Validators.required]],
    username: ['', [Validators.required]],
    is_active: [true],
  });

  // --- Roles & permissions tab state ---
  protected readonly allRoles = signal<RoleDto[]>([]);
  protected readonly catalog = signal<string[]>([]);
  protected readonly selectedRoleIds = signal<string[]>([]);
  protected readonly initialGrants = signal<string[]>([]);
  protected readonly initialDenies = signal<string[]>([]);
  protected readonly permLoading = signal(true);
  protected readonly permSaving = signal(false);
  protected readonly permError = signal<string | null>(null);

  /** Pending override edits from the permissions editor. */
  private overrides: OverridePayload = { grants: [], denies: [] };

  /** Permissions inherited from the currently-selected roles. */
  protected readonly roleGranted = computed<string[]>(() => {
    const selected = new Set(this.selectedRoleIds());
    const perms = new Set<string>();
    for (const r of this.allRoles()) {
      if (selected.has(r.id)) for (const p of r.permissions ?? []) perms.add(p);
    }
    return [...perms];
  });

  ngOnInit(): void {
    // Profile + the roles/permissions picture load in parallel.
    this.api
      .get(this.id())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (u) => {
          this.email.set(u.email);
          this.form.patchValue({
            first_name: u.first_name,
            last_name: u.last_name,
            username: u.username,
            is_active: u.is_active,
          });
        },
        error: (err) => this.loadError.set(apiErrorMessage(err, 'Could not load the user.')),
      });

    forkJoin({
      roles: this.roles.list(),
      catalog: this.roles.listPermissions(),
      perms: this.roles.getUserPermissions(this.id()),
    })
      .pipe(finalize(() => this.permLoading.set(false)))
      .subscribe({
        next: ({ roles, catalog, perms }) => {
          this.allRoles.set(roles ?? []);
          this.catalog.set(catalog ?? []);
          this.selectedRoleIds.set((perms.roles ?? []).map((r) => r.id));
          this.initialGrants.set(
            (perms.overrides ?? []).filter((o) => o.effect === 'grant').map((o) => o.permission),
          );
          this.initialDenies.set(
            (perms.overrides ?? []).filter((o) => o.effect === 'deny').map((o) => o.permission),
          );
          this.overrides = { grants: this.initialGrants(), denies: this.initialDenies() };
        },
        error: (err) =>
          this.permError.set(apiErrorMessage(err, 'Could not load roles & permissions.')),
      });
  }

  submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.saving.set(true);
    this.api
      .update(this.id(), this.form.getRawValue())
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.toast.success('Profile updated.'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not update the user.')),
      });
  }

  protected onOverridesChanged(payload: OverridePayload): void {
    this.overrides = payload;
  }

  protected savePermissions(): void {
    if (this.permSaving()) return;
    this.permError.set(null);
    this.permSaving.set(true);
    this.roles
      .assignUserRoles(this.id(), { role_ids: this.selectedRoleIds() })
      .subscribe({
        next: () => {
          this.roles
            .setUserPermissions(this.id(), {
              grants: this.overrides.grants,
              denies: this.overrides.denies,
            })
            .pipe(finalize(() => this.permSaving.set(false)))
            .subscribe({
              next: () => this.toast.success('Roles & permissions saved.'),
              error: (err) =>
                this.permError.set(apiErrorMessage(err, 'Could not save permissions.')),
            });
        },
        error: (err) => {
          this.permSaving.set(false);
          this.permError.set(apiErrorMessage(err, 'Could not save roles.'));
        },
      });
  }
}
