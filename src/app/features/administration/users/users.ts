import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  signal,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { finalize } from 'rxjs';

import { type UserDto as UserRow, UsersClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { type TableConfigDto } from '../../../core/tables/table-config';
import { TableConfigService } from '../../../core/tables/table-config.service';
import { DataTable } from '../../../shared/tables/data-table/data-table';
import { PageToolbar } from '../../../shared/ui/page-toolbar/page-toolbar';
import { ModalService } from '../../../shared/ui/modal/modal.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';

@Component({
  selector: 'app-users',
  imports: [DataTable, PageToolbar, DatePipe],
  templateUrl: './users.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Users implements OnInit {
  private readonly api = inject(UsersClient);
  private readonly modal = inject(ModalService);
  private readonly toast = inject(ToastService);
  private readonly tableConfigs = inject(TableConfigService);

  /** Backend-owned table descriptor (fetched once, cached). */
  protected readonly config = signal<TableConfigDto | null>(null);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly users = signal<UserRow[]>([]);

  /** Detail panel template, opened as a side sheet on the `view` row action. */
  private readonly detailsTpl = viewChild.required<TemplateRef<unknown>>('detailsTpl');

  ngOnInit(): void {
    this.tableConfigs.get('users').subscribe({ next: (c) => this.config.set(c) });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list(1, 100)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (page) => this.users.set(page.data ?? []),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load users.')),
      });
  }

  onAction(event: { id: string; row: UserRow }): void {
    if (event.id === 'view') {
      this.modal.openSheet(this.detailsTpl(), { title: 'User details', data: event.row });
    } else if (event.id === 'delete') {
      this.confirmDelete(event.row);
    }
  }

  private async confirmDelete(user: UserRow): Promise<void> {
    const ok = await this.modal.confirm({
      title: 'Delete user',
      message: `Delete ${user.full_name}? This cannot be undone.`,
      confirmText: 'Delete',
      severity: 'danger',
    });
    if (!ok) return;
    this.api.delete(user.id).subscribe({
      next: () => {
        this.toast.success('User deleted.');
        this.load();
      },
      error: (err) => this.toast.error(apiErrorMessage(err, 'Could not delete the user.')),
    });
  }
}
