import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';

import {
  type BalanceSheetDto,
  type FiscalYearDto,
  FiscalYearsClient,
  type ProfitAndLossDto,
  ReportsClient,
  type TrialBalanceDto,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { PageToolbar } from '../../../shared/ui/page-toolbar/page-toolbar';

type ReportKind = 'trial' | 'pl' | 'bs';

/** General Ledger financial reports for a fiscal year (base currency). */
@Component({
  selector: 'app-reports',
  imports: [DecimalPipe, FormsModule, SelectModule, Spinner, PageToolbar],
  templateUrl: './reports.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Reports implements OnInit {
  private readonly reportsApi = inject(ReportsClient);
  private readonly yearsApi = inject(FiscalYearsClient);

  protected readonly years = signal<FiscalYearDto[]>([]);
  protected readonly yearId = signal<string>('');
  protected readonly kind = signal<ReportKind>('trial');

  protected readonly yearOptions = computed(() =>
    this.years().map((y) => ({ label: `${y.year_number}`, value: y.id })),
  );

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly trial = signal<TrialBalanceDto | null>(null);
  protected readonly pl = signal<ProfitAndLossDto | null>(null);
  protected readonly bs = signal<BalanceSheetDto | null>(null);

  ngOnInit(): void {
    this.yearsApi.list().subscribe({
      next: (years) => {
        this.years.set(years);
        if (years.length) {
          this.yearId.set(years[0].id);
          this.run();
        }
      },
      error: (err) => this.error.set(apiErrorMessage(err, 'Could not load fiscal years.')),
    });
  }

  selectYear(id: string): void {
    this.yearId.set(id);
    this.run();
  }

  selectKind(kind: ReportKind): void {
    this.kind.set(kind);
    this.run();
  }

  run(): void {
    const id = this.yearId();
    if (!id) return;
    this.loading.set(true);
    this.error.set(null);
    const done = () => this.loading.set(false);
    if (this.kind() === 'trial') {
      this.reportsApi
        .trialBalance(id)
        .pipe(finalize(done))
        .subscribe({
          next: (r) => this.trial.set(r),
          error: (err) => this.error.set(apiErrorMessage(err, 'Could not load the trial balance.')),
        });
    } else if (this.kind() === 'pl') {
      this.reportsApi
        .profitAndLoss(id)
        .pipe(finalize(done))
        .subscribe({
          next: (r) => this.pl.set(r),
          error: (err) => this.error.set(apiErrorMessage(err, 'Could not load the P&L.')),
        });
    } else {
      this.reportsApi
        .balanceSheet(id)
        .pipe(finalize(done))
        .subscribe({
          next: (r) => this.bs.set(r),
          error: (err) => this.error.set(apiErrorMessage(err, 'Could not load the balance sheet.')),
        });
    }
  }
}
