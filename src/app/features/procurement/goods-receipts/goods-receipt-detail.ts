import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { type Observable, forkJoin, finalize } from 'rxjs';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import {
  type GoodsReceiptDto,
  type ItemDto,
  type UnitOfMeasureDto,
  InventoryItemsClient,
  InventoryUnitsClient,
  ProcurementGoodsReceiptsClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { AppPermissions } from '../../../core/auth/permissions';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/**
 * Goods-receipt detail + workflow. A draft can be approved or cancelled; an
 * approved receipt can be posted — moving stock into the warehouse and valuing
 * it into the General Ledger — or cancelled.
 */
@Component({
  selector: 'app-goods-receipt-detail',
  imports: [DatePipe, DecimalPipe, RouterLink, ConfirmDialogModule, Spinner],
  providers: [ConfirmationService],
  templateUrl: './goods-receipt-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GoodsReceiptDetail implements OnInit {
  private readonly api = inject(ProcurementGoodsReceiptsClient);
  private readonly itemsApi = inject(InventoryItemsClient);
  private readonly unitsApi = inject(InventoryUnitsClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly acting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly grn = signal<GoodsReceiptDto | null>(null);
  protected readonly items = signal<ItemDto[]>([]);
  protected readonly units = signal<UnitOfMeasureDto[]>([]);

  private readonly itemMap = computed(
    () => new Map(this.items().map((i) => [i.id, `${i.item_code} · ${i.name}`])),
  );
  private readonly unitMap = computed(() => new Map(this.units().map((u) => [u.id, u.code])));

  protected readonly showApprove = computed(
    () => this.grn()?.status === 'Draft' && this.auth.hasPermission(AppPermissions.Procurement.GoodsReceipts.Approve),
  );
  protected readonly showPost = computed(
    () => this.grn()?.status === 'Approved' && this.auth.hasPermission(AppPermissions.Procurement.GoodsReceipts.Post),
  );
  protected readonly showCancel = computed(() => {
    const s = this.grn()?.status;
    return (s === 'Draft' || s === 'Approved') &&
      this.auth.hasPermission(AppPermissions.Procurement.GoodsReceipts.Approve);
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({
      grn: this.api.get(this.id()),
      items: this.itemsApi.list(1, 500),
      units: this.unitsApi.list(1, 500),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ grn, items, units }) => {
          this.grn.set(grn);
          this.items.set(items.data ?? []);
          this.units.set(units.data ?? []);
        },
        error: (err) => this.loadError.set(apiErrorMessage(err, 'Could not load the goods receipt.')),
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
      header: 'Post goods receipt',
      message: 'Post this receipt? Accepted quantities move into stock and are valued into the ledger. This cannot be undone.',
      acceptLabel: 'Post',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-primary p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => this.run(() => this.api.post(this.id()), 'post'),
    });
  }
  confirmCancel(): void {
    this.confirm.confirm({
      header: 'Cancel goods receipt',
      message: 'Cancel this goods receipt? This cannot be undone.',
      acceptLabel: 'Cancel GRN',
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
        error: (err: unknown) => this.error.set(apiErrorMessage(err, `Could not ${label} the goods receipt.`)),
      });
  }

  protected statusClass(status: string): string {
    switch (status) {
      case 'Posted':
        return 'text-emerald-600';
      case 'Cancelled':
        return 'text-danger-600';
      case 'Approved':
        return 'text-emerald-600';
      default:
        return 'text-amber-600';
    }
  }
}
