import { InjectionToken, Provider } from '@angular/core';

import { MenuNode } from './menu.model';

/**
 * Multi-provider of menu contributions. Each module contributes an array of
 * top-level nodes; MenuService merges them all into one tree.
 */
export const MENU_CONTRIBUTIONS = new InjectionToken<MenuNode[][]>('MENU_CONTRIBUTIONS');

/** Register a module's menu nodes. Use in app config / route providers. */
export function provideMenu(...nodes: MenuNode[]): Provider {
  return { provide: MENU_CONTRIBUTIONS, useValue: nodes, multi: true };
}
