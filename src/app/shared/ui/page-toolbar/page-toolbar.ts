import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { type ToolbarAction } from '../../../core/tables/table-config';

/**
 * Standard page header/toolbar: title + description on the left, actions on the
 * right. Actions are typically declared in a `TableConfig.toolbarActions`, but
 * any page can pass them inline. Route actions navigate; others emit `(action)`.
 */
@Component({
  selector: 'app-page-toolbar',
  imports: [RouterLink],
  templateUrl: './page-toolbar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageToolbar {
  private readonly auth = inject(AuthService);

  readonly title = input.required<string>();
  readonly description = input<string>();
  readonly actions = input<ToolbarAction[]>([]);

  readonly action = output<string>();

  protected visibleActions(): ToolbarAction[] {
    return this.actions().filter((a) => !a.permission || this.auth.hasPermission(a.permission));
  }

  protected classFor(a: ToolbarAction): string {
    switch (a.severity) {
      case 'primary':
        return 'btn-primary';
      case 'danger':
        return 'btn-danger';
      default:
        return 'btn-secondary';
    }
  }
}
