import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';

import { buildPermissionModules, type ParsedPermission } from '../../core/auth/permission-format';

/** Per-permission override state. */
export type OverrideState = 'inherit' | 'grant' | 'deny';

/** Editor mode: `override` = tri-state per-user overrides; `role` = a flat
 *  grant/not-grant set (a role's own permissions). */
export type EditorMode = 'override' | 'role';

export interface OverridePayload {
  grants: string[];
  denies: string[];
}

interface EditorPermission {
  parsed: ParsedPermission;
  /** Granted by one of the user's roles (the inherited baseline; override mode). */
  fromRole: boolean;
}

interface EditorGroup {
  entityLabel: string;
  permissions: EditorPermission[];
}

interface EditorModule {
  module: string;
  moduleLabel: string;
  count: number;
  groups: EditorGroup[];
}

/**
 * Editable permission tree, grouped by module into a tabbed document.
 *
 * - **override** mode (default): tri-state per permission — **Inherit** (follow
 *   the user's roles), **Grant** (force-add), **Deny** (force-remove, wins over a
 *   role grant). Emits `{ grants, denies }`.
 * - **role** mode: a single checkbox per permission (the role's own set). Emits
 *   the selected permissions as `grants` (`denies` always empty).
 */
@Component({
  selector: 'app-permissions-editor',
  templateUrl: './permissions-editor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PermissionsEditor {
  /** Full permission catalog (every assignable permission name). */
  readonly catalog = input<readonly string[]>([]);
  /** Permissions the user inherits from their selected roles (override mode). */
  readonly roleGranted = input<readonly string[]>([]);
  /** Initial explicit grants (override mode) / the role's permissions (role mode). */
  readonly grants = input<readonly string[]>([]);
  /** Initial explicit denies (override mode only). */
  readonly denies = input<readonly string[]>([]);
  readonly mode = input<EditorMode>('override');

  readonly changed = output<OverridePayload>();

  protected readonly active = signal(0);

  /** perm name -> override state. */
  private readonly state = signal<Map<string, OverrideState>>(new Map());

  constructor() {
    // Seed the editor state from the initial grants/denies inputs.
    effect(() => {
      const next = new Map<string, OverrideState>();
      for (const p of this.grants()) next.set(p, 'grant');
      if (this.mode() === 'override') {
        for (const p of this.denies()) next.set(p, 'deny');
      }
      this.state.set(next);
    });
  }

  private readonly roleSet = computed(() => new Set(this.roleGranted()));

  protected readonly modules = computed<EditorModule[]>(() => {
    const roles = this.roleSet();
    return buildPermissionModules(this.catalog()).map((m) => ({
      module: m.module,
      moduleLabel: m.moduleLabel,
      count: m.count,
      groups: m.groups.map((g) => ({
        entityLabel: g.entityLabel,
        permissions: g.permissions.map((parsed) => ({
          parsed,
          fromRole: roles.has(parsed.name),
        })),
      })),
    }));
  });

  protected readonly activeModule = computed<EditorModule | undefined>(
    () => this.modules()[this.active()] ?? this.modules()[0],
  );

  protected select(index: number): void {
    this.active.set(index);
  }

  /** Role-mode: grant or clear every permission in the active module. */
  protected setModuleAll(module: EditorModule, grant: boolean): void {
    const next = new Map(this.state());
    for (const g of module.groups) {
      for (const perm of g.permissions) {
        if (grant) next.set(perm.parsed.name, 'grant');
        else next.delete(perm.parsed.name);
      }
    }
    this.state.set(next);
    this.emit();
  }

  protected stateOf(name: string): OverrideState {
    return this.state().get(name) ?? 'inherit';
  }

  protected isChecked(name: string): boolean {
    return this.stateOf(name) === 'grant';
  }

  /** Whether the permission is effectively enabled given role + override. */
  protected isEffective(perm: EditorPermission): boolean {
    const s = this.stateOf(perm.parsed.name);
    if (s === 'grant') return true;
    if (s === 'deny') return false;
    return perm.fromRole;
  }

  protected set(name: string, value: OverrideState): void {
    const next = new Map(this.state());
    if (value === 'inherit') next.delete(name);
    else next.set(name, value);
    this.state.set(next);
    this.emit();
  }

  /** Role-mode checkbox toggle. */
  protected toggle(name: string, checked: boolean): void {
    this.set(name, checked ? 'grant' : 'inherit');
  }

  private emit(): void {
    const grants: string[] = [];
    const denies: string[] = [];
    for (const [name, s] of this.state()) {
      if (s === 'grant') grants.push(name);
      else if (s === 'deny') denies.push(name);
    }
    this.changed.emit({ grants, denies });
  }
}
