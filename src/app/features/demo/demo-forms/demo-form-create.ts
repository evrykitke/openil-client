import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { DemoFormsClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Create a DemoForm (POST /demo-forms). */
@Component({
  selector: 'app-demo-form-create',
  imports: [ReactiveFormsModule, RouterLink, Spinner],
  templateUrl: './demo-form-create.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoFormCreate {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(DemoFormsClient);
  private readonly router = inject(Router);

  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    price: [0],
  });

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
       .create(payload)
       .pipe(finalize(() => this.saving.set(false)))
       .subscribe({
         next: () => this.router.navigateByUrl('/demo/demo-forms'),
         error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the demo_form.')),
       });
   }
}
