import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  CircleAlert,
  CircleCheck,
  Info,
  type LucideIconData,
  LucideAngularModule,
  TriangleAlert,
} from 'lucide-angular';

import { MODAL_DATA, MODAL_REF } from './modal.tokens';
import { ModalRef } from './modal-ref';
import { type AlertOptions, type ModalSeverity } from './modal.model';

const ICONS: Record<ModalSeverity, LucideIconData> = {
  primary: Info,
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleAlert,
};

const ICON_WRAP: Record<ModalSeverity, string> = {
  primary: 'bg-primary-50 text-primary-600',
  info: 'bg-info-50 text-info-600',
  success: 'bg-success-50 text-success-600',
  warning: 'bg-warning-50 text-warning-600',
  danger: 'bg-danger-50 text-danger-600',
};

/** Built-in acknowledgement dialog — a single dismiss button. */
@Component({
  selector: 'app-alert-dialog',
  imports: [LucideAngularModule],
  template: `
    <div class="flex items-start gap-3">
      <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" [class]="iconWrap">
        <lucide-icon [img]="icon" [size]="18" />
      </span>
      <div class="min-w-0 flex-1 pt-1">
        @if (opts.title) {
          <h2 class="text-md font-semibold text-content">{{ opts.title }}</h2>
        }
        <p class="text-base text-muted" [class.mt-0.5]="opts.title">{{ opts.message }}</p>
        @if (opts.detail) {
          <p class="mt-1 text-sm text-subtle">{{ opts.detail }}</p>
        }
      </div>
    </div>
    <div class="mt-5 flex justify-end">
      <button type="button" class="btn-primary btn-sm" (click)="ref.close()">
        {{ opts.confirmText ?? 'OK' }}
      </button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertDialog {
  protected readonly ref = inject<ModalRef<void>>(MODAL_REF);
  protected readonly opts = inject<AlertOptions>(MODAL_DATA);

  private get severity(): ModalSeverity {
    return this.opts.severity ?? 'info';
  }
  protected get icon(): LucideIconData {
    return ICONS[this.severity];
  }
  protected get iconWrap(): string {
    return ICON_WRAP[this.severity];
  }
}
