import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { type Observable, forkJoin, finalize } from 'rxjs';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import {
  type ItemDto,
  type StockAdjustmentDto,
  type UnitOfMeasureDto,
  InventoryItemsClient,
  InventoryStockAdjustmentsClient,
  InventoryUnitsClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { AppPermissions } from '../../../core/auth/permissions';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/**
 * Stock-adjustment detail + workflow. A draft can be approved or cancelled; an
 * approved adjustment can be posted, writing each line's variance to the stock
 * ledger and revaluing the item.
 */
@Component({
  selector: 'app-adjustment-detail',
  imports: [DatePipe, DecimalPipe, RouterLink, ConfirmDialogModule, Spinner],
  providers: [ConfirmationService],
  templateUrl: './adjustment-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdjustmentDetail implements OnInit {
  private readonly api = inject(InventoryStockAdjustmentsClient);
  private readonly itemsApi = inject(InventoryItemsClient);
  private readonly unitsApi = inject(InventoryUnitsClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly acting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly adj = signal<StockAdjustmentDto | null>(null);
  protected readonly items = signal<ItemDto[]>([]);
  protected readonly units = signal<UnitOfMeasureDto[]>([]);

  private readonly itemMap = computed(
    () => new Map(this.items().map((i) => [i.id, `${i.item_code} · ${i.name}`])),
  );
  private readonly unitMap = computed(() => new Map(this.units().map((u) => [u.id, u.code])));

  private readonly canAdjust = () => this.auth.hasPermission(AppPermissions.Inventory.Stock.Adjust);
  protected readonly showApprove = computed(() => this.adj()?.status === 'Draft' && this.canAdjust());
  protected readonly showPost = computed(() => this.adj()?.status === 'Approved' && this.canAdjust());
  protected readonly showCancel = computed(() => {
    const s = this.adj()?.status;
    return (s === 'Draft' || s === 'Approved') && this.canAdjust();
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({
      adj: this.api.get(this.id()),
      items: this.itemsApi.list(1, 500),
      units: this.unitsApi.list(1, 500),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ adj, items, units }) => {
          this.adj.set(adj);
          this.items.set(items.data ?? []);
          this.units.set(units.data ?? []);
        },
        error: (err) => this.loadError.set(apiErrorMessage(err, 'Could not load the adjustment.')),
      });
  }

  itemLabel(id: string): string {
    return this.itemMap().get(id) ?? id;
  }
  unitCode(id: string): string {
    return this.unitMap().get(id) ?? '';
  }

  approve(): void {
    this.run(() => this.api.approve(this.id()), 'approve');
  }
  confirmPost(): void {
    this.confirm.confirm({
      header: 'Post adjustment',
      message: 'Post this adjustment? Variances are written to the stock ledger and revalued. This cannot be undone.',
      acceptLabel: 'Post',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-primary p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => this.run(() => this.api.post(this.id()), 'post'),
    });
  }
  confirmCancel(): void {
    this.confirm.confirm({
      header: 'Cancel adjustment',
      message: 'Cancel this adjustment? This cannot be undone.',
      acceptLabel: 'Cancel adjustment',
      rejectLabel: 'Keep',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => this.run(() => this.api.cancel(this.id()), 'cancel'),
    });
  }

  private run(call: () => Observable<unknown>, label: string): void {
    if (this.acting()) return;
    this.error.set(null);
    this.acting.set(true);
    call()
      .pipe(finalize(() => this.acting.set(false)))
      .subscribe({
        next: () => this.load(),
        error: (err: unknown) => this.error.set(apiErrorMessage(err, `Could not ${label} the adjustment.`)),
      });
  }

  protected statusClass(status: string): string {
    switch (status) {
      case 'Posted':
      case 'Approved':
        return 'text-emerald-600';
      case 'Cancelled':
        return 'text-danger-600';
      default:
        return 'text-amber-600';
    }
  }
}
