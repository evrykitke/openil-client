import { inject, Injectable, signal } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  NavigationEnd,
  Router,
} from '@angular/router';
import { filter } from 'rxjs';

export interface Breadcrumb {
  label: string;
  /** Absolute route to navigate to; omit for the current (last) crumb. */
  url?: string;
}

/**
 * Builds the breadcrumb trail from the router tree on each navigation, reading
 * `data.breadcrumb` (string) off matched routes. A page can override the trail
 * for its view via `set()` (e.g. to append a record name like "INV-1042").
 */
@Injectable({ providedIn: 'root' })
export class BreadcrumbService {
  private readonly router = inject(Router);
  readonly breadcrumbs = signal<Breadcrumb[]>([]);

  constructor() {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(() => this.breadcrumbs.set(this.build(this.router.routerState.snapshot.root)));
  }

  /** Replace the trail for the current view. */
  set(crumbs: Breadcrumb[]): void {
    this.breadcrumbs.set(crumbs);
  }

  private build(root: ActivatedRouteSnapshot): Breadcrumb[] {
    const crumbs: Breadcrumb[] = [];
    let url = '';

    for (let route: ActivatedRouteSnapshot | null = root; route; route = route.firstChild) {
      const segment = route.url.map((s) => s.path).join('/');
      if (segment) url += `/${segment}`;

      const label = route.data['breadcrumb'] as string | undefined;
      if (label && !crumbs.some((c) => c.label === label)) {
        crumbs.push({ label, url });
      }
    }

    // Last crumb is the current page — drop its link.
    if (crumbs.length) delete crumbs[crumbs.length - 1].url;
    return crumbs;
  }
}
