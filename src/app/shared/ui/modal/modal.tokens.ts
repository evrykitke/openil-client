import { InjectionToken } from '@angular/core';

import { ModalRef } from './modal-ref';

/** Injectable handle to the current modal — available to projected content. */
export const MODAL_REF = new InjectionToken<ModalRef>('MODAL_REF');

/** Injectable payload passed via `ModalConfig.data` — available to projected content. */
export const MODAL_DATA = new InjectionToken<unknown>('MODAL_DATA');
