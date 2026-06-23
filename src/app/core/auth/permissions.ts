/**
 * Permission catalog — mirrors the backend (crates/core/domain/src/permissions.rs).
 * Names follow ABP / ASP.NET Zero `Pages.<Module>.<Action>`. Keep in sync with
 * the backend; the live catalog is also available via RolesClient.listPermissions().
 */
export const AppPermissions = {
  Administration: {
    Users: {
      View: 'Pages.Administration.Users.View',
      Create: 'Pages.Administration.Users.Create',
      ManageRoles: 'Pages.Administration.Users.ManageRoles',
      Edit: 'Pages.Administration.Users.Edit',
      Delete: 'Pages.Administration.Users.Delete',
    },
    Roles: {
      View: 'Pages.Administration.Roles.View',
      Create: 'Pages.Administration.Roles.Create',
    },
    Company: {
      View: 'Pages.Administration.Company.View',
      Edit: 'Pages.Administration.Company.Edit',
    },
    Settings: {
      View: 'Pages.Administration.Settings.View',
      Edit: 'Pages.Administration.Settings.Edit',
    },
    Security: {
      View: 'Pages.Administration.Security.View',
      Edit: 'Pages.Administration.Security.Edit',
    },
    Audit: {
      View: 'Pages.Administration.Audit.View',
    },
  },
  Demo: {
    DemoForms: {
      View: 'Pages.Demo.DemoForms.View',
      Create: 'Pages.Demo.DemoForms.Create',
      Edit: 'Pages.Demo.DemoForms.Edit',
      Delete: 'Pages.Demo.DemoForms.Delete',
    },
  },
  Accounting: {
    Accounts: {
      View: 'Pages.Accounting.Accounts.View',
      Create: 'Pages.Accounting.Accounts.Create',
      Edit: 'Pages.Accounting.Accounts.Edit',
      Delete: 'Pages.Accounting.Accounts.Delete',
    },
    Currencies: {
      View: 'Pages.Accounting.Currencies.View',
      Manage: 'Pages.Accounting.Currencies.Manage',
    },
    FiscalPeriods: {
      View: 'Pages.Accounting.FiscalPeriods.View',
      Manage: 'Pages.Accounting.FiscalPeriods.Manage',
    },
    JournalEntries: {
      View: 'Pages.Accounting.JournalEntries.View',
      Create: 'Pages.Accounting.JournalEntries.Create',
      Reverse: 'Pages.Accounting.JournalEntries.Reverse',
    },
    Reports: {
      View: 'Pages.Accounting.Reports.View',
    },
  },
  Approvals: {
    Workflows: {
      View: 'Pages.Approvals.Workflows.View',
      Manage: 'Pages.Approvals.Workflows.Manage',
    },
    Requests: {
      View: 'Pages.Approvals.Requests.View',
      Act: 'Pages.Approvals.Requests.Act',
    },
  },
  Inventory: {
    Items: {
      View: 'Pages.Inventory.Items.View',
      Manage: 'Pages.Inventory.Items.Manage',
    },
    Warehouses: {
      View: 'Pages.Inventory.Warehouses.View',
      Manage: 'Pages.Inventory.Warehouses.Manage',
    },
    Stock: {
      View: 'Pages.Inventory.Stock.View',
      Manage: 'Pages.Inventory.Stock.Manage',
      Adjust: 'Pages.Inventory.Stock.Adjust',
    },
    Costing: {
      View: 'Pages.Inventory.Costing.View',
      Manage: 'Pages.Inventory.Costing.Manage',
    },
    Replenishment: {
      View: 'Pages.Inventory.Replenishment.View',
      Manage: 'Pages.Inventory.Replenishment.Manage',
    },
    BOMs: {
      View: 'Pages.Inventory.BOMs.View',
      Manage: 'Pages.Inventory.BOMs.Manage',
    },
    Reports: {
      View: 'Pages.Inventory.Reports.View',
    },
  },
  Procurement: {
    Suppliers: {
      View: 'Pages.Procurement.Suppliers.View',
      Manage: 'Pages.Procurement.Suppliers.Manage',
    },
    Requisitions: {
      View: 'Pages.Procurement.Requisitions.View',
      Create: 'Pages.Procurement.Requisitions.Create',
      Submit: 'Pages.Procurement.Requisitions.Submit',
      Approve: 'Pages.Procurement.Requisitions.Approve',
    },
    RFQs: {
      View: 'Pages.Procurement.RFQs.View',
      Create: 'Pages.Procurement.RFQs.Create',
      Manage: 'Pages.Procurement.RFQs.Manage',
    },
    PurchaseOrders: {
      View: 'Pages.Procurement.PurchaseOrders.View',
      Create: 'Pages.Procurement.PurchaseOrders.Create',
      Approve: 'Pages.Procurement.PurchaseOrders.Approve',
      Manage: 'Pages.Procurement.PurchaseOrders.Manage',
    },
    GoodsReceipts: {
      View: 'Pages.Procurement.GoodsReceipts.View',
      Create: 'Pages.Procurement.GoodsReceipts.Create',
      Approve: 'Pages.Procurement.GoodsReceipts.Approve',
      Post: 'Pages.Procurement.GoodsReceipts.Post',
    },
    Invoices: {
      View: 'Pages.Procurement.Invoices.View',
      Create: 'Pages.Procurement.Invoices.Create',
      Match: 'Pages.Procurement.Invoices.Match',
      Approve: 'Pages.Procurement.Invoices.Approve',
    },
    Matching: {
      View: 'Pages.Procurement.Matching.View',
    },
  },
  // Host control-plane — only the reserved host tenant's operator holds these
  // (kept out of the standard tenant catalog on the backend).
  Host: {
    Tenants: {
      View: 'Pages.Host.Tenants.View',
      Create: 'Pages.Host.Tenants.Create',
      Manage: 'Pages.Host.Tenants.Manage',
    },
  },
// power-tools:permissions
} as const;
