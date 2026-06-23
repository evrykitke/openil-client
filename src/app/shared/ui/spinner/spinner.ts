import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Lightweight inline loading spinner. Size in px; inherits currentColor. */
@Component({
  selector: 'app-spinner',
  template: `
    <svg
      class="animate-spin"
      [style.width.px]="size()"
      [style.height.px]="size()"
      viewBox="0 0 24 24"
      fill="none"
      role="status"
      aria-label="Loading"
    >
      <circle class="opacity-20" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3"></circle>
      <path class="opacity-90" d="M22 12a10 10 0 0 1-10 10" stroke="currentColor" stroke-width="3" stroke-linecap="round"></path>
    </svg>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Spinner {
  readonly size = input(16);
}
