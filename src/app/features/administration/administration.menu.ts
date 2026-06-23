import { Building2, Lock, ScrollText, Settings2, ShieldCheck, SlidersHorizontal, Users } from 'lucide-angular';

import { MenuNode } from '../../core/menu/menu.model';
import { AppPermissions } from '../../core/auth/permissions';

/**
 * Administration — a root module. It groups admin features (Users, Roles, …);
 * add more children here as the module grows. Items can nest further if needed.
 */
export const administrationMenu: MenuNode = {
  label: 'Administration',
  icon: Settings2,
  order: 90,
  children: [
  // power-tools:menu
    {
      label: 'Users',
      icon: Users,
      route: '/admin/users',
      permission: AppPermissions.Administration.Users.View,
    },
    {
      label: 'Roles',
      icon: ShieldCheck,
      route: '/admin/roles',
      permission: AppPermissions.Administration.Roles.View,
    },
    {
      label: 'Company',
      icon: Building2,
      route: '/admin/company',
      permission: AppPermissions.Administration.Company.View,
    },
    {
      label: 'Settings',
      icon: SlidersHorizontal,
      route: '/admin/settings',
      permission: AppPermissions.Administration.Settings.View,
    },
    {
      label: 'Security',
      icon: Lock,
      route: '/admin/security',
      permission: AppPermissions.Administration.Security.View,
    },
    {
      label: 'Audit',
      icon: ScrollText,
      route: '/admin/audit',
      permission: AppPermissions.Administration.Audit.View,
    },
  ],
};
