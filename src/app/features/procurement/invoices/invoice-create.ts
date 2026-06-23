import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';

import {
  type PurchaseOrderDto,
  type PurchaseOrderHeaderDto,
  ProcurementPurchaseOrdersClient,
  ProcurementSupplierInvoicesClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/**
 * Create a supplier invoice (POST /procurement/supplier-invoices), typically by
 * selecting the purchase order it bills against so its lines can be matched.
 */
@Component({
  selector: 'app-invoice-create',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, DatePickerModule, DecimalPipe, Spinner],
  templateUrl: './invoice-create.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoiceCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ProcurementSupplierInvoicesClient);
  private readonly poApi = inject(ProcurementPurchaseOrdersClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly localError = signal<string | null>(null);

  protected readonly pos = signal<PurchaseOrderHeaderDto[]>([]);
  protected readonly selectedPo = signal<PurchaseOrderDto | null>(null);

  /** POs worth invoicing: those that have been at least partly received. */
  protected readonly poOptions = computed(() => [
    { label: '— none (manual) —', value: '' },
    ...this.pos()
      .filter((p) => ['PartiallyReceived', 'FullyReceived', 'ClosedForReceiving', 'Acknowledged', 'SentToSupplier'].includes(p.status))
      .map((p) => ({ label: p.po_number, value: p.id })),
  ]);

  protected readonly form = this.fb.nonNullable.group({
    purchase_order_id: ['', [Validators.required]],
    invoice_number: ['', [Validators.required]],
    invoice_date: [new Date() as Date | null, [Validators.required]],
    due_date: [null as Date | null],
    currency_code: [{ value: '', disabled: true }],
    discount_amount: [0],
    shipping_amount: [0],
    lines: this.fb.array<FormGroup>([]),
  });

  get lines(): FormArray<FormGroup> {
    return this.form.controls.lines;
  }

  ngOnInit(): void {
    this.poApi
      .list(1, 200)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (pos) => {
          this.pos.set(pos.data ?? []);
          const poId = this.route.snapshot.queryParamMap.get('poId');
          if (poId) {
            this.form.controls.purchase_order_id.setValue(poId);
            this.loadPo(poId);
          }
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load purchase orders.')),
      });
  }

  onPoChange(): void {
    const id = this.form.controls.purchase_order_id.value;
    if (id) this.loadPo(id);
    else {
      this.selectedPo.set(null);
      this.lines.clear();
    }
  }

  private loadPo(id: string): void {
    this.poApi.get(id).subscribe({
      next: (po) => {
        this.selectedPo.set(po);
        this.form.controls.currency_code.setValue(po.currency_code);
        this.lines.clear();
        for (const l of po.lines) {
          // Bill the not-yet-invoiced balance by default.
          const remaining = Math.max(0, l.quantity - l.invoiced_quantity);
          this.lines.push(
            this.fb.group({
              purchase_order_line_id: [l.id],
              item_id: [l.item_id ?? ''],
              description: [l.description, [Validators.required]],
              quantity: [remaining || l.quantity, [Validators.required, Validators.min(0)]],
              unit_price: [l.unit_price, [Validators.required, Validators.min(0)]],
              tax_amount: [l.tax_amount ?? 0],
            }),
          );
        }
      },
      error: (err) => this.error.set(apiErrorMessage(err, 'Could not load the purchase order.')),
    });
  }

  lineNet(g: FormGroup): number {
    return (Number(g.value.quantity) || 0) * (Number(g.value.unit_price) || 0);
  }
  subtotal(): number {
    return this.lines.controls.reduce((s, g) => s + this.lineNet(g), 0);
  }
  taxTotal(): number {
    return this.lines.controls.reduce((s, g) => s + (Number(g.value.tax_amount) || 0), 0);
  }
  grandTotal(): number {
    const v = this.form.getRawValue();
    return this.subtotal() + this.taxTotal() + (Number(v.shipping_amount) || 0) - (Number(v.discount_amount) || 0);
  }

  submit(): void {
    if (this.saving()) return;
    this.localError.set(null);
    if (this.lines.length === 0) {
      this.localError.set('Select a purchase order to bill, or add lines.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.localError.set('Fill in the invoice number and line amounts.');
      return;
    }
    const po = this.selectedPo();
    this.error.set(null);
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api
      .create({
        purchase_order_id: v.purchase_order_id || undefined,
        supplier_id: po?.supplier_id ?? '',
        invoice_number: v.invoice_number.trim(),
        invoice_date: v.invoice_date ?? new Date(),
        due_date: v.due_date ?? undefined,
        currency_code: po?.currency_code ?? v.currency_code,
        discount_amount: Number(v.discount_amount) || 0,
        shipping_amount: Number(v.shipping_amount) || 0,
        lines: v.lines.map((l: any) => ({
          purchase_order_line_id: l.purchase_order_line_id || undefined,
          item_id: l.item_id || undefined,
          description: (l.description || '').trim(),
          quantity: Number(l.quantity),
          unit_price: Number(l.unit_price),
          tax_amount: Number(l.tax_amount) || 0,
        })),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (created) => this.router.navigate(['/procurement/supplier-invoices', created.id]),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the invoice.')),
      });
  }

  protected readonly shownError = computed(() => this.error() ?? this.localError());
}
