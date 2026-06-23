import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  inject,
  signal,
} from '@angular/core';
import { Bell, Check, LucideAngularModule } from 'lucide-angular';

interface Notification {
  id: number;
  title: string;
  time: string;
}

/** Topbar notification bell + dropdown. Feed is a placeholder for now. */
@Component({
  selector: 'app-notification-menu',
  imports: [LucideAngularModule],
  templateUrl: './notification-menu.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationMenu {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly open = signal(false);
  protected readonly Icons = { Bell, Check };

  /** No real feed yet — wire to a notifications endpoint later. */
  protected readonly notifications = signal<Notification[]>([]);

  toggle(): void {
    this.open.update((v) => !v);
  }

  close(): void {
    this.open.set(false);
  }

  clearAll(): void {
    this.notifications.set([]);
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
