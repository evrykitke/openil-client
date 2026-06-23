import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { TabsModule } from 'primeng/tabs';

import { DemoFormsClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { AuditHistory } from '../../../shared/audit/audit-history';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Edit a DemoForm (PUT /demo-forms/{id}). */
@Component({
  selector: 'app-demo-form-edit',
  imports: [ReactiveFormsModule, RouterLink, Spinner, TabsModule, AuditHistory],
  templateUrl: './demo-form-edit.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoFormEdit implements OnInit {
  /** Route param `:id` (via component input binding). */
  readonly id = input.required<string>();

  private readonly fb = inject(FormBuilder);
  private readonly api = inject(DemoFormsClient);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadError = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    price: [0],
  });

 ngOnInit(): void {
     this.api
       .get(this.id())
       .pipe(finalize(() => this.loading.set(false)))
       .subscribe({
         next: (row) => {
           const v: any = { ...row };
           v.price = row.price != null ? parseFloat(row.price as any) : null;
           this.form.patchValue(v);
         },
         error: (err) => this.loadError.set(apiErrorMessage(err, 'Could not load the demo_form.')),
       });
   }

submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.saving.set(true);
    const payload: any = this.form.getRawValue();
    payload.price = payload.price != null ? payload.price.toString() : null;
    this.api
      .update(this.id(), payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/demo/demo-forms'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not update the demo_form.')),
      });
  }
}
