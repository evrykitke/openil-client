import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

import { buildPermissionModules, type PermissionModule } from '../../core/auth/permission-format';

/**
 * Read-only presentation of a set of permissions, grouped by the naming
 * convention (`Pages.<Module>.<Entity>.<Action>`): a custom module tab strip,
 * and inside each module the permissions listed per entity. No PrimeNG — plain
 * Tailwind so it sits naturally on any page.
 */
@Component({
  selector: 'app-permissions-viewer',
  templateUrl: './permissions-viewer.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PermissionsViewer {
  /** Permission names to display. */
  readonly permissions = input<readonly string[]>([]);

  protected readonly active = signal(0);

  protected readonly modules = computed<PermissionModule[]>(() =>
    buildPermissionModules(this.permissions()),
  );

  protected readonly activeModule = computed<PermissionModule | undefined>(
    () => this.modules()[this.active()] ?? this.modules()[0],
  );

  protected select(index: number): void {
    this.active.set(index);
  }
}
