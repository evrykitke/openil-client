/**
 * Compute a field-level diff between two audit snapshots (`state_before` /
 * `state_after`, the JSON copies stored on each audit entry). Drives the
 * "what changed" panel in the audit timeline.
 */

export type DiffKind = 'added' | 'removed' | 'changed';

export interface FieldDiff {
  field: string;
  /** Value before the action (undefined when the field was added). */
  from: unknown;
  /** Value after the action (undefined when the field was removed). */
  to: unknown;
  kind: DiffKind;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function equal(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/**
 * Diff two snapshots. Either side may be null/undefined (create has no
 * `before`, delete has no `after`). Compares only top-level fields — entity
 * DTOs are flat — and humanizes nothing (the template formats values).
 */
export function computeAuditDiff(before: unknown, after: unknown): FieldDiff[] {
  const b = isObject(before) ? before : {};
  const a = isObject(after) ? after : {};
  const keys = new Set<string>([...Object.keys(b), ...Object.keys(a)]);

  const diffs: FieldDiff[] = [];
  for (const field of keys) {
    const from = b[field];
    const to = a[field];
    const inBefore = field in b;
    const inAfter = field in a;

    if (inBefore && inAfter) {
      if (!equal(from, to)) diffs.push({ field, from, to, kind: 'changed' });
    } else if (inAfter) {
      diffs.push({ field, from: undefined, to, kind: 'added' });
    } else {
      diffs.push({ field, from, to: undefined, kind: 'removed' });
    }
  }
  return diffs.sort((x, y) => x.field.localeCompare(y.field));
}

/** Render a snapshot value for display (objects/arrays as compact JSON). */
export function formatValue(v: unknown): string {
  if (v === undefined || v === null || v === '') return '—';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}
