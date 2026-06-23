import { Landmark } from 'lucide-angular';

import { MenuNode } from '../../core/menu/menu.model';
import { AppPermissions } from '../../core/auth/permissions';

/**
 * Accounting — the General Ledger module. Each leaf is permission-gated so the
 * group only appears for users who can see at least one child.
 */
export const accountingMenu: MenuNode = {
  label: 'Accounting',
  icon: Landmark,
  order: 5,
  children: [
    {
      label: 'Chart of Accounts',
      route: '/accounting/accounts',
      permission: AppPermissions.Accounting.Accounts.View,
    },
    {
      label: 'Currencies',
      route: '/accounting/currencies',
      permission: AppPermissions.Accounting.Currencies.View,
    },
    {
      label: 'Fiscal Years',
      route: '/accounting/fiscal-years',
      permission: AppPermissions.Accounting.FiscalPeriods.View,
    },
    {
      label: 'Journal Entries',
      route: '/accounting/journal-entries',
      permission: AppPermissions.Accounting.JournalEntries.View,
    },
    {
      label: 'Reports',
      route: '/accounting/reports',
      permission: AppPermissions.Accounting.Reports.View,
    },
  ],
};
