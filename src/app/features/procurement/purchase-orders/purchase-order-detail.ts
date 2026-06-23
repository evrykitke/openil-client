import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { type Observable, forkJoin, finalize } from 'rxjs';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import {
  type PurchaseOrderDto,
  type SupplierDto,
  type UnitOfMeasureDto,
  InventoryUnitsClient,
  ProcurementPurchaseOrdersClient,
  ProcurementSuppliersClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { AppPermissions } from '../../../core/auth/permissions';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/**
 * Purchase-order detail + workflow. A draft can be approved or cancelled; an
 * approved PO can be sent to the supplier; a sent/receiving PO can be closed or
 * received against (linking through to a new goods receipt).
 */
@Component({
  selector: 'app-purchase-order-detail',
  imports: [DatePipe, DecimalPipe, RouterLink, ConfirmDialogModule, Spinner],
  providers: [ConfirmationService],
  templateUrl: './purchase-order-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PurchaseOrderDetail implements OnInit {
  private readonly api = inject(ProcurementPurchaseOrdersClient);
  private readonly unitsApi = inject(InventoryUnitsClient);
  private readonly suppliersApi = inject(ProcurementSuppliersClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly acting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly po = signal<PurchaseOrderDto | null>(null);
  protected readonly units = signal<UnitOfMeasureDto[]>([]);
  protected readonly suppliers = signal<SupplierDto[]>([]);

  private readonly unitMap = computed(() => new Map(this.units().map((u) => [u.id, u.code])));
  private readonly supplierMap = computed(
    () => new Map(this.suppliers().map((s) => [s.id, `${s.code} · ${s.name}`])),
  );

  private readonly canApprove = () =>
    this.auth.hasPermission(AppPermissions.Procurement.PurchaseOrders.Approve);
  private readonly canManage = () =>
    this.auth.hasPermission(AppPermissions.Procurement.PurchaseOrders.Manage);
  private readonly canReceive = () =>
    this.auth.hasPermission(AppPermissions.Procurement.GoodsReceipts.Create);

  protected readonly showApprove = computed(() => this.po()?.status === 'Draft' && this.canApprove());
  protected readonly showSend = computed(() => this.po()?.status === 'Approved' && this.canManage());
  protected readonly showCancel = computed(() => {
    const s = this.po()?.status;
    return !!s && !['Cancelled', 'FinallyClosed', 'FullyReceived'].includes(s) && this.canManage();
  });
  protected readonly showClose = computed(() => {
    const s = this.po()?.status;
    return (
      !!s &&
      ['SentToSupplier', 'Acknowledged', 'PartiallyReceived', 'FullyReceived'].includes(s) &&
      this.canManage()
    );
  });
  protected readonly showReceive = computed(() => {
    const s = this.po()?.status;
    return (
      !!s && ['SentToSupplier', 'Acknowledged', 'PartiallyReceived'].includes(s) && this.canReceive()
    );
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({
      po: this.api.get(this.id()),
      units: this.unitsApi.list(1, 500),
      suppliers: this.suppliersApi.list(1, 500),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ po, units, suppliers }) => {
          this.po.set(po);
          this.units.set(units.data ?? []);
          this.suppliers.set(suppliers.data ?? []);
        },
        error: (err) => this.loadError.set(apiErrorMessage(err, 'Could not load the purchase order.')),
      });
  }

  unitCode(id: string): string {
    return this.unitMap().get(id) ?? '';
  }
  supplierLabel(id: string): string {
    return this.supplierMap().get(id) ?? id;
  }

  approve(): void {
    this.run(() => this.api.approve(this.id()), 'approve');
  }
  send(): void {
    this.run(() => this.api.send(this.id()), 'send');
  }
  confirmClose(): void {
    this.confirm.confirm({
      header: 'Close purchase order',
      message: 'Close this PO to further receiving? Outstanding quantities will not be receivable.',
      acceptLabel: 'Close',
      rejectLabel: 'Keep open',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => this.run(() => this.api.close(this.id()), 'close'),
    });
  }
  confirmCancel(): void {
    this.confirm.confirm({
      header: 'Cancel purchase order',
      message: 'Cancel this purchase order? This cannot be undone.',
      acceptLabel: 'Cancel PO',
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
        error: (err: unknown) => this.error.set(apiErrorMessage(err, `Could not ${label} the purchase order.`)),
      });
  }

  protected statusClass(status: string): string {
    if (['FullyReceived', 'Acknowledged', 'Approved'].includes(status)) return 'text-emerald-600';
    if (status === 'Cancelled') return 'text-danger-600';
    if (['FinallyClosed', 'ClosedForReceiving', 'ClosedForInvoicing'].includes(status)) return 'text-muted';
    if (['Draft', 'PendingApproval'].includes(status)) return 'text-amber-600';
    return 'text-content';
  }
}
