import { Building2, Gauge, Server } from 'lucide-angular';

import { MenuNode } from '../../core/menu/menu.model';
import { AppPermissions } from '../../core/auth/permissions';

/**
 * Host — the platform control plane. Only the reserved host tenant's operator
 * holds `Pages.Host.Tenants.*`, so this whole group is hidden for ordinary
 * tenant users (the menu auto-hides groups with no visible children).
 */
export const hostMenu: MenuNode = {
  label: 'Host',
  icon: Server,
  order: 95,
  permission: AppPermissions.Host.Tenants.View,
  children: [
    {
      label: 'Overview',
      icon: Gauge,
      route: '/host',
      permission: AppPermissions.Host.Tenants.View,
    },
    {
      label: 'Tenants',
      icon: Building2,
      route: '/host/tenants',
      permission: AppPermissions.Host.Tenants.View,
    },
  ],
};
