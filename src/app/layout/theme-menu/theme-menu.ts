import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  inject,
  signal,
} from '@angular/core';
import { Check, Moon, Palette, Sun, LucideAngularModule } from 'lucide-angular';

import { ThemeService, type Palette as PaletteId } from '../../core/services/theme.service';

/** Topbar appearance picker: light/dark mode + corporate color palette. */
@Component({
  selector: 'app-theme-menu',
  imports: [LucideAngularModule],
  templateUrl: './theme-menu.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemeMenu {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly theme = inject(ThemeService);

  protected readonly open = signal(false);
  protected readonly Icons = { Palette, Sun, Moon, Check };

  toggle(): void {
    this.open.update((v) => !v);
  }

  close(): void {
    this.open.set(false);
  }

  selectPalette(id: PaletteId): void {
    this.theme.setPalette(id);
  }

  @HostListener('document:click', ['$event.target'])
  onDocumentClick(target: EventTarget | null): void {
    if (this.open() && target instanceof Node && !this.host.nativeElement.contains(target)) {
      this.close();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close();
  }
}
