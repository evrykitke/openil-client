import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';
import { providePrimeNG } from 'primeng/config';

import { AppPreset } from './core/theme/primeng-preset';
import { routes } from './app.routes';
import { API_BASE_URL } from './core/api/service-proxies';
import { authInterceptor } from './core/auth/auth.interceptor';
import { provideMenu } from './core/menu/menu.tokens';
import { dashboardMenu } from './features/dashboard/dashboard.menu';
import { administrationMenu } from './features/administration/administration.menu';
import { demoMenu } from './features/demo/demo.menu';
import { hostMenu } from './features/host/host.menu';
import { accountingMenu } from './features/accounting/accounting.menu';
import { approvalsMenu } from './features/approvals/approvals.menu';
import { inventoryMenu } from './features/inventory/inventory.menu';
import { procurementMenu } from './features/procurement/procurement.menu';
// power-tools:menu-imports

/** Base URL of the Rust API (server default port is 3000). */
const apiBaseUrl = 'http://localhost:3000';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withViewTransitions()),
    provideHttpClient(withInterceptors([authInterceptor])),
    { provide: API_BASE_URL, useValue: apiBaseUrl },

    // PrimeNG — default component library (tables, trees, datepickers, …).
    // cssLayer keeps Tailwind utilities able to override PrimeNG styles;
    // dark mode follows the same `.dark` class as the Tailwind theme.
    providePrimeNG({
      theme: {
        preset: AppPreset,
        options: {
          darkModeSelector: '.dark',
          cssLayer: { name: 'primeng', order: 'theme, base, primeng, components, utilities' },
        },
      },
    }),

    // Each module registers its own menu (modular, nested, permission-gated).
    provideMenu(dashboardMenu),
    provideMenu(administrationMenu),
    provideMenu(demoMenu),
    provideMenu(hostMenu),
    provideMenu(accountingMenu),
    provideMenu(approvalsMenu),
    provideMenu(inventoryMenu),
    provideMenu(procurementMenu),
    // power-tools:menu-providers
  ],
};
