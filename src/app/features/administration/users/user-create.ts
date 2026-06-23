import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { UsersClient } from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Create a user in the current tenant (POST /users). */
@Component({
  selector: 'app-user-create',
  imports: [ReactiveFormsModule, RouterLink, Spinner],
  templateUrl: './user-create.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserCreate {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(UsersClient);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    first_name: ['', [Validators.required]],
    last_name: ['', [Validators.required]],
    username: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.saving.set(true);

    this.api
      .create(this.form.getRawValue())
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toast.success('User created.');
          this.router.navigateByUrl('/admin/users');
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the user.')),
      });
  }
}
