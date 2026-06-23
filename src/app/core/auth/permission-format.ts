/**
 * Helpers to turn permission names (`Pages.<Module>.<Entity?>.<Action>`) into a
 * human-readable, groupable, searchable shape. Driven purely by the naming
 * convention — no hardcoded labels.
 */

export interface ParsedPermission {
  /** Original permission string, e.g. "Pages.Administration.Users.View". */
  name: string;
  /** Top-level module, e.g. "Administration". */
  module: string;
  /** Entity/sub-area within the module (may be empty), e.g. "Users". */
  entity: string;
  /** Action verb, e.g. "View", "ManageRoles". */
  action: string;
  /** Humanized action, e.g. "Manage Roles". */
  actionLabel: string;
}

export interface PermissionGroup {
  /** Entity label, or '' for module-level actions. */
  entity: string;
  entityLabel: string;
  permissions: ParsedPermission[];
}

export interface PermissionModule {
  module: string;
  moduleLabel: string;
  groups: PermissionGroup[];
  count: number;
}

/** "ManageRoles" -> "Manage Roles"; "View" -> "View". */
export function humanize(segment: string): string {
  return segment
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Parse one permission name. Drops a leading "Pages" group prefix if present. */
export function parsePermission(name: string): ParsedPermission {
  let parts = name.split('.');
  if (parts[0] === 'Pages') parts = parts.slice(1);

  const module = parts[0] ?? name;
  const action = parts.length > 1 ? parts[parts.length - 1] : '';
  const entity = parts.slice(1, -1).join(' / ');

  return {
    name,
    module,
    entity,
    action,
    actionLabel: action ? humanize(action) : humanize(module),
  };
}

/** Group a flat permission list into modules → entities → actions. */
export function buildPermissionModules(names: readonly string[]): PermissionModule[] {
  const modules = new Map<string, Map<string, ParsedPermission[]>>();

  for (const name of names) {
    const p = parsePermission(name);
    if (!modules.has(p.module)) modules.set(p.module, new Map());
    const groups = modules.get(p.module)!;
    if (!groups.has(p.entity)) groups.set(p.entity, []);
    groups.get(p.entity)!.push(p);
  }

  return [...modules.entries()]
    .map(([module, groupMap]) => {
      const groups: PermissionGroup[] = [...groupMap.entries()]
        .map(([entity, permissions]) => ({
          entity,
          entityLabel: entity ? humanize(entity) : 'General',
          permissions: permissions.sort((a, b) => a.actionLabel.localeCompare(b.actionLabel)),
        }))
        .sort((a, b) => a.entityLabel.localeCompare(b.entityLabel));
      const count = groups.reduce((n, g) => n + g.permissions.length, 0);
      return { module, moduleLabel: humanize(module), groups, count };
    })
    .sort((a, b) => a.moduleLabel.localeCompare(b.moduleLabel));
}

/** Case-insensitive filter over the parsed name/labels. */
export function permissionMatches(p: ParsedPermission, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    p.name.toLowerCase().includes(q) ||
    p.actionLabel.toLowerCase().includes(q) ||
    p.entity.toLowerCase().includes(q) ||
    p.module.toLowerCase().includes(q)
  );
}
