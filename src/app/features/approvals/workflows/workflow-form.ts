import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SelectModule } from 'primeng/select';

import {
  type SaveWorkflowRequest,
  type UserDto,
  type WorkflowDto,
} from '../../../core/api/service-proxies';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Document types the approval engine can route. Only `PurchaseRequisition` is
 * wired to a document module today; the others are configuration-ready. */
const DOCUMENT_TYPES = [
  { label: 'Purchase Requisition', value: 'PurchaseRequisition' },
  { label: 'Purchase Order', value: 'PurchaseOrder' },
  { label: 'Stock Adjustment', value: 'StockAdjustment' },
];

/**
 * Shared create/edit form for an approval workflow: header fields plus a dynamic,
 * ordered list of approval steps. Each step carries an amount band and an
 * approver (a required permission, optionally pinned to a named user). The order
 * of the rows is the order approvals are requested in.
 */
@Component({
  selector: 'app-workflow-form',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, Spinner],
  templateUrl: './workflow-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkflowForm implements OnInit {
  private readonly fb = inject(FormBuilder);

  /** Existing workflow when editing; `null` when creating. */
  readonly initial = input<WorkflowDto | null>(null);
  readonly saving = input(false);
  readonly error = input<string | null>(null);
  readonly permissions = input<string[]>([]);
  readonly users = input<UserDto[]>([]);
  readonly submitLabel = input('Save workflow');

  readonly save = output<SaveWorkflowRequest>();

  protected readonly localError = signal<string | null>(null);
  protected readonly documentTypes = DOCUMENT_TYPES;

  protected readonly permissionOptions = computed(() =>
    this.permissions().map((p) => ({ label: p.replace(/^Pages\./, ''), value: p })),
  );

  /** Pinned-approver options; the empty value means "anyone with the permission". */
  protected readonly userOptions = computed(() => [
    { label: 'Anyone with the permission', value: '' },
    ...this.users().map((u) => ({ label: `${u.full_name} · ${u.email}`, value: u.id })),
  ]);

  protected readonly form = this.fb.nonNullable.group({
    document_type: ['PurchaseRequisition', [Validators.required]],
    name: ['', [Validators.required]],
    description: [''],
    is_active: [true],
    steps: this.fb.array<FormGroup>([]),
  });

  get steps(): FormArray<FormGroup> {
    return this.form.controls.steps;
  }

  ngOnInit(): void {
    const init = this.initial();
    if (init) {
      this.form.patchValue({
        document_type: init.document_type,
        name: init.name,
        description: init.description ?? '',
        is_active: init.is_active,
      });
      const ordered = [...(init.steps ?? [])].sort((a, b) => a.step_number - b.step_number);
      for (const s of ordered) {
        this.steps.push(
          this.fb.group({
            name: [s.name, [Validators.required]],
            approver_permission: [s.approver_permission, [Validators.required]],
            approver_user_id: [s.approver_user_id ?? ''],
            min_amount: [s.min_amount ?? (null as number | null)],
            max_amount: [s.max_amount ?? (null as number | null)],
          }),
        );
      }
    } else {
      this.addStep();
    }
  }

  addStep(): void {
    this.steps.push(
      this.fb.group({
        name: ['', [Validators.required]],
        approver_permission: ['', [Validators.required]],
        approver_user_id: [''],
        min_amount: [null as number | null],
        max_amount: [null as number | null],
      }),
    );
  }

  removeStep(i: number): void {
    this.steps.removeAt(i);
  }

  moveStep(i: number, delta: number): void {
    const j = i + delta;
    if (j < 0 || j >= this.steps.length) return;
    const ctrl = this.steps.at(i);
    this.steps.removeAt(i);
    this.steps.insert(j, ctrl);
  }

  submit(): void {
    if (this.saving()) return;
    this.localError.set(null);

    const v = this.form.getRawValue();
    if (!v.name.trim()) {
      this.form.markAllAsTouched();
      this.localError.set('Enter a workflow name.');
      return;
    }
    if (this.steps.length === 0) {
      this.localError.set('Add at least one approval step.');
      return;
    }
    if (this.steps.controls.some((g) => !g.value.approver_permission)) {
      this.form.markAllAsTouched();
      this.localError.set('Every step needs an approver permission.');
      return;
    }
    const badBand = this.steps.controls.find((g) => {
      const min = g.value.min_amount;
      const max = g.value.max_amount;
      return min != null && max != null && Number(min) > Number(max);
    });
    if (badBand) {
      this.localError.set('A step’s minimum amount cannot exceed its maximum.');
      return;
    }

    const payload: SaveWorkflowRequest = {
      document_type: v.document_type,
      name: v.name.trim(),
      description: v.description?.trim() || undefined,
      is_active: v.is_active,
      steps: v.steps.map((s: any) => ({
        name: (s.name || '').trim() || 'Step',
        approver_permission: s.approver_permission,
        approver_user_id: s.approver_user_id || undefined,
        min_amount: s.min_amount === null || s.min_amount === '' ? undefined : Number(s.min_amount),
        max_amount: s.max_amount === null || s.max_amount === '' ? undefined : Number(s.max_amount),
      })),
    };
    this.save.emit(payload);
  }

  /** The error to show: the parent's server error, or a local validation one. */
  protected readonly shownError = computed(() => this.error() ?? this.localError());
}
