import { ShoppingCart } from 'lucide-angular';

import { MenuNode } from '../../core/menu/menu.model';
import { AppPermissions } from '../../core/auth/permissions';

/**
 * Procurement — the source-to-pay module. Suppliers, then the document chain
 * requisition → RFQ → purchase order → goods receipt → supplier invoice. Each
 * leaf is permission-gated so the group only appears for users who can see a child.
 */
export const procurementMenu: MenuNode = {
  label: 'Procurement',
  icon: ShoppingCart,
  order: 8,
  children: [
    {
      label: 'Suppliers',
      route: '/procurement/suppliers',
      permission: AppPermissions.Procurement.Suppliers.View,
    },
    {
      label: 'Requisitions',
      route: '/procurement/requisitions',
      permission: AppPermissions.Procurement.Requisitions.View,
    },
    {
      label: 'RFQs',
      route: '/procurement/rfqs',
      permission: AppPermissions.Procurement.RFQs.View,
    },
    {
      label: 'Purchase Orders',
      route: '/procurement/purchase-orders',
      permission: AppPermissions.Procurement.PurchaseOrders.View,
    },
    {
      label: 'Goods Receipts',
      route: '/procurement/goods-receipts',
      permission: AppPermissions.Procurement.GoodsReceipts.View,
    },
    {
      label: 'Supplier Invoices',
      route: '/procurement/supplier-invoices',
      permission: AppPermissions.Procurement.Invoices.View,
    },
  ],
};
