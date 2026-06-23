import { Boxes } from 'lucide-angular';

import { MenuNode } from '../../core/menu/menu.model';
import { AppPermissions } from '../../core/auth/permissions';

/**
 * Inventory — the stock-management module. Master data first, then the stock
 * movements and planning tools. Each leaf is permission-gated so the group only
 * appears for users who can see at least one child.
 */
export const inventoryMenu: MenuNode = {
  label: 'Inventory',
  icon: Boxes,
  order: 7,
  children: [
    { label: 'Items', route: '/inventory/items', permission: AppPermissions.Inventory.Items.View },
    {
      label: 'Categories',
      route: '/inventory/item-categories',
      permission: AppPermissions.Inventory.Items.View,
    },
    {
      label: 'Units of Measure',
      route: '/inventory/units-of-measure',
      permission: AppPermissions.Inventory.Items.View,
    },
    {
      label: 'Warehouses',
      route: '/inventory/warehouses',
      permission: AppPermissions.Inventory.Warehouses.View,
    },
    {
      label: 'Locations',
      route: '/inventory/locations',
      permission: AppPermissions.Inventory.Warehouses.View,
    },
    {
      label: 'Stock Ledger',
      route: '/inventory/stock-ledger',
      permission: AppPermissions.Inventory.Stock.View,
    },
    {
      label: 'Adjustments',
      route: '/inventory/stock-adjustments',
      permission: AppPermissions.Inventory.Stock.View,
    },
    {
      label: 'Transfers',
      route: '/inventory/stock-transfers',
      permission: AppPermissions.Inventory.Stock.View,
    },
    {
      label: 'Bills of Materials',
      route: '/inventory/boms',
      permission: AppPermissions.Inventory.BOMs.View,
    },
    {
      label: 'Replenishment',
      route: '/inventory/replenishment-suggestions',
      permission: AppPermissions.Inventory.Replenishment.View,
    },
    {
      label: 'Reports',
      route: '/inventory/reports',
      permission: AppPermissions.Inventory.Reports.View,
    },
  ],
};
