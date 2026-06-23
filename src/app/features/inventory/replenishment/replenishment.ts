import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { finalize } from 'rxjs';

import {
  type ItemDto,
  type ReplenishmentSuggestionDto,
  type SupplierDto,
  InventoryItemsClient,
  InventoryReplenishmentClient,
  ProcurementSuppliersClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { AppPermissions } from '../../../core/auth/permissions';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/**
 * Replenishment planning. Regenerate suggestions from current stock vs. reorder
 * policy, then act on each: order it (raising it into procurement) or dismiss it.
 */
@Component({
  selector: 'app-inventory-replenishment',
  imports: [DecimalPipe, Spinner],
  templateUrl: './replenishment.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Replenishment implements OnInit {
  private readonly api = inject(InventoryReplenishmentClient);
  private readonly itemsApi = inject(InventoryItemsClient);
  private readonly suppliersApi = inject(ProcurementSuppliersClient);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly loading = signal(true);
  protected readonly generating = signal(false);
  protected readonly busyId = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly rows = signal<ReplenishmentSuggestionDto[]>([]);
  protected readonly items = signal<ItemDto[]>([]);
  protected readonly suppliers = signal<SupplierDto[]>([]);

  protected readonly canManage = this.auth.hasPermission(
    AppPermissions.Inventory.Replenishment.Manage,
  );

  private readonly itemMap = computed(
    () => new Map(this.items().map((i) => [i.id, `${i.item_code} · ${i.name}`])),
  );
  private readonly supplierMap = computed(
    () => new Map(this.suppliers().map((s) => [s.id, `${s.code} · ${s.name}`])),
  );

  ngOnInit(): void {
    this.itemsApi.list(1, 500).subscribe({ next: (p) => this.items.set(p.data ?? []) });
    this.suppliersApi.list(1, 500).subscribe({ next: (p) => this.suppliers.set(p.data ?? []) });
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
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load suggestions.')),
      });
  }

  itemLabel(id: string): string {
    return this.itemMap().get(id) ?? id;
  }
  supplierLabel(id?: string): string {
    return id ? (this.supplierMap().get(id) ?? id) : '—';
  }

  generate(): void {
    if (this.generating()) return;
    this.generating.set(true);
    this.error.set(null);
    this.api
      .generate()
      .pipe(finalize(() => this.generating.set(false)))
      .subscribe({
        next: (res) => {
          this.toast.success(`Generated ${res.generated} suggestion(s).`);
          this.load();
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not generate suggestions.')),
      });
  }

  order(row: ReplenishmentSuggestionDto): void {
    this.act(row.id, () => this.api.order(row.id), 'Marked for ordering.');
  }
  dismiss(row: ReplenishmentSuggestionDto): void {
    this.act(row.id, () => this.api.dismiss(row.id), 'Suggestion dismissed.');
  }

  private act(id: string, call: () => { subscribe: Function }, ok: string): void {
    if (this.busyId()) return;
    this.busyId.set(id);
    (call() as any).pipe(finalize(() => this.busyId.set(null))).subscribe({
      next: () => {
        this.toast.success(ok);
        this.load();
      },
      error: (err: unknown) => this.error.set(apiErrorMessage(err, 'Could not update the suggestion.')),
    });
  }

  protected isOpen(status: string): boolean {
    return status === 'Pending' || status === 'Suggested' || status === 'Open';
  }
}
