import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { finalize } from 'rxjs';

import { type RoleDto, RolesClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { type ToolbarAction } from '../../../core/tables/table-config';
import { PermissionsViewer } from '../../../shared/permissions/permissions-viewer';
import {
  PermissionsEditor,
  type OverridePayload,
} from '../../../shared/permissions/permissions-editor';
import { PageToolbar } from '../../../shared/ui/page-toolbar/page-toolbar';
import { ModalService } from '../../../shared/ui/modal/modal.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';

interface RoleDraft {
  id: string | null;
  name: string;
  permissions: string[];
}

@Component({
  selector: 'app-roles',
  imports: [PermissionsViewer, PermissionsEditor, PageToolbar],
  templateUrl: './roles.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Roles implements OnInit {
  private readonly api = inject(RolesClient);
  private readonly auth = inject(AuthService);
  private readonly modal = inject(ModalService);
  private readonly toast = inject(ToastService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly roles = signal<RoleDto[]>([]);
  protected readonly catalog = signal<string[]>([]);
  protected readonly expanded = signal<Set<string>>(new Set());

  // Inline create/edit editor state.
  protected readonly editing = signal<RoleDraft | null>(null);
  protected readonly saving = signal(false);
  protected readonly editError = signal<string | null>(null);
  private draftPermissions: string[] = [];

  protected readonly canCreate = this.auth.hasPermission('Pages.Administration.Roles.Create');
  protected readonly canEdit = this.auth.hasPermission('Pages.Administration.Roles.Edit');
  protected readonly canDelete = this.auth.hasPermission('Pages.Administration.Roles.Delete');

  protected readonly toolbarActions: ToolbarAction[] = [
    { id: 'refresh', label: 'Refresh', icon: 'pi pi-refresh', emit: true, severity: 'secondary' },
    ...(this.canCreate
      ? [{ id: 'new', label: 'New role', icon: 'pi pi-plus', emit: true, severity: 'primary' as const }]
      : []),
  ];

  onToolbar(id: string): void {
    if (id === 'refresh') this.load();
    if (id === 'new') this.startCreate();
  }

  ngOnInit(): void {
    this.load();
    this.api.listPermissions().subscribe({ next: (c) => this.catalog.set(c ?? []) });
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (roles) => this.roles.set(roles ?? []),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load roles.')),
      });
  }

  protected isExpanded(id: string): boolean {
    return this.expanded().has(id);
  }

  protected toggleExpand(id: string): void {
    const next = new Set(this.expanded());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.expanded.set(next);
  }

  protected startCreate(): void {
    this.editError.set(null);
    this.draftPermissions = [];
    this.editing.set({ id: null, name: '', permissions: [] });
  }

  protected startEdit(role: RoleDto): void {
    this.editError.set(null);
    this.draftPermissions = [...(role.permissions ?? [])];
    this.editing.set({ id: role.id, name: role.name, permissions: [...(role.permissions ?? [])] });
  }

  protected cancel(): void {
    this.editing.set(null);
  }

  protected onName(name: string): void {
    this.editing.update((d) => (d ? { ...d, name } : d));
  }

  protected onPermissions(payload: OverridePayload): void {
    this.draftPermissions = payload.grants;
  }

  protected save(): void {
    const draft = this.editing();
    if (!draft || this.saving()) return;
    if (!draft.name.trim()) {
      this.editError.set('Role name is required.');
      return;
    }
    this.editError.set(null);
    this.saving.set(true);
    const body = { name: draft.name.trim(), permissions: this.draftPermissions };
    const req = draft.id ? this.api.update(draft.id, body) : this.api.create(body);
    req.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toast.success(draft.id ? 'Role updated.' : 'Role created.');
        this.editing.set(null);
        this.load();
      },
      error: (err) => this.editError.set(apiErrorMessage(err, 'Could not save the role.')),
    });
  }

  protected async remove(role: RoleDto): Promise<void> {
    const ok = await this.modal.confirm({
      title: 'Delete role',
      message: `Delete the “${role.name}” role? Users lose the permissions it grants.`,
      severity: 'danger',
      confirmText: 'Delete',
    });
    if (!ok) return;
    this.api.delete(role.id).subscribe({
      next: () => {
        this.toast.success('Role deleted.');
        this.load();
      },
      error: (err) => this.toast.error(apiErrorMessage(err, 'Could not delete the role.')),
    });
  }
}
