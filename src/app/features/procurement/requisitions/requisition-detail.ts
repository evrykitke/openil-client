import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { type Observable, forkJoin, finalize } from 'rxjs';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import {
  type RequisitionDto,
  type UnitOfMeasureDto,
  InventoryUnitsClient,
  ProcurementRequisitionsClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { AppPermissions } from '../../../core/auth/permissions';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/**
 * Requisition detail + workflow. Shows the document and offers the transitions
 * valid for its current status: a draft can be submitted (routing it through the
 * approval engine) or cancelled; a pending one can be approved/rejected by an
 * authorised user (the manual path used when no approval workflow is configured)
 * or cancelled.
 */
@Component({
  selector: 'app-requisition-detail',
  imports: [DatePipe, DecimalPipe, RouterLink, ConfirmDialogModule, Spinner],
  providers: [ConfirmationService],
  templateUrl: './requisition-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RequisitionDetail implements OnInit {
  private readonly api = inject(ProcurementRequisitionsClient);
  private readonly unitsApi = inject(InventoryUnitsClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly acting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly req = signal<RequisitionDto | null>(null);
  protected readonly units = signal<UnitOfMeasureDto[]>([]);

  private readonly unitMap = computed(
    () => new Map(this.units().map((u) => [u.id, u.code])),
  );

  protected readonly canSubmit = computed(
    () => this.req()?.status === 'Draft' && this.auth.hasPermission(AppPermissions.Procurement.Requisitions.Submit),
  );
  protected readonly canDecide = computed(
    () =>
      this.req()?.status === 'PendingApproval' &&
      this.auth.hasPermission(AppPermissions.Procurement.Requisitions.Approve),
  );
  protected readonly canCancel = computed(() => {
    const s = this.req()?.status;
    return (s === 'Draft' || s === 'PendingApproval') &&
      this.auth.hasPermission(AppPermissions.Procurement.Requisitions.Submit);
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({ req: this.api.get(this.id()), units: this.unitsApi.list(1, 500) })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ req, units }) => {
          this.req.set(req);
          this.units.set(units.data ?? []);
        },
        error: (err) => this.loadError.set(apiErrorMessage(err, 'Could not load the requisition.')),
      });
  }

  unitCode(id: string): string {
    return this.unitMap().get(id) ?? '';
  }

  submit(): void {
    this.run(() => this.api.submit(this.id()), 'submit');
  }

  approve(): void {
    this.run(() => this.api.approve(this.id()), 'approve');
  }

  confirmReject(): void {
    this.confirm.confirm({
      header: 'Reject requisition',
      message: 'Reject this requisition? The requester will need to raise a new one.',
      acceptLabel: 'Reject',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => this.run(() => this.api.reject(this.id()), 'reject'),
    });
  }

  confirmCancel(): void {
    this.confirm.confirm({
      header: 'Cancel requisition',
      message: 'Cancel this requisition? Any open approval request will be withdrawn.',
      acceptLabel: 'Cancel requisition',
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
        error: (err: unknown) => this.error.set(apiErrorMessage(err, `Could not ${label} the requisition.`)),
      });
  }

  protected statusClass(status: string): string {
    switch (status) {
      case 'Approved':
      case 'ConvertedToPO':
        return 'text-emerald-600';
      case 'Rejected':
        return 'text-danger-600';
      case 'Cancelled':
        return 'text-muted';
      case 'PendingApproval':
        return 'text-amber-600';
      default:
        return 'text-content';
    }
  }
}
