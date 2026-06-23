import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';

import {
  type ItemCategoryDto,
  InventoryCategoriesClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Edit an item category (PUT /inventory/categories/{id}). */
@Component({
  selector: 'app-category-edit',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, Spinner],
  templateUrl: './category-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryEdit implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(InventoryCategoriesClient);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly heading = 'Edit item category';
  protected readonly editing = true;
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly parents = signal<ItemCategoryDto[]>([]);

  /** A category cannot be its own parent. */
  protected readonly parentOptions = computed(() => [
    { label: '— none (top level) —', value: '' },
    ...this.parents()
      .filter((c) => c.id !== this.id())
      .map((c) => ({ label: c.path || c.name, value: c.id })),
  ]);

  protected readonly form = this.fb.nonNullable.group({
    code: [{ value: '', disabled: true }],
    name: ['', [Validators.required]],
    description: [''],
    parent_category_id: [''],
    industry_segments: [''],
    is_active: [true],
  });

  ngOnInit(): void {
    forkJoin({ category: this.api.get(this.id()), all: this.api.list(1, 500) })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ category, all }) => {
          this.parents.set(all.data ?? []);
          this.form.patchValue({
            code: category.code,
            name: category.name,
            description: category.description ?? '',
            parent_category_id: category.parent_category_id ?? '',
            industry_segments: (category.industry_segments ?? []).join(', '),
            is_active: category.is_active,
          });
        },
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not load the category.')),
      });
  }

  submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.saving.set(true);
    const v = this.form.getRawValue();
    this.api
      .update(this.id(), {
        name: v.name.trim(),
        description: v.description?.trim() || undefined,
        parent_category_id: v.parent_category_id || undefined,
        industry_segments: v.industry_segments
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        is_active: v.is_active,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/inventory/item-categories'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not update the category.')),
      });
  }
}
