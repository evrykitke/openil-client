import { Observable, Subject } from 'rxjs';

/**
 * Handle to a single open modal. Resolve a result via {@link close}, or
 * `await` {@link closed} (resolves `undefined` when dismissed without a result).
 *
 * @typeParam R result type returned by the modal
 * @typeParam D data type passed in via `MODAL_DATA`
 */
export class ModalRef<R = unknown, D = unknown> {
  private readonly _closed = new Subject<R | undefined>();
  private settled = false;

  /** Resolves with the modal result once it closes. */
  readonly closed: Promise<R | undefined> = new Promise((resolve) => {
    this._closed.subscribe((result) => resolve(result));
  });

  constructor(
    readonly id: number,
    readonly data: D,
    /** Notifies the service so it can play the leave animation and remove the overlay. */
    private readonly onClose: (id: number) => void,
  ) {}

  /** Stream variant of {@link closed} for callers that prefer observables. */
  afterClosed(): Observable<R | undefined> {
    return this._closed.asObservable();
  }

  /** Close the modal, returning `result` to the opener. No-op if already closed. */
  close(result?: R): void {
    if (this.settled) return;
    this.settled = true;
    this._closed.next(result);
    this._closed.complete();
    this.onClose(this.id);
  }

  /** Close with no result (ESC, backdrop, cancel). */
  dismiss(): void {
    this.close(undefined);
  }
}
