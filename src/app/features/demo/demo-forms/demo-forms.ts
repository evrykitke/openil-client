import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { finalize } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import { type DemoFormDto, DemoFormsClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { type TableConfigDto } from '../../../core/tables/table-config';
import { TableConfigService } from '../../../core/tables/table-config.service';
import { DataTable } from '../../../shared/tables/data-table/data-table';
import { PageToolbar } from '../../../shared/ui/page-toolbar/page-toolbar';

/** DemoForms list for the current tenant (GET /demo-forms). */
@Component({
  selector: 'app-demo-forms',
  imports: [DataTable, PageToolbar, DialogModule, ConfirmDialogModule, DatePipe],
  providers: [ConfirmationService],
  templateUrl: './demo-forms.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoForms implements OnInit {
  private readonly api = inject(DemoFormsClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly tableConfigs = inject(TableConfigService);

  /** Backend-owned table descriptor (fetched once, cached). */
  protected readonly config = signal<TableConfigDto | null>(null);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<DemoFormDto[]>([]);


  protected readonly selected = signal<DemoFormDto | null>(null);
  protected readonly dialogVisible = signal(false);

  ngOnInit(): void {
    this.tableConfigs.get('demo_forms').subscribe({ next: (c) => this.config.set(c) });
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
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load demo_forms.')),
      });
  }

  onAction(event: { id: string; row: DemoFormDto }): void {
    if (event.id === 'view') {
      this.selected.set(event.row);
      this.dialogVisible.set(true);
    } else if (event.id === 'delete') {
      this.confirmDelete(event.row);
    }
  }

  private confirmDelete(row: DemoFormDto): void {
    this.confirm.confirm({
      header: 'Delete demo_form',
      message: 'Delete this demo_form? This cannot be undone.',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => {
        this.api.delete(row.id).subscribe({
          next: () => this.load(),
          error: (err) => this.error.set(apiErrorMessage(err, 'Could not delete the demo_form.')),
        });
      },
    });
  }
}
