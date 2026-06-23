import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { type Observable, finalize } from 'rxjs';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import {
  type SupplierInvoiceDto,
  ProcurementSupplierInvoicesClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { AppPermissions } from '../../../core/auth/permissions';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/**
 * Supplier-invoice detail + 3-way matching workflow. A draft is received, then
 * matched against its PO and goods receipts; the match result (and any variance
 * exception) is shown. A clean match can be approved for payment; a problematic
 * one can be disputed.
 */
@Component({
  selector: 'app-invoice-detail',
  imports: [DatePipe, DecimalPipe, RouterLink, ConfirmDialogModule, Spinner],
  providers: [ConfirmationService],
  templateUrl: './invoice-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoiceDetail implements OnInit {
  private readonly api = inject(ProcurementSupplierInvoicesClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly acting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly inv = signal<SupplierInvoiceDto | null>(null);

  private readonly canMatch = () => this.auth.hasPermission(AppPermissions.Procurement.Invoices.Match);
  private readonly canApprove = () => this.auth.hasPermission(AppPermissions.Procurement.Invoices.Approve);
  private readonly canCreate = () => this.auth.hasPermission(AppPermissions.Procurement.Invoices.Create);

  protected readonly showReceive = computed(() => this.inv()?.status === 'Draft' && this.canCreate());
  protected readonly showMatch = computed(() => this.inv()?.status === 'Received' && this.canMatch());
  protected readonly showApprove = computed(
    () => this.inv()?.status === 'Matched' && this.canApprove(),
  );
  protected readonly showDispute = computed(() => {
    const s = this.inv()?.status;
    return (s === 'Received' || s === 'Matched') && this.canMatch();
  });
  protected readonly showCancel = computed(() => {
    const s = this.inv()?.status;
    return !!s && !['Paid', 'Cancelled', 'Rejected', 'ApprovedForPayment'].includes(s) && this.canCreate();
  });

  /** A match status worth flagging in red. */
  protected readonly matchProblem = computed(() => {
    const m = this.inv()?.match_status;
    return (
      !!m &&
      ['Exception', 'PriceVariance', 'QuantityVariance', 'ItemMismatch', 'MissingGRN', 'DuplicateInvoice', 'Unmatched'].includes(
        m,
      )
    );
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.api
      .get(this.id())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (inv) => this.inv.set(inv),
        error: (err) => this.loadError.set(apiErrorMessage(err, 'Could not load the invoice.')),
      });
  }

  receive(): void {
    this.run(() => this.api.receive(this.id()), 'receive');
  }
  match(): void {
    this.run(() => this.api.match(this.id()), 'match');
  }
  approve(): void {
    this.run(() => this.api.approve(this.id()), 'approve');
  }
  confirmDispute(): void {
    this.confirm.confirm({
      header: 'Dispute invoice',
      message: 'Flag this invoice as disputed? It will be held out of the payment run.',
      acceptLabel: 'Dispute',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => this.run(() => this.api.dispute(this.id()), 'dispute'),
    });
  }
  confirmCancel(): void {
    this.confirm.confirm({
      header: 'Cancel invoice',
      message: 'Cancel this invoice? This cannot be undone.',
      acceptLabel: 'Cancel invoice',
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
        error: (err: unknown) => this.error.set(apiErrorMessage(err, `Could not ${label} the invoice.`)),
      });
  }

  protected statusClass(status: string): string {
    if (['ApprovedForPayment', 'Paid', 'Matched'].includes(status)) return 'text-emerald-600';
    if (['Rejected', 'Cancelled', 'Disputed'].includes(status)) return 'text-danger-600';
    if (status === 'Draft') return 'text-amber-600';
    return 'text-content';
  }
}
