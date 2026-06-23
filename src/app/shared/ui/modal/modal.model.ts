import { Injector, TemplateRef, Type, WritableSignal } from '@angular/core';

import { ModalRef } from './modal-ref';

/** Tone of a built-in dialog (drives icon + accent color). */
export type ModalSeverity = 'primary' | 'success' | 'warning' | 'danger' | 'info';

/** Width preset for dialogs / sheets. */
export type ModalSize = 'sm' | 'md' | 'lg';

/** Edge a sheet slides in from. */
export type SheetSide = 'right' | 'left';

/** Whether the overlay renders as a centered dialog or an edge sheet. */
export type ModalKind = 'dialog' | 'sheet';

/** Content projected into a modal: a standalone component class or a template. */
export type ModalContent = Type<unknown> | TemplateRef<unknown>;

/** Options for `ModalService.confirm()`. Resolves `true` when accepted. */
export interface ConfirmOptions {
  title?: string;
  message: string;
  detail?: string;
  confirmText?: string;
  cancelText?: string;
  severity?: ModalSeverity;
}

/** Options for `ModalService.alert()` — a single-button acknowledgement. */
export interface AlertOptions {
  title?: string;
  message: string;
  detail?: string;
  confirmText?: string;
  severity?: ModalSeverity;
}

/** Options for `ModalService.prompt()`. Resolves the entered string, or undefined if cancelled. */
export interface PromptOptions {
  title?: string;
  message?: string;
  label?: string;
  placeholder?: string;
  value?: string;
  confirmText?: string;
  cancelText?: string;
  required?: boolean;
  multiline?: boolean;
}

/** Configuration accepted by `open()` / `openSheet()`. */
export interface ModalConfig<D = unknown> {
  /** Header title; when set, the host renders the chrome (title bar + close). */
  title?: string;
  size?: ModalSize;
  /** Sheets only — which edge to dock against (default `right`). */
  side?: SheetSide;
  /** Arbitrary payload, injectable in the content via `MODAL_DATA`. */
  data?: D;
  /** ESC / backdrop click close the modal (default `true`). */
  dismissable?: boolean;
  /** Show the header close (X) button when a title is present (default `true`). */
  showClose?: boolean;
}

/** Config after defaults are applied. */
export interface ResolvedConfig<D = unknown> extends ModalConfig<D> {
  kind: ModalKind;
  size: ModalSize;
  side: SheetSide;
  dismissable: boolean;
  showClose: boolean;
}

/** Internal record for one open overlay in the stack. */
export interface OverlayInstance<R = unknown, D = unknown> {
  readonly id: number;
  readonly content: ModalContent;
  readonly isTemplate: boolean;
  readonly config: ResolvedConfig<D>;
  readonly ref: ModalRef<R, D>;
  readonly injector: Injector;
  readonly zIndex: number;
  /** Toggled true while the leave animation plays, before removal. */
  readonly closing: WritableSignal<boolean>;
}
