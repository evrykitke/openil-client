import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  ChevronDown,
  LogOut,
  Settings,
  User,
  LucideAngularModule,
} from 'lucide-angular';

import { AuthService } from '../../core/auth/auth.service';
import { isObservable } from 'rxjs';

@Component({
  selector: 'app-user-menu',
  imports: [LucideAngularModule, RouterLink],
  templateUrl: './user-menu.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserMenu {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly open = signal(false);
  protected readonly Icons = { ChevronDown, User, Settings, LogOut };

  /** Current signed-in user (derived from the JWT claims + stored email). */
  protected readonly user = this.auth.currentUser;

  toggle(): void {
    this.open.update((v) => !v);
  }

  close(): void {
    this.open.set(false);
  }

  logout(): void {
    this.close();
    const result = this.auth.logout();
    const done = () => this.router.navigateByUrl('/login');
    if (isObservable(result)) {
      result.subscribe({ next: done, error: done });
    } else {
      done();
    }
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
