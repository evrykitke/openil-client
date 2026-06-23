import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import {
  type RequestDto,
  type RequestStepDto,
  ApprovalRequestsClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/**
 * Review one approval request: its document context, the ordered steps and their
 * outcomes, and — when the signed-in user is the eligible approver for the step
 * currently awaiting a decision — an approve/reject action with an optional comment.
 */
@Component({
  selector: 'app-request-review',
  imports: [DatePipe, DecimalPipe, FormsModule, RouterLink, Spinner],
  templateUrl: './request-review.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RequestReview implements OnInit {
  private readonly api = inject(ApprovalRequestsClient);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly acting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly request = signal<RequestDto | null>(null);
  protected readonly comment = signal('');

  /** The step currently awaiting a decision (matches the request's cursor). */
  protected readonly activeStep = computed<RequestStepDto | null>(() => {
    const r = this.request();
    if (!r || r.status !== 'Pending') return null;
    return (r.steps ?? []).find((s) => s.step_number === r.current_step && s.status === 'Pending') ?? null;
  });

  /** Whether the signed-in user may act on the active step. */
  protected readonly canAct = computed(() => {
    const step = this.activeStep();
    if (!step) return false;
    if (!this.auth.hasPermission(step.approver_permission)) return false;
    // A pinned step requires that specific user; otherwise the permission suffices.
    if (step.approver_user_id) return step.approver_user_id === this.auth.currentUser()?.userId;
    return true;
  });

  /** Reason the user can see the step but cannot act, for an inline hint. */
  protected readonly blockedReason = computed<string | null>(() => {
    const step = this.activeStep();
    if (!step || this.canAct()) return null;
    if (!this.auth.hasPermission(step.approver_permission)) {
      return 'This step requires a permission you don’t hold.';
    }
    return 'This step is pinned to a specific approver.';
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
        next: (r) => this.request.set(r),
        error: (err) => this.loadError.set(apiErrorMessage(err, 'Could not load the request.')),
      });
  }

  approve(): void {
    this.act('approve');
  }

  reject(): void {
    this.act('reject');
  }

  private act(kind: 'approve' | 'reject'): void {
    const step = this.activeStep();
    if (!step || this.acting()) return;
    this.error.set(null);
    this.acting.set(true);
    const body = { comment: this.comment().trim() || undefined };
    const call =
      kind === 'approve'
        ? this.api.approveStep(this.id(), step.id, body)
        : this.api.rejectStep(this.id(), step.id, body);
    call.pipe(finalize(() => this.acting.set(false))).subscribe({
      next: () => {
        this.comment.set('');
        this.load();
      },
      error: (err) =>
        this.error.set(apiErrorMessage(err, `Could not ${kind} this step.`)),
    });
  }

  protected statusClass(status: string): string {
    switch (status) {
      case 'Approved':
        return 'text-emerald-600';
      case 'Rejected':
        return 'text-danger-600';
      case 'Cancelled':
      case 'Skipped':
        return 'text-muted';
      default:
        return 'text-amber-600';
    }
  }
}
