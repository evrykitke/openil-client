import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
  ChevronDown,
  Circle,
  LucideAngularModule,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-angular';

import { LayoutService } from '../../core/services/layout.service';
import { MenuService } from '../../core/menu/menu.service';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, LucideAngularModule, NgTemplateOutlet],
  templateUrl: './sidebar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar {
  protected readonly layout = inject(LayoutService);
  protected readonly menu = inject(MenuService);
  /** Permission-filtered navigation tree. */
  protected readonly tree = this.menu.tree;
  protected readonly Icons = { PanelLeftClose, PanelLeftOpen, X, ChevronDown, Circle };
}
