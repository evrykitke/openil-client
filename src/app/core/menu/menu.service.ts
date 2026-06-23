import { computed, inject, Injectable, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { MenuNode } from './menu.model';
import { MENU_CONTRIBUTIONS } from './menu.tokens';

/**
 * Builds the navigation tree from every module's menu contribution, sorts it,
 * and filters it (recursively) against the signed-in user's permissions. Also
 * owns the expand/collapse state of group nodes.
 *
 * Top-level groups (modules) behave as an **accordion** — opening one collapses
 * the others. Nested sub-groups expand/collapse independently. The module
 * containing the active route is opened automatically on navigation.
 */
@Injectable({ providedIn: 'root' })
export class MenuService {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly contributions = inject(MENU_CONTRIBUTIONS, { optional: true }) ?? [];

  /** The single open top-level module (accordion), or null when all closed. */
  private readonly openTop = signal<string | null>(null);
  /** Nested sub-group ids the user has explicitly collapsed (default open). */
  private readonly collapsedSub = signal<ReadonlySet<string>>(new Set());
  /** Active route URL — reactive, so highlights update on navigation. */
  private readonly currentUrl = signal('');

  /** Flattened, ordered top-level nodes from all contributions. */
  private readonly roots = this.contributions.flat();

  /** Permission-filtered, id-stamped, ordered tree. Reactive to the session. */
  readonly tree = computed<MenuNode[]>(() => {
    this.auth.currentUser(); // depend on the session for re-evaluation
    return this.build(this.roots, '');
  });

  constructor() {
    this.currentUrl.set(this.router.url);
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(() => {
        this.currentUrl.set(this.router.url);
        this.openActiveModule();
      });
    this.openActiveModule();
  }

  isGroupOpen(id: string, level = 0): boolean {
    return level === 0 ? this.openTop() === id : !this.collapsedSub().has(id);
  }

  /** True when the active route lives somewhere inside this group's subtree. */
  isGroupActive(node: MenuNode): boolean {
    return this.containsUrl(node, this.currentUrl());
  }

  toggleGroup(id: string, level = 0): void {
    if (level === 0) {
      this.openTop.update((cur) => (cur === id ? null : id));
      return;
    }
    this.collapsedSub.update((set) => {
      const next = new Set(set);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  /** Expand the top-level module whose subtree contains the active route. */
  private openActiveModule(): void {
    const url = this.router.url;
    const match = this.tree().find((n) => !!n.children?.length && this.containsUrl(n, url));
    if (match) this.openTop.set(match.id ?? null);
  }

  private containsUrl(node: MenuNode, url: string): boolean {
    if (node.route && url.startsWith(node.route)) return true;
    return (node.children ?? []).some((child) => this.containsUrl(child, url));
  }

  private build(nodes: MenuNode[], parentPath: string): MenuNode[] {
    return nodes
      .map((node) => this.visible(node, parentPath))
      .filter((n): n is MenuNode => n !== null)
      .sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || a.label.localeCompare(b.label));
  }

  private visible(node: MenuNode, parentPath: string): MenuNode | null {
    if (node.permission && !this.auth.hasPermission(node.permission)) {
      return null;
    }
    const id = parentPath ? `${parentPath}/${node.label}` : node.label;

    if (node.children?.length) {
      const children = this.build(node.children, id);
      if (!children.length) return null; // hide empty groups
      return { ...node, id, children };
    }
    return { ...node, id };
  }
}
