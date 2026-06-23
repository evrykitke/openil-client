import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import {
  type ItemCategoryDto,
  type ItemDto,
  InventoryCategoriesClient,
  InventoryItemsClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { type TableConfigDto } from '../../../core/tables/table-config';
import { TableConfigService } from '../../../core/tables/table-config.service';
import { DataTable } from '../../../shared/tables/data-table/data-table';
import { PageToolbar } from '../../../shared/ui/page-toolbar/page-toolbar';

/** Item master list (GET /inventory/items). */
@Component({
  selector: 'app-inventory-items',
  imports: [DataTable, PageToolbar, ConfirmDialogModule],
  providers: [ConfirmationService],
  templateUrl: './items.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Items implements OnInit {
  private readonly api = inject(InventoryItemsClient);
  private readonly categoriesApi = inject(InventoryCategoriesClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly tableConfigs = inject(TableConfigService);
  private readonly router = inject(Router);

  protected readonly config = signal<TableConfigDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<ItemDto[]>([]);
  protected readonly categories = signal<ItemCategoryDto[]>([]);

  protected readonly lookups = computed(() => ({
    category_id: new Map(this.categories().map((c) => [c.id, c.name])),
  }));

  ngOnInit(): void {
    this.tableConfigs.get('items').subscribe({ next: (c) => this.config.set(c) });
    this.categoriesApi.list(1, 500).subscribe({ next: (p) => this.categories.set(p.data ?? []) });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list(1, 200)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (page) => this.rows.set(page.data ?? []),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load items.')),
      });
  }

  onAction(event: { id: string; row: ItemDto }): void {
    if (event.id === 'view') {
      this.router.navigate(['/inventory/items', event.row.id, 'edit']);
    } else if (event.id === 'delete') {
      this.confirmDelete(event.row);
    }
  }

  private confirmDelete(row: ItemDto): void {
    this.confirm.confirm({
      header: 'Delete item',
      message: `Delete “${row.item_code} · ${row.name}”? Documents and stock referencing it will be affected.`,
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => {
        this.api.delete(row.id).subscribe({
          next: () => this.load(),
          error: (err) => this.error.set(apiErrorMessage(err, 'Could not delete the item.')),
        });
      },
    });
  }
}
