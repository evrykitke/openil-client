import { NgComponentOutlet, NgTemplateOutlet, DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  HostListener,
  inject,
} from '@angular/core';
import { LucideAngularModule, X } from 'lucide-angular';

import { ModalService } from './modal.service';
import { type OverlayInstance } from './modal.model';

/** Selector for tabbable elements used by the focus trap. */
const FOCUSABLE =
  'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Single overlay host — mount once near the app root. Renders the modal stack
 * owned by {@link ModalService}, and handles backdrop/ESC close, body scroll
 * lock, and a focus trap that restores focus to the opener on close.
 */
@Component({
  selector: 'app-modal-host',
  imports: [NgComponentOutlet, NgTemplateOutlet, LucideAngularModule],
  templateUrl: './modal-host.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModalHost {
  private readonly modal = inject(ModalService);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly doc = inject(DOCUMENT);

  protected readonly stack = this.modal.stack;
  protected readonly Icons = { X };

  /** Element focused before the first modal opened — restored when all close. */
  private restoreFocusTo: HTMLElement | null = null;

  constructor() {
    // Lock body scroll while any modal is open; restore opener focus when empty.
    effect(() => {
      const open = this.stack().length > 0;
      this.doc.body.style.overflow = open ? 'hidden' : '';
      if (open && !this.restoreFocusTo) {
        this.restoreFocusTo = this.doc.activeElement as HTMLElement | null;
      } else if (!open && this.restoreFocusTo) {
        const target = this.restoreFocusTo;
        this.restoreFocusTo = null;
        queueMicrotask(() => target.focus?.());
      }
    });

    // Move focus into the top panel after it renders.
    effect(() => {
      const stack = this.stack();
      if (!stack.length || stack[stack.length - 1].closing()) return;
      queueMicrotask(() => {
        const panel = this.topPanel();
        if (panel && !panel.contains(this.doc.activeElement)) this.focusFirst(panel);
      });
    });
  }

  protected onBackdrop(instance: OverlayInstance): void {
    if (instance.config.dismissable && !instance.closing()) instance.ref.dismiss();
  }

  protected panelClass(m: OverlayInstance): string {
    const base = m.config.kind === 'sheet' ? 'modal-sheet' : 'modal-panel';
    const size = `${base}-${m.config.size}`;
    const side = m.config.kind === 'sheet' && m.config.side === 'left' ? 'modal-sheet-left' : '';
    const motion = m.closing() ? 'is-leaving' : 'is-entering';
    return `${base} ${size} ${side} ${motion}`;
  }

  @HostListener('document:keydown', ['$event'])
  protected onKeydown(event: KeyboardEvent): void {
    const stack = this.stack();
    if (!stack.length) return;
    const top = stack[stack.length - 1];

    if (event.key === 'Escape') {
      if (top.config.dismissable && !top.closing()) {
        event.stopPropagation();
        top.ref.dismiss();
      }
      return;
    }

    if (event.key === 'Tab') {
      const panel = this.topPanel();
      if (!panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (n) => n.offsetParent !== null || n === this.doc.activeElement,
      );
      if (!items.length) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = this.doc.activeElement;
      if (!panel.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  private topPanel(): HTMLElement | null {
    const panels = this.el.nativeElement.querySelectorAll<HTMLElement>('[data-modal-panel]');
    return panels.length ? panels[panels.length - 1] : null;
  }

  private focusFirst(panel: HTMLElement): void {
    const first = panel.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? panel).focus();
  }
}
