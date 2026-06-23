import { type LucideIconData } from 'lucide-angular';

/**
 * A navigation node. Modules declare these and register them via `provideMenu`.
 * Nodes nest arbitrarily: a node with `children` is a group/root module (e.g.
 * "Administration"); a node with `route` is a navigable leaf.
 */
export interface MenuNode {
  label: string;
  icon?: LucideIconData;
  /** Navigable leaf target. Groups omit this. */
  route?: string;
  /** Backend permission gating this node (ABP `Pages.<Module>.<Action>`). */
  permission?: string;
  /** Sort order among siblings (lower first; default 100). */
  order?: number;
  badge?: string | number;
  children?: MenuNode[];
  /** Stable id assigned by MenuService (path of labels) — do not set manually. */
  id?: string;
}
