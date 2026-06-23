import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { MODAL_DATA, MODAL_REF } from './modal.tokens';
import { ModalRef } from './modal-ref';
import { type PromptOptions } from './modal.model';

/** Built-in single-input dialog. Resolves the entered string, or undefined if cancelled. */
@Component({
  selector: 'app-prompt-dialog',
  template: `
    @if (opts.title) {
      <h2 class="text-md font-semibold text-content">{{ opts.title }}</h2>
    }
    @if (opts.message) {
      <p class="mt-0.5 text-base text-muted">{{ opts.message }}</p>
    }

    <form class="mt-3" (submit)="submit($event)">
      @if (opts.label) {
        <label class="mb-1 block text-sm font-medium text-content">{{ opts.label }}</label>
      }
      @if (opts.multiline) {
        <textarea
          class="input h-auto py-1.5"
          rows="3"
          [placeholder]="opts.placeholder ?? ''"
          [value]="value()"
          (input)="value.set($any($event.target).value)"
          #field
        ></textarea>
      } @else {
        <input
          type="text"
          class="input"
          [placeholder]="opts.placeholder ?? ''"
          [value]="value()"
          (input)="value.set($any($event.target).value)"
          #field
        />
      }

      <div class="mt-5 flex justify-end gap-2">
        <button type="button" class="btn-secondary btn-sm" (click)="ref.dismiss()">
          {{ opts.cancelText ?? 'Cancel' }}
        </button>
        <button type="submit" class="btn-primary btn-sm" [disabled]="invalid()">
          {{ opts.confirmText ?? 'OK' }}
        </button>
      </div>
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PromptDialog {
  protected readonly ref = inject<ModalRef<string>>(MODAL_REF);
  protected readonly opts = inject<PromptOptions>(MODAL_DATA);

  protected readonly value = signal(this.opts.value ?? '');

  protected invalid(): boolean {
    return !!this.opts.required && this.value().trim().length === 0;
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (this.invalid()) return;
    this.ref.close(this.value());
  }
}
