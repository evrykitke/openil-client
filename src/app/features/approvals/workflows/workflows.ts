import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import {
  type WorkflowHeaderDto,
  ApprovalWorkflowsClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { type TableConfigDto } from '../../../core/tables/table-config';
import { TableConfigService } from '../../../core/tables/table-config.service';
import { DataTable } from '../../../shared/tables/data-table/data-table';
import { PageToolbar } from '../../../shared/ui/page-toolbar/page-toolbar';

/** Approval-workflow configuration list (GET /approvals/workflows). */
@Component({
  selector: 'app-approval-workflows',
  imports: [DataTable, PageToolbar, ConfirmDialogModule],
  providers: [ConfirmationService],
  templateUrl: './workflows.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Workflows implements OnInit {
  private readonly api = inject(ApprovalWorkflowsClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly tableConfigs = inject(TableConfigService);
  private readonly router = inject(Router);

  protected readonly config = signal<TableConfigDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<WorkflowHeaderDto[]>([]);

  ngOnInit(): void {
    this.tableConfigs.get('approval-workflows').subscribe({ next: (c) => this.config.set(c) });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list(1, 100)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (page) => this.rows.set(page.data ?? []),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load workflows.')),
      });
  }

  onAction(event: { id: string; row: WorkflowHeaderDto }): void {
    if (event.id === 'edit') {
      this.router.navigate(['/approvals/workflows', event.row.id, 'edit']);
    } else if (event.id === 'delete') {
      this.confirmDelete(event.row);
    }
  }

  private confirmDelete(row: WorkflowHeaderDto): void {
    this.confirm.confirm({
      header: 'Delete workflow',
      message: `Delete the workflow “${row.name}”? In-flight approval requests already created from it are unaffected.`,
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => {
        this.api.delete(row.id).subscribe({
          next: () => this.load(),
          error: (err) => this.error.set(apiErrorMessage(err, 'Could not delete the workflow.')),
        });
      },
    });
  }
}
