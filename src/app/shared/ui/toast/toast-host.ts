import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  CircleAlert,
  CircleCheck,
  Info,
  type LucideIconData,
  LucideAngularModule,
  TriangleAlert,
  X,
} from 'lucide-angular';

import { ToastService } from './toast.service';
import { type ToastSeverity } from './toast.model';

const ICONS: Record<ToastSeverity, LucideIconData> = {
  success: CircleCheck,
  error: CircleAlert,
  warning: TriangleAlert,
  info: Info,
};

/** Per-severity accent (left border + icon color). */
const ACCENT: Record<ToastSeverity, string> = {
  success: 'border-l-success-500 text-success-600',
  error: 'border-l-danger-500 text-danger-600',
  warning: 'border-l-warning-500 text-warning-600',
  info: 'border-l-info-500 text-info-600',
};

/** Renders the toast stack — mount once near the app root. */
@Component({
  selector: 'app-toast-host',
  imports: [LucideAngularModule],
  templateUrl: './toast-host.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastHost {
  private readonly service = inject(ToastService);
  protected readonly toasts = this.service.toasts;
  protected readonly Icons = { X };

  protected icon(severity: ToastSeverity): LucideIconData {
    return ICONS[severity];
  }
  protected accent(severity: ToastSeverity): string {
    return ACCENT[severity];
  }
  protected dismiss(id: number): void {
    this.service.dismiss(id);
  }
}
