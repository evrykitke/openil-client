import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** In-shell 404 for unknown authenticated routes. */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <div class="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p class="font-display text-6xl font-bold text-primary-600">404</p>
      <h1 class="mt-2 text-xl font-semibold text-content">Page not found</h1>
      <p class="mt-1 max-w-sm text-sm text-muted">
        The page you're looking for doesn't exist or may have been moved.
      </p>
      <a routerLink="/dashboard" class="btn-primary mt-4">Back to dashboard</a>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFound {}
