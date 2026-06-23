import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

import {
  type FiscalPeriodDto,
  type FiscalYearDto,
  FiscalPeriodsClient,
  FiscalYearsClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { AppPermissions } from '../../../core/auth/permissions';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { PageToolbar } from '../../../shared/ui/page-toolbar/page-toolbar';

/** Fiscal years + their periods, with the Open→Closed→Locked lifecycle. */
@Component({
  selector: 'app-fiscal-years',
  imports: [ReactiveFormsModule, DatePipe, Spinner, PageToolbar],
  templateUrl: './fiscal-years.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FiscalYears implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly yearsApi = inject(FiscalYearsClient);
  private readonly periodsApi = inject(FiscalPeriodsClient);
  private readonly auth = inject(AuthService);

  protected readonly canManage = this.auth.hasPermission(AppPermissions.Accounting.FiscalPeriods.Manage);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly years = signal<FiscalYearDto[]>([]);
  protected readonly creating = signal(false);

  protected readonly selectedYear = signal<FiscalYearDto | null>(null);
  protected readonly periods = signal<FiscalPeriodDto[]>([]);
  protected readonly periodsLoading = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    year_number: [new Date().getFullYear(), [Validators.required, Validators.min(1900)]],
  });

  protected readonly hasYears = computed(() => this.years().length > 0);

  ngOnInit(): void {
    this.loadYears();
  }

  loadYears(): void {
    this.loading.set(true);
    this.error.set(null);
    this.yearsApi
      .list()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (years) => {
          this.years.set(years);
          if (years.length && !this.selectedYear()) {
            this.selectYear(years[0]);
          }
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load fiscal years.')),
      });
  }

  createYear(): void {
    if (this.form.invalid || this.creating()) {
      this.form.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.creating.set(true);
    this.yearsApi
      .create({ year_number: this.form.controls.year_number.value })
      .pipe(finalize(() => this.creating.set(false)))
      .subscribe({
        next: (year) => {
          this.loadYears();
          this.selectYear(year);
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the fiscal year.')),
      });
  }

  selectYear(year: FiscalYearDto): void {
    this.selectedYear.set(year);
    this.periodsLoading.set(true);
    this.yearsApi
      .periods(year.id)
      .pipe(finalize(() => this.periodsLoading.set(false)))
      .subscribe({
        next: (periods) => this.periods.set(periods),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load periods.')),
      });
  }

  /** Allowed transitions: open→closed, closed→open, closed→locked. */
  transitionsFor(status: string): { label: string; status: string; danger?: boolean }[] {
    switch (status) {
      case 'open':
        return [{ label: 'Close', status: 'closed' }];
      case 'closed':
        return [
          { label: 'Reopen', status: 'open' },
          { label: 'Lock', status: 'locked', danger: true },
        ];
      default:
        return [];
    }
  }

  setStatus(period: FiscalPeriodDto, status: string): void {
    this.error.set(null);
    this.periodsApi.setStatus(period.id, { status }).subscribe({
      next: (updated) =>
        this.periods.update((list) => list.map((p) => (p.id === updated.id ? updated : p))),
      error: (err) => this.error.set(apiErrorMessage(err, 'Could not change period status.')),
    });
  }
}
