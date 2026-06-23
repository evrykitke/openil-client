import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { ModalHost } from './shared/ui/modal/modal-host';
import { ToastHost } from './shared/ui/toast/toast-host';
import { ThemeService } from './core/services/theme.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ModalHost, ToastHost],
  template: '<router-outlet /><app-modal-host /><app-toast-host />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  // Construct the appearance controller at bootstrap so the theme/palette
  // classes are applied app-wide before first paint (incl. auth pages).
  private readonly theme = inject(ThemeService);
}
