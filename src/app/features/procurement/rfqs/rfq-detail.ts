import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { type Observable, forkJoin, finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

import {
  type ItemDto,
  type RfqDetailDto,
  type RfqQuoteDto,
  type SupplierDto,
  type UnitOfMeasureDto,
  InventoryItemsClient,
  InventoryUnitsClient,
  ProcurementRfqsClient,
  ProcurementSuppliersClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { AppPermissions } from '../../../core/auth/permissions';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/**
 * RFQ detail + workflow. Send a draft to invited suppliers, capture the quotes
 * they return, then award the winning quote (which seeds a purchase order) and
 * close the RFQ.
 */
@Component({
  selector: 'app-rfq-detail',
  imports: [DatePipe, DecimalPipe, ReactiveFormsModule, RouterLink, SelectModule, ConfirmDialogModule, Spinner],
  providers: [ConfirmationService],
  templateUrl: './rfq-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RfqDetail implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ProcurementRfqsClient);
  private readonly itemsApi = inject(InventoryItemsClient);
  private readonly unitsApi = inject(InventoryUnitsClient);
  private readonly suppliersApi = inject(ProcurementSuppliersClient);
  private readonly confirm = inject(ConfirmationService);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly acting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly rfq = signal<RfqDetailDto | null>(null);
  protected readonly items = signal<ItemDto[]>([]);
  protected readonly units = signal<UnitOfMeasureDto[]>([]);
  protected readonly suppliers = signal<SupplierDto[]>([]);

  private readonly itemMap = computed(
    () => new Map(this.items().map((i) => [i.id, `${i.item_code} · ${i.name}`])),
  );
  private readonly unitMap = computed(() => new Map(this.units().map((u) => [u.id, u.code])));
  private readonly supplierMap = computed(
    () => new Map(this.suppliers().map((s) => [s.id, `${s.code} · ${s.name}`])),
  );

  protected readonly supplierOptions = computed(() =>
    this.suppliers().map((s) => ({ label: `${s.code} · ${s.name}`, value: s.id })),
  );
  protected readonly lineOptions = computed(() =>
    (this.rfq()?.lines ?? []).map((l) => ({ label: `#${l.line_number} ${l.description}`, value: l.id })),
  );

  private readonly canManage = () => this.auth.hasPermission(AppPermissions.Procurement.RFQs.Manage);
  protected readonly showSend = computed(() => this.rfq()?.status === 'Draft' && this.canManage());
  protected readonly canQuote = computed(() => {
    const s = this.rfq()?.status;
    return (s === 'Sent' || s === 'QuotesReceived') && this.canManage();
  });
  protected readonly showClose = computed(() => {
    const s = this.rfq()?.status;
    return !!s && !['Closed', 'Cancelled', 'Awarded'].includes(s) && this.canManage();
  });
  protected readonly showCancel = computed(() => {
    const s = this.rfq()?.status;
    return !!s && !['Closed', 'Cancelled'].includes(s) && this.canManage();
  });

  protected readonly quoteForm = this.fb.nonNullable.group({
    rfq_line_id: ['', [Validators.required]],
    supplier_id: ['', [Validators.required]],
    unit_price: [0, [Validators.required, Validators.min(0)]],
    quantity: [1, [Validators.required, Validators.min(0.0001)]],
    delivery_days: [null as number | null],
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({
      rfq: this.api.get(this.id()),
      items: this.itemsApi.list(1, 500),
      units: this.unitsApi.list(1, 500),
      suppliers: this.suppliersApi.list(1, 500),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ rfq, items, units, suppliers }) => {
          this.rfq.set(rfq);
          this.items.set(items.data ?? []);
          this.units.set(units.data ?? []);
          this.suppliers.set(suppliers.data ?? []);
        },
        error: (err) => this.loadError.set(apiErrorMessage(err, 'Could not load the RFQ.')),
      });
  }

  itemLabel(id?: string): string {
    return id ? (this.itemMap().get(id) ?? id) : '—';
  }
  unitCode(id: string): string {
    return this.unitMap().get(id) ?? '';
  }
  supplierLabel(id: string): string {
    return this.supplierMap().get(id) ?? id;
  }
  quotesForLine(lineId: string): RfqQuoteDto[] {
    return (this.rfq()?.quotes ?? []).filter((q) => q.rfq_line_id === lineId);
  }

  send(): void {
    this.run(() => this.api.send(this.id()), 'send');
  }
  confirmClose(): void {
    this.confirm.confirm({
      header: 'Close RFQ',
      message: 'Close this RFQ to further quotes?',
      acceptLabel: 'Close',
      rejectLabel: 'Keep open',
      acceptButtonStyleClass: 'p-button-secondary p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => this.run(() => this.api.close(this.id()), 'close'),
    });
  }
  confirmCancel(): void {
    this.confirm.confirm({
      header: 'Cancel RFQ',
      message: 'Cancel this RFQ? This cannot be undone.',
      acceptLabel: 'Cancel RFQ',
      rejectLabel: 'Keep',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => this.run(() => this.api.cancel(this.id()), 'cancel'),
    });
  }

  addQuote(): void {
    if (this.quoteForm.invalid || this.acting()) {
      this.quoteForm.markAllAsTouched();
      return;
    }
    const v = this.quoteForm.getRawValue();
    this.error.set(null);
    this.acting.set(true);
    this.api
      .addQuote(this.id(), {
        rfq_line_id: v.rfq_line_id,
        supplier_id: v.supplier_id,
        unit_price: Number(v.unit_price),
        quantity: Number(v.quantity),
        delivery_days: v.delivery_days ?? undefined,
      })
      .pipe(finalize(() => this.acting.set(false)))
      .subscribe({
        next: () => {
          this.quoteForm.reset({ rfq_line_id: '', supplier_id: '', unit_price: 0, quantity: 1, delivery_days: null });
          this.load();
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not add the quote.')),
      });
  }

  award(quote: RfqQuoteDto): void {
    this.confirm.confirm({
      header: 'Award quote',
      message: `Award this line to ${this.supplierLabel(quote.supplier_id)} at ${quote.unit_price}? This selects the winning quote.`,
      acceptLabel: 'Award',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-primary p-button-sm',
      rejectButtonStyleClass: 'p-button-text p-button-sm',
      accept: () => this.run(() => this.api.award(this.id(), { quote_id: quote.id }), 'award'),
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
        error: (err: unknown) => this.error.set(apiErrorMessage(err, `Could not ${label} the RFQ.`)),
      });
  }

  protected statusClass(status: string): string {
    switch (status) {
      case 'Awarded':
        return 'text-emerald-600';
      case 'Cancelled':
        return 'text-danger-600';
      case 'Closed':
        return 'text-muted';
      case 'Sent':
      case 'QuotesReceived':
        return 'text-amber-600';
      default:
        return 'text-content';
    }
  }
}
