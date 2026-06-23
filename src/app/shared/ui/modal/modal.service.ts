import { computed, inject, Injectable, Injector, signal, TemplateRef } from '@angular/core';

import { MODAL_DATA, MODAL_REF } from './modal.tokens';
import { ModalRef } from './modal-ref';
import {
  type AlertOptions,
  type ConfirmOptions,
  type ModalConfig,
  type ModalContent,
  type ModalKind,
  type OverlayInstance,
  type PromptOptions,
  type ResolvedConfig,
} from './modal.model';
import { ConfirmDialog } from './confirm-dialog';
import { AlertDialog } from './alert-dialog';
import { PromptDialog } from './prompt-dialog';

/** Time (ms) the leave animation runs before the overlay is removed from the DOM. */
const LEAVE_MS = 180;

/**
 * Custom modal system — dependency-free overlays rendered by `ModalHost`.
 * Open built-in dialogs ({@link confirm}, {@link alert}, {@link prompt}) or any
 * component / `TemplateRef` as a centered dialog ({@link open}) or edge sheet
 * ({@link openSheet}).
 */
@Injectable({ providedIn: 'root' })
export class ModalService {
  private readonly parentInjector = inject(Injector);
  private readonly _stack = signal<OverlayInstance[]>([]);

  /** Live, ordered list of open overlays (read-only; consumed by `ModalHost`). */
  readonly stack = this._stack.asReadonly();
  /** True while any modal is open. */
  readonly hasOpen = computed(() => this._stack().length > 0);

  private seq = 0;

  /** Yes/no confirmation. Resolves `true` only when the user accepts. */
  confirm(opts: ConfirmOptions): Promise<boolean> {
    const ref = this.open<boolean, ConfirmOptions>(ConfirmDialog, { data: opts, size: 'sm' });
    return ref.closed.then((result) => result === true);
  }

  /** Single-button notice. Resolves when acknowledged or dismissed. */
  alert(opts: AlertOptions): Promise<void> {
    const ref = this.open<void, AlertOptions>(AlertDialog, { data: opts, size: 'sm' });
    return ref.closed.then(() => undefined);
  }

  /** Single text input. Resolves the entered string, or `undefined` if cancelled. */
  prompt(opts: PromptOptions): Promise<string | undefined> {
    const ref = this.open<string, PromptOptions>(PromptDialog, { data: opts, size: 'sm' });
    return ref.closed;
  }

  /** Open arbitrary content as a centered dialog. */
  open<R = unknown, D = unknown>(content: ModalContent, config: ModalConfig<D> = {}): ModalRef<R, D> {
    return this.create<R, D>(content, config, 'dialog');
  }

  /** Open arbitrary content as an edge sheet (defaults to the right side). */
  openSheet<R = unknown, D = unknown>(
    content: ModalContent,
    config: ModalConfig<D> = {},
  ): ModalRef<R, D> {
    return this.create<R, D>(content, config, 'sheet');
  }

  private create<R, D>(
    content: ModalContent,
    config: ModalConfig<D>,
    kind: ModalKind,
  ): ModalRef<R, D> {
    const id = ++this.seq;
    const ref = new ModalRef<R, D>(id, (config.data ?? null) as D, (closedId) =>
      this.beginClose(closedId),
    );

    const resolved: ResolvedConfig<D> = {
      ...config,
      kind,
      size: config.size ?? 'md',
      side: config.side ?? 'right',
      dismissable: config.dismissable ?? true,
      showClose: config.showClose ?? true,
    };

    const injector = Injector.create({
      parent: this.parentInjector,
      providers: [
        { provide: MODAL_REF, useValue: ref },
        { provide: MODAL_DATA, useValue: config.data ?? null },
      ],
    });

    const instance: OverlayInstance<R, D> = {
      id,
      content,
      isTemplate: content instanceof TemplateRef,
      config: resolved,
      ref,
      injector,
      zIndex: 1000 + this._stack().length * 10,
      closing: signal(false),
    };

    this._stack.update((stack) => [...stack, instance as OverlayInstance]);
    return ref;
  }

  /** Mark an overlay as leaving, then remove it once the animation has played. */
  private beginClose(id: number): void {
    const instance = this._stack().find((i) => i.id === id);
    if (!instance || instance.closing()) return;
    instance.closing.set(true);
    setTimeout(() => this._stack.update((stack) => stack.filter((i) => i.id !== id)), LEAVE_MS);
  }
}
