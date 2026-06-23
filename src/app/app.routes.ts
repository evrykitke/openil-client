import { Routes } from '@angular/router';

import { MainLayout } from './layout/main-layout/main-layout';
import { AuthLayout } from './auth/auth-layout/auth-layout';
import { authGuard, guestGuard } from './core/auth/auth.guard';
import { permissionGuard } from './core/auth/permission.guard';
import { AppPermissions } from './core/auth/permissions';

export const routes: Routes = [
  // Public landing page
  {
    path: '',
    pathMatch: 'full',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
  },

  // Public auth pages
  {
    path: '',
    component: AuthLayout,
    canActivate: [guestGuard],
    children: [
      { path: 'login', loadComponent: () => import('./auth/login/login').then((m) => m.Login) },
      {
        path: 'register',
        loadComponent: () => import('./auth/register/register').then((m) => m.Register),
      },
      {
        path: 'reset-password',
        loadComponent: () =>
          import('./auth/reset-password/reset-password').then((m) => m.ResetPassword),
      },
    ],
  },

  // Authenticated app shell
  {
    path: '',
    component: MainLayout,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'demo/demo-forms',
        data: { breadcrumb: 'DemoForms' },
        canActivate: [permissionGuard(AppPermissions.Demo.DemoForms.View)],
        loadComponent: () =>
          import('./features/demo/demo-forms/demo-forms').then((c) => c.DemoForms),
      },
      {
        path: 'demo/demo-forms/new',
        data: { breadcrumb: 'New demo_form' },
        canActivate: [permissionGuard(AppPermissions.Demo.DemoForms.Create)],
        loadComponent: () =>
          import('./features/demo/demo-forms/demo-form-create').then((c) => c.DemoFormCreate),
      },
      {
        path: 'demo/demo-forms/:id/edit',
        data: { breadcrumb: 'Edit demo_form' },
        canActivate: [permissionGuard(AppPermissions.Demo.DemoForms.Edit)],
        loadComponent: () =>
          import('./features/demo/demo-forms/demo-form-edit').then((c) => c.DemoFormEdit),
      },
      // power-tools:routes
      {
        path: 'dashboard',
        data: { breadcrumb: 'Dashboard' },
        loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'profile',
        data: { breadcrumb: 'My profile' },
        loadComponent: () => import('./features/profile/profile').then((m) => m.Profile),
      },
      {
        path: 'host',
        data: { breadcrumb: 'Host' },
        canActivate: [permissionGuard(AppPermissions.Host.Tenants.View)],
        children: [
          {
            path: '',
            pathMatch: 'full',
            data: { breadcrumb: 'Overview' },
            loadComponent: () =>
              import('./features/host/overview/host-overview').then((m) => m.HostOverview),
          },
          {
            path: 'tenants',
            data: { breadcrumb: 'Tenants' },
            canActivate: [permissionGuard(AppPermissions.Host.Tenants.View)],
            loadComponent: () =>
              import('./features/host/tenants/host-tenants').then((m) => m.HostTenants),
          },
        ],
      },
      {
        path: 'admin',
        data: { breadcrumb: 'Administration' },
        children: [
          {
            path: 'users',
            data: { breadcrumb: 'Users' },
            canActivate: [permissionGuard(AppPermissions.Administration.Users.View)],
            loadComponent: () =>
              import('./features/administration/users/users').then((m) => m.Users),
          },
          {
            path: 'users/new',
            data: { breadcrumb: 'New user' },
            canActivate: [permissionGuard(AppPermissions.Administration.Users.Create)],
            loadComponent: () =>
              import('./features/administration/users/user-create').then((m) => m.UserCreate),
          },
          {
            path: 'users/:id/edit',
            data: { breadcrumb: 'Edit user' },
            canActivate: [permissionGuard(AppPermissions.Administration.Users.Edit)],
            loadComponent: () =>
              import('./features/administration/users/user-edit').then((m) => m.UserEdit),
          },
          {
            path: 'roles',
            data: { breadcrumb: 'Roles' },
            canActivate: [permissionGuard(AppPermissions.Administration.Roles.View)],
            loadComponent: () =>
              import('./features/administration/roles/roles').then((m) => m.Roles),
          },
          {
            path: 'company',
            data: { breadcrumb: 'Company' },
            canActivate: [permissionGuard(AppPermissions.Administration.Company.View)],
            loadComponent: () =>
              import('./features/administration/company/company').then((m) => m.Company),
          },
          {
            path: 'settings',
            data: { breadcrumb: 'Settings' },
            canActivate: [permissionGuard(AppPermissions.Administration.Settings.View)],
            loadComponent: () =>
              import('./features/administration/settings/application-settings').then(
                (m) => m.ApplicationSettings,
              ),
          },
          {
            path: 'security',
            data: { breadcrumb: 'Security' },
            canActivate: [permissionGuard(AppPermissions.Administration.Security.View)],
            loadComponent: () =>
              import('./features/administration/security/security-settings').then(
                (m) => m.SecuritySettings,
              ),
          },
          {
            path: 'audit',
            data: { breadcrumb: 'Audit' },
            canActivate: [permissionGuard(AppPermissions.Administration.Audit.View)],
            loadComponent: () =>
              import('./features/administration/audit/audit').then((m) => m.Audit),
          },
        ],
      },
      {
        path: 'accounting',
        data: { breadcrumb: 'Accounting' },
        children: [
          {
            path: 'accounts',
            data: { breadcrumb: 'Chart of Accounts' },
            canActivate: [permissionGuard(AppPermissions.Accounting.Accounts.View)],
            loadComponent: () =>
              import('./features/accounting/accounts/accounts').then((m) => m.Accounts),
          },
          {
            path: 'accounts/new',
            data: { breadcrumb: 'New account' },
            canActivate: [permissionGuard(AppPermissions.Accounting.Accounts.Create)],
            loadComponent: () =>
              import('./features/accounting/accounts/account-create').then((m) => m.AccountCreate),
          },
          {
            path: 'accounts/:id/edit',
            data: { breadcrumb: 'Edit account' },
            canActivate: [permissionGuard(AppPermissions.Accounting.Accounts.Edit)],
            loadComponent: () =>
              import('./features/accounting/accounts/account-edit').then((m) => m.AccountEdit),
          },
          {
            path: 'currencies',
            data: { breadcrumb: 'Currencies' },
            canActivate: [permissionGuard(AppPermissions.Accounting.Currencies.View)],
            loadComponent: () =>
              import('./features/accounting/currencies/currencies').then((m) => m.Currencies),
          },
          {
            path: 'currencies/new',
            data: { breadcrumb: 'New currency' },
            canActivate: [permissionGuard(AppPermissions.Accounting.Currencies.Manage)],
            loadComponent: () =>
              import('./features/accounting/currencies/currency-create').then(
                (m) => m.CurrencyCreate,
              ),
          },
          {
            path: 'currencies/:id/edit',
            data: { breadcrumb: 'Edit currency' },
            canActivate: [permissionGuard(AppPermissions.Accounting.Currencies.Manage)],
            loadComponent: () =>
              import('./features/accounting/currencies/currency-edit').then((m) => m.CurrencyEdit),
          },
          {
            path: 'fiscal-years',
            data: { breadcrumb: 'Fiscal Years' },
            canActivate: [permissionGuard(AppPermissions.Accounting.FiscalPeriods.View)],
            loadComponent: () =>
              import('./features/accounting/fiscal/fiscal-years').then((m) => m.FiscalYears),
          },
          {
            path: 'journal-entries',
            data: { breadcrumb: 'Journal Entries' },
            canActivate: [permissionGuard(AppPermissions.Accounting.JournalEntries.View)],
            loadComponent: () =>
              import('./features/accounting/journal/journal-entries').then((m) => m.JournalEntries),
          },
          {
            path: 'journal-entries/new',
            data: { breadcrumb: 'New journal entry' },
            canActivate: [permissionGuard(AppPermissions.Accounting.JournalEntries.Create)],
            loadComponent: () =>
              import('./features/accounting/journal/journal-entry-create').then(
                (m) => m.JournalEntryCreate,
              ),
          },
          {
            path: 'reports',
            data: { breadcrumb: 'Reports' },
            canActivate: [permissionGuard(AppPermissions.Accounting.Reports.View)],
            loadComponent: () =>
              import('./features/accounting/reports/reports').then((m) => m.Reports),
          },
        ],
      },
      {
        path: 'approvals',
        data: { breadcrumb: 'Approvals' },
        children: [
          {
            path: 'requests',
            data: { breadcrumb: 'Inbox' },
            canActivate: [permissionGuard(AppPermissions.Approvals.Requests.View)],
            loadComponent: () =>
              import('./features/approvals/requests/requests').then((m) => m.Requests),
          },
          {
            path: 'requests/:id',
            data: { breadcrumb: 'Review' },
            canActivate: [permissionGuard(AppPermissions.Approvals.Requests.View)],
            loadComponent: () =>
              import('./features/approvals/requests/request-review').then((m) => m.RequestReview),
          },
          {
            path: 'workflows',
            data: { breadcrumb: 'Workflows' },
            canActivate: [permissionGuard(AppPermissions.Approvals.Workflows.View)],
            loadComponent: () =>
              import('./features/approvals/workflows/workflows').then((m) => m.Workflows),
          },
          {
            path: 'workflows/new',
            data: { breadcrumb: 'New workflow' },
            canActivate: [permissionGuard(AppPermissions.Approvals.Workflows.Manage)],
            loadComponent: () =>
              import('./features/approvals/workflows/workflow-create').then(
                (m) => m.WorkflowCreate,
              ),
          },
          {
            path: 'workflows/:id/edit',
            data: { breadcrumb: 'Edit workflow' },
            canActivate: [permissionGuard(AppPermissions.Approvals.Workflows.Manage)],
            loadComponent: () =>
              import('./features/approvals/workflows/workflow-edit').then((m) => m.WorkflowEdit),
          },
        ],
      },
      {
        path: 'inventory',
        data: { breadcrumb: 'Inventory' },
        children: [
          {
            path: 'items',
            data: { breadcrumb: 'Items' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Items.View)],
            loadComponent: () => import('./features/inventory/items/items').then((m) => m.Items),
          },
          {
            path: 'items/new',
            data: { breadcrumb: 'New item' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Items.Manage)],
            loadComponent: () =>
              import('./features/inventory/items/item-create').then((m) => m.ItemCreate),
          },
          {
            path: 'items/:id/edit',
            data: { breadcrumb: 'Edit item' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Items.Manage)],
            loadComponent: () =>
              import('./features/inventory/items/item-edit').then((m) => m.ItemEdit),
          },
          {
            path: 'item-categories',
            data: { breadcrumb: 'Categories' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Items.View)],
            loadComponent: () =>
              import('./features/inventory/categories/categories').then((m) => m.Categories),
          },
          {
            path: 'item-categories/new',
            data: { breadcrumb: 'New category' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Items.Manage)],
            loadComponent: () =>
              import('./features/inventory/categories/category-create').then((m) => m.CategoryCreate),
          },
          {
            path: 'item-categories/:id/edit',
            data: { breadcrumb: 'Edit category' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Items.Manage)],
            loadComponent: () =>
              import('./features/inventory/categories/category-edit').then((m) => m.CategoryEdit),
          },
          {
            path: 'units-of-measure',
            data: { breadcrumb: 'Units of Measure' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Items.View)],
            loadComponent: () => import('./features/inventory/units/units').then((m) => m.Units),
          },
          {
            path: 'units-of-measure/new',
            data: { breadcrumb: 'New unit' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Items.Manage)],
            loadComponent: () =>
              import('./features/inventory/units/unit-create').then((m) => m.UnitCreate),
          },
          {
            path: 'units-of-measure/:id/edit',
            data: { breadcrumb: 'Edit unit' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Items.Manage)],
            loadComponent: () =>
              import('./features/inventory/units/unit-edit').then((m) => m.UnitEdit),
          },
          {
            path: 'warehouses',
            data: { breadcrumb: 'Warehouses' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Warehouses.View)],
            loadComponent: () =>
              import('./features/inventory/warehouses/warehouses').then((m) => m.Warehouses),
          },
          {
            path: 'warehouses/new',
            data: { breadcrumb: 'New warehouse' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Warehouses.Manage)],
            loadComponent: () =>
              import('./features/inventory/warehouses/warehouse-create').then((m) => m.WarehouseCreate),
          },
          {
            path: 'warehouses/:id/edit',
            data: { breadcrumb: 'Edit warehouse' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Warehouses.Manage)],
            loadComponent: () =>
              import('./features/inventory/warehouses/warehouse-edit').then((m) => m.WarehouseEdit),
          },
          {
            path: 'locations',
            data: { breadcrumb: 'Locations' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Warehouses.View)],
            loadComponent: () =>
              import('./features/inventory/locations/locations').then((m) => m.Locations),
          },
          {
            path: 'locations/new',
            data: { breadcrumb: 'New location' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Warehouses.Manage)],
            loadComponent: () =>
              import('./features/inventory/locations/location-create').then((m) => m.LocationCreate),
          },
          {
            path: 'locations/:id/edit',
            data: { breadcrumb: 'Edit location' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Warehouses.Manage)],
            loadComponent: () =>
              import('./features/inventory/locations/location-edit').then((m) => m.LocationEdit),
          },
          {
            path: 'stock-ledger',
            data: { breadcrumb: 'Stock Ledger' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Stock.View)],
            loadComponent: () =>
              import('./features/inventory/stock-ledger/stock-ledger').then((m) => m.StockLedger),
          },
          {
            path: 'stock-adjustments',
            data: { breadcrumb: 'Adjustments' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Stock.View)],
            loadComponent: () =>
              import('./features/inventory/adjustments/adjustments').then((m) => m.Adjustments),
          },
          {
            path: 'stock-adjustments/new',
            data: { breadcrumb: 'New adjustment' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Stock.Adjust)],
            loadComponent: () =>
              import('./features/inventory/adjustments/adjustment-create').then((m) => m.AdjustmentCreate),
          },
          {
            path: 'stock-adjustments/:id',
            data: { breadcrumb: 'Adjustment' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Stock.View)],
            loadComponent: () =>
              import('./features/inventory/adjustments/adjustment-detail').then((m) => m.AdjustmentDetail),
          },
          {
            path: 'stock-transfers',
            data: { breadcrumb: 'Transfers' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Stock.View)],
            loadComponent: () =>
              import('./features/inventory/transfers/transfers').then((m) => m.Transfers),
          },
          {
            path: 'stock-transfers/new',
            data: { breadcrumb: 'New transfer' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Stock.Manage)],
            loadComponent: () =>
              import('./features/inventory/transfers/transfer-create').then((m) => m.TransferCreate),
          },
          {
            path: 'stock-transfers/:id',
            data: { breadcrumb: 'Transfer' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Stock.View)],
            loadComponent: () =>
              import('./features/inventory/transfers/transfer-detail').then((m) => m.TransferDetail),
          },
          {
            path: 'boms',
            data: { breadcrumb: 'Bills of Materials' },
            canActivate: [permissionGuard(AppPermissions.Inventory.BOMs.View)],
            loadComponent: () => import('./features/inventory/boms/boms').then((m) => m.Boms),
          },
          {
            path: 'boms/new',
            data: { breadcrumb: 'New BOM' },
            canActivate: [permissionGuard(AppPermissions.Inventory.BOMs.Manage)],
            loadComponent: () =>
              import('./features/inventory/boms/bom-create').then((m) => m.BomCreate),
          },
          {
            path: 'boms/:id',
            data: { breadcrumb: 'BOM' },
            canActivate: [permissionGuard(AppPermissions.Inventory.BOMs.View)],
            loadComponent: () =>
              import('./features/inventory/boms/bom-detail').then((m) => m.BomDetail),
          },
          {
            path: 'replenishment-suggestions',
            data: { breadcrumb: 'Replenishment' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Replenishment.View)],
            loadComponent: () =>
              import('./features/inventory/replenishment/replenishment').then((m) => m.Replenishment),
          },
          {
            path: 'reports',
            data: { breadcrumb: 'Reports' },
            canActivate: [permissionGuard(AppPermissions.Inventory.Reports.View)],
            loadComponent: () =>
              import('./features/inventory/reports/reports').then((m) => m.Reports),
          },
        ],
      },
      {
        path: 'procurement',
        data: { breadcrumb: 'Procurement' },
        children: [
          {
            path: 'suppliers',
            data: { breadcrumb: 'Suppliers' },
            canActivate: [permissionGuard(AppPermissions.Procurement.Suppliers.View)],
            loadComponent: () =>
              import('./features/procurement/suppliers/suppliers').then((m) => m.Suppliers),
          },
          {
            path: 'suppliers/new',
            data: { breadcrumb: 'New supplier' },
            canActivate: [permissionGuard(AppPermissions.Procurement.Suppliers.Manage)],
            loadComponent: () =>
              import('./features/procurement/suppliers/supplier-create').then((m) => m.SupplierCreate),
          },
          {
            path: 'suppliers/:id/edit',
            data: { breadcrumb: 'Edit supplier' },
            canActivate: [permissionGuard(AppPermissions.Procurement.Suppliers.Manage)],
            loadComponent: () =>
              import('./features/procurement/suppliers/supplier-edit').then((m) => m.SupplierEdit),
          },
          {
            path: 'requisitions',
            data: { breadcrumb: 'Requisitions' },
            canActivate: [permissionGuard(AppPermissions.Procurement.Requisitions.View)],
            loadComponent: () =>
              import('./features/procurement/requisitions/requisitions').then((m) => m.Requisitions),
          },
          {
            path: 'requisitions/new',
            data: { breadcrumb: 'New requisition' },
            canActivate: [permissionGuard(AppPermissions.Procurement.Requisitions.Create)],
            loadComponent: () =>
              import('./features/procurement/requisitions/requisition-create').then(
                (m) => m.RequisitionCreate,
              ),
          },
          {
            path: 'requisitions/:id',
            data: { breadcrumb: 'Requisition' },
            canActivate: [permissionGuard(AppPermissions.Procurement.Requisitions.View)],
            loadComponent: () =>
              import('./features/procurement/requisitions/requisition-detail').then(
                (m) => m.RequisitionDetail,
              ),
          },
          {
            path: 'rfqs',
            data: { breadcrumb: 'RFQs' },
            canActivate: [permissionGuard(AppPermissions.Procurement.RFQs.View)],
            loadComponent: () => import('./features/procurement/rfqs/rfqs').then((m) => m.Rfqs),
          },
          {
            path: 'rfqs/new',
            data: { breadcrumb: 'New RFQ' },
            canActivate: [permissionGuard(AppPermissions.Procurement.RFQs.Create)],
            loadComponent: () =>
              import('./features/procurement/rfqs/rfq-create').then((m) => m.RfqCreate),
          },
          {
            path: 'rfqs/:id',
            data: { breadcrumb: 'RFQ' },
            canActivate: [permissionGuard(AppPermissions.Procurement.RFQs.View)],
            loadComponent: () =>
              import('./features/procurement/rfqs/rfq-detail').then((m) => m.RfqDetail),
          },
          {
            path: 'purchase-orders',
            data: { breadcrumb: 'Purchase Orders' },
            canActivate: [permissionGuard(AppPermissions.Procurement.PurchaseOrders.View)],
            loadComponent: () =>
              import('./features/procurement/purchase-orders/purchase-orders').then(
                (m) => m.PurchaseOrders,
              ),
          },
          {
            path: 'purchase-orders/new',
            data: { breadcrumb: 'New purchase order' },
            canActivate: [permissionGuard(AppPermissions.Procurement.PurchaseOrders.Create)],
            loadComponent: () =>
              import('./features/procurement/purchase-orders/purchase-order-create').then(
                (m) => m.PurchaseOrderCreate,
              ),
          },
          {
            path: 'purchase-orders/:id',
            data: { breadcrumb: 'Purchase order' },
            canActivate: [permissionGuard(AppPermissions.Procurement.PurchaseOrders.View)],
            loadComponent: () =>
              import('./features/procurement/purchase-orders/purchase-order-detail').then(
                (m) => m.PurchaseOrderDetail,
              ),
          },
          {
            path: 'goods-receipts',
            data: { breadcrumb: 'Goods Receipts' },
            canActivate: [permissionGuard(AppPermissions.Procurement.GoodsReceipts.View)],
            loadComponent: () =>
              import('./features/procurement/goods-receipts/goods-receipts').then(
                (m) => m.GoodsReceipts,
              ),
          },
          {
            path: 'goods-receipts/new',
            data: { breadcrumb: 'New goods receipt' },
            canActivate: [permissionGuard(AppPermissions.Procurement.GoodsReceipts.Create)],
            loadComponent: () =>
              import('./features/procurement/goods-receipts/goods-receipt-create').then(
                (m) => m.GoodsReceiptCreate,
              ),
          },
          {
            path: 'goods-receipts/:id',
            data: { breadcrumb: 'Goods receipt' },
            canActivate: [permissionGuard(AppPermissions.Procurement.GoodsReceipts.View)],
            loadComponent: () =>
              import('./features/procurement/goods-receipts/goods-receipt-detail').then(
                (m) => m.GoodsReceiptDetail,
              ),
          },
          {
            path: 'supplier-invoices',
            data: { breadcrumb: 'Supplier Invoices' },
            canActivate: [permissionGuard(AppPermissions.Procurement.Invoices.View)],
            loadComponent: () =>
              import('./features/procurement/invoices/invoices').then((m) => m.Invoices),
          },
          {
            path: 'supplier-invoices/new',
            data: { breadcrumb: 'New invoice' },
            canActivate: [permissionGuard(AppPermissions.Procurement.Invoices.Create)],
            loadComponent: () =>
              import('./features/procurement/invoices/invoice-create').then((m) => m.InvoiceCreate),
          },
          {
            path: 'supplier-invoices/:id',
            data: { breadcrumb: 'Invoice' },
            canActivate: [permissionGuard(AppPermissions.Procurement.Invoices.View)],
            loadComponent: () =>
              import('./features/procurement/invoices/invoice-detail').then((m) => m.InvoiceDetail),
          },
        ],
      },
      // In-shell 404 for any unknown authenticated route
      {
        path: '**',
        data: { breadcrumb: 'Not found' },
        loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound),
      },
    ],
  },
];
