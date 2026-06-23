import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';

import {
  type SaveWorkflowRequest,
  type UserDto,
  ApprovalWorkflowsClient,
  RolesClient,
  UsersClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { WorkflowForm } from './workflow-form';

/** Create an approval workflow (POST /approvals/workflows). */
@Component({
  selector: 'app-workflow-create',
  imports: [WorkflowForm, Spinner],
  templateUrl: './workflow-create.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkflowCreate implements OnInit {
  private readonly api = inject(ApprovalWorkflowsClient);
  private readonly rolesApi = inject(RolesClient);
  private readonly usersApi = inject(UsersClient);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly permissions = signal<string[]>([]);
  protected readonly users = signal<UserDto[]>([]);

  ngOnInit(): void {
    forkJoin({
      permissions: this.rolesApi.listPermissions(),
      users: this.usersApi.list(1, 500),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ permissions, users }) => {
          this.permissions.set(permissions ?? []);
          this.users.set(users.data ?? []);
        },
        error: (err) => this.loadError.set(apiErrorMessage(err, 'Could not load reference data.')),
      });
  }

  onSave(payload: SaveWorkflowRequest): void {
    if (this.saving()) return;
    this.error.set(null);
    this.saving.set(true);
    this.api
      .create(payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/approvals/workflows'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the workflow.')),
      });
  }
}
