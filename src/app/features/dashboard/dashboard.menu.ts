import { LayoutDashboard } from 'lucide-angular';

import { MenuNode } from '../../core/menu/menu.model';

/** Dashboard's own menu contribution. */
export const dashboardMenu: MenuNode = {
  label: 'Dashboard',
  icon: LayoutDashboard,
  route: '/dashboard',
  order: 0,
};
