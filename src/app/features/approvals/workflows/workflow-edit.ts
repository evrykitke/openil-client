import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';

import {
  type SaveWorkflowRequest,
  type UserDto,
  type WorkflowDto,
  ApprovalWorkflowsClient,
  RolesClient,
  UsersClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { WorkflowForm } from './workflow-form';

/** Edit an approval workflow (PUT /approvals/workflows/{id}). */
@Component({
  selector: 'app-workflow-edit',
  imports: [WorkflowForm, Spinner],
  templateUrl: './workflow-edit.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkflowEdit implements OnInit {
  private readonly api = inject(ApprovalWorkflowsClient);
  private readonly rolesApi = inject(RolesClient);
  private readonly usersApi = inject(UsersClient);
  private readonly router = inject(Router);

  /** Route param `:id`, bound via withComponentInputBinding(). */
  readonly id = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly workflow = signal<WorkflowDto | null>(null);
  protected readonly permissions = signal<string[]>([]);
  protected readonly users = signal<UserDto[]>([]);

  ngOnInit(): void {
    forkJoin({
      workflow: this.api.get(this.id()),
      permissions: this.rolesApi.listPermissions(),
      users: this.usersApi.list(1, 500),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ workflow, permissions, users }) => {
          this.workflow.set(workflow);
          this.permissions.set(permissions ?? []);
          this.users.set(users.data ?? []);
        },
        error: (err) => this.loadError.set(apiErrorMessage(err, 'Could not load the workflow.')),
      });
  }

  onSave(payload: SaveWorkflowRequest): void {
    if (this.saving()) return;
    this.error.set(null);
    this.saving.set(true);
    this.api
      .update(this.id(), payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/approvals/workflows'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not update the workflow.')),
      });
  }
}
