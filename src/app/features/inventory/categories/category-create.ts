import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { SelectModule } from 'primeng/select';

import {
  type ItemCategoryDto,
  InventoryCategoriesClient,
} from '../../../core/api/service-proxies';
import { apiErrorMessage } from '../../../core/auth/api-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Create an item category (POST /inventory/categories). */
@Component({
  selector: 'app-category-create',
  imports: [ReactiveFormsModule, RouterLink, SelectModule, Spinner],
  templateUrl: './category-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryCreate implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(InventoryCategoriesClient);
  private readonly router = inject(Router);

  protected readonly heading = 'New item category';
  protected readonly editing = false;
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly parents = signal<ItemCategoryDto[]>([]);

  protected readonly parentOptions = computed(() => [
    { label: '— none (top level) —', value: '' },
    ...this.parents().map((c) => ({ label: c.path || c.name, value: c.id })),
  ]);

  protected readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required]],
    name: ['', [Validators.required]],
    description: [''],
    parent_category_id: [''],
    industry_segments: [''],
    is_active: [true],
  });

  ngOnInit(): void {
    this.api.list(1, 500).subscribe({ next: (p) => this.parents.set(p.data ?? []) });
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
      .create({
        code: v.code.trim(),
        name: v.name.trim(),
        description: v.description?.trim() || undefined,
        parent_category_id: v.parent_category_id || undefined,
        industry_segments: this.parseSegments(v.industry_segments),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl('/inventory/item-categories'),
        error: (err) => this.error.set(apiErrorMessage(err, 'Could not create the category.')),
      });
  }

  private parseSegments(raw: string): string[] {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
}
