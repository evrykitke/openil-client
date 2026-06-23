import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Menu, Search, LucideAngularModule } from 'lucide-angular';

import { LayoutService } from '../../core/services/layout.service';
import { UserMenu } from '../user-menu/user-menu';
import { Breadcrumbs } from '../breadcrumbs/breadcrumbs';
import { ThemeMenu } from '../theme-menu/theme-menu';
import { NotificationMenu } from '../notification-menu/notification-menu';

@Component({
  selector: 'app-topbar',
  imports: [LucideAngularModule, UserMenu, Breadcrumbs, ThemeMenu, NotificationMenu],
  templateUrl: './topbar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Topbar {
  protected readonly layout = inject(LayoutService);
  protected readonly Icons = { Menu, Search };
}
