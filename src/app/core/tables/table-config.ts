/**
 * Table configuration types + interpreter helpers.
 *
 * The config is now **owned by the backend** (`GET /table-configs/{name}`) and
 * shipped as the generated `TableConfigDto` — the single source of truth for how
 * a list renders. This file re-exports those types, keeps the `ToolbarAction`
 * alias used by `page-toolbar`, and provides the small client-side interpreter
 * helpers: route-template expansion + a renderer registry escape hatch.
 */
import { type TableColumnDto, type TableActionDto } from '../api/service-proxies';

export type {
  TableConfigDto,
  TableColumnDto,
  TableActionDto,
  BadgeRuleDto,
  TableFeaturesDto,
  TableExportDto,
  TableImportDto,
} from '../api/service-proxies';

/** Toolbar action shape consumed by `page-toolbar` (same shape as a row action). */
export type ToolbarAction = TableActionDto;

/**
 * Expand a route template like `/admin/users/:id/edit` into a `routerLink` array,
 * substituting `:field` segments from the row. Returns `null` when no template.
 */
export function expandRoute(
  template: string | undefined,
  row: Record<string, unknown>,
): unknown[] | null {
  if (!template) return null;
  const parts = template
    .split('/')
    .filter((s) => s.length > 0)
    .map((seg) => (seg.startsWith(':') ? String(row[seg.slice(1)] ?? '') : seg));
  if (parts.length === 0) return ['/'];
  return ['/' + parts[0], ...parts.slice(1)];
}

/**
 * Renderer registry for `cellType`s beyond the built-in `date`/`badge`. The
 * backend names a renderer (e.g. `"json"`); add custom renderers here.
 */
export const CELL_RENDERERS: Record<string, (value: unknown, row: unknown) => string> = {
  json: (v) => (v == null ? '' : JSON.stringify(v)),
};

/** Pick the badge rule matching a cell value (stringified), if any. */
export function badgeFor(col: TableColumnDto, value: unknown) {
  return (col.badgeMap ?? []).find((r) => r.when === String(value)) ?? null;
}
