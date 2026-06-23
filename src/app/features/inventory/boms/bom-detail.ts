import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { type Observable, forkJoin, finalize } from 'rxjs';

import {
  type BomDto,
  type CostRollUpDto,
  type ExplodedComponentDto,
  type ItemDto,
  type UnitOfMeasureDto,
  InventoryBomsClient,
  InventoryItemsClient,
  InventoryUnitsClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { AppPermissions } from '../../../core/auth/permissions';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/**
 * BOM detail + actions. Activate/deactivate the recipe, roll up its cost from the
 * components' current costs, or explode it to the total component demand.
 */
@Component({
  selector: 'app-bom-detail',
  imports: [DatePipe, DecimalPipe, RouterLink, Spinner],
  templateUrl: './bom-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BomDetail implements OnInit {
  private readonly api = inject(InventoryBomsClient);
  private readonly itemsApi = inject(InventoryItemsClient);
  private readonly unitsApi = inject(InventoryUnitsClient);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly acting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly bom = signal<BomDto | null>(null);
  protected readonly items = signal<ItemDto[]>([]);
  protected readonly units = signal<UnitOfMeasureDto[]>([]);
  protected readonly rollUp = signal<CostRollUpDto | null>(null);
  protected readonly explosion = signal<ExplodedComponentDto[] | null>(null);

  protected readonly canManage = this.auth.hasPermission(AppPermissions.Inventory.BOMs.Manage);

  private readonly itemMap = computed(
    () => new Map(this.items().map((i) => [i.id, `${i.item_code} · ${i.name}`])),
  );
  private readonly unitMap = computed(() => new Map(this.units().map((u) => [u.id, u.code])));

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    forkJoin({
      bom: this.api.get(this.id()),
      items: this.itemsApi.list(1, 500),
      units: this.unitsApi.list(1, 500),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ bom, items, units }) => {
          this.bom.set(bom);
          this.items.set(items.data ?? []);
          this.units.set(units.data ?? []);
        },
        error: (err) => this.loadError.set(apiErrorMessage(err, 'Could not load the BOM.')),
      });
  }

  itemLabel(id: string): string {
    return this.itemMap().get(id) ?? id;
  }
  unitCode(id: string): string {
    return this.unitMap().get(id) ?? '';
  }

  activate(): void {
    this.run(() => this.api.activate(this.id(), { is_default: this.bom()?.is_default ?? false }), 'activate');
  }
  deactivate(): void {
    this.run(() => this.api.deactivate(this.id()), 'deactivate');
  }

  computeRollUp(): void {
    if (this.acting()) return;
    this.error.set(null);
    this.acting.set(true);
    this.api
      .costRollUp(this.id())
      .pipe(finalize(() => this.acting.set(false)))
      .subscribe({
        next: (r) => this.rollUp.set(r),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not roll up cost.')),
      });
  }

  computeExplosion(): void {
    if (this.acting()) return;
    this.error.set(null);
    this.acting.set(true);
    this.api
      .explode(this.id(), undefined)
      .pipe(finalize(() => this.acting.set(false)))
      .subscribe({
        next: (rows) => this.explosion.set(rows ?? []),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not explode the BOM.')),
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
        error: (err: unknown) => this.error.set(apiErrorMessage(err, `Could not ${label} the BOM.`)),
      });
  }
}
