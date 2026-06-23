import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import {
  type RequestHeaderDto,
  ApprovalRequestsClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { type TableConfigDto } from '../../../core/tables/table-config';
import { TableConfigService } from '../../../core/tables/table-config.service';
import { DataTable } from '../../../shared/tables/data-table/data-table';
import { FormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';

const STATUS_FILTERS = [
  { label: 'Pending', value: 'Pending' },
  { label: 'Approved', value: 'Approved' },
  { label: 'Rejected', value: 'Rejected' },
  { label: 'Cancelled', value: 'Cancelled' },
  { label: 'All statuses', value: '' },
];

/** Approval inbox (GET /approvals/requests). Defaults to the pending queue. */
@Component({
  selector: 'app-approval-requests',
  imports: [DataTable, FormsModule, SelectModule],
  templateUrl: './requests.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Requests implements OnInit {
  private readonly api = inject(ApprovalRequestsClient);
  private readonly tableConfigs = inject(TableConfigService);
  private readonly router = inject(Router);

  protected readonly config = signal<TableConfigDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<RequestHeaderDto[]>([]);

  protected readonly statusFilters = STATUS_FILTERS;
  protected readonly status = signal<string>('Pending');

  ngOnInit(): void {
    this.tableConfigs.get('approval-requests').subscribe({ next: (c) => this.config.set(c) });
    this.load();
  }

  onStatusChange(value: string): void {
    this.status.set(value);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    const status = this.status() || undefined;
    this.api
      .list(1, 100, status)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (page) => this.rows.set(page.data ?? []),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load approval requests.')),
      });
  }

  onAction(event: { id: string; row: RequestHeaderDto }): void {
    if (event.id === 'view') {
      this.router.navigate(['/approvals/requests', event.row.id]);
    }
  }
}
