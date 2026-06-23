import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';

import { TableIoService, type ImportSummary } from '../../../core/tables/table-io.service';
import { MODAL_DATA, MODAL_REF } from '../../ui/modal/modal.tokens';
import { ModalRef } from '../../ui/modal/modal-ref';
import { Spinner } from '../../ui/spinner/spinner';

/** Payload passed to {@link CsvImportModal} via `MODAL_DATA`. */
export interface CsvImportData {
  importUrl: string;
  templateUrl?: string;
  templateFilename?: string;
}

/**
 * CSV import dialog content — opened by `DataTable` through `ModalService`.
 * Resolves the {@link ImportSummary} on close so the host can reload when rows
 * were created.
 */
@Component({
  selector: 'app-csv-import-modal',
  imports: [Spinner],
  template: `
    <div class="space-y-3">
      <p class="text-sm text-muted">
        Upload a CSV file. Need the format?
        <button type="button" class="text-primary-600 hover:underline" (click)="downloadTemplate()">
          Download template
        </button>
        .
      </p>

      <input
        type="file"
        accept=".csv,text/csv"
        class="input h-auto py-1.5"
        (change)="onFileSelected($event)"
      />

      @if (error()) {
        <div class="rounded-md border border-danger-100 bg-danger-50 px-3 py-2 text-sm text-danger-700">
          {{ error() }}
        </div>
      }

      @if (result(); as r) {
        <div class="rounded-md border border-line bg-surface-muted px-3 py-2 text-sm">
          <p class="text-content">
            <span class="font-medium text-success-700">{{ r.created }}</span> created,
            <span class="font-medium" [class.text-danger-700]="r.failed">{{ r.failed }}</span> failed.
          </p>
          @if (r.errors.length) {
            <ul class="mt-1 max-h-32 list-disc overflow-y-auto pl-4 text-danger-600">
              @for (e of r.errors; track e) {
                <li>{{ e }}</li>
              }
            </ul>
          }
        </div>
      }

      <div class="flex justify-end gap-2">
        <button type="button" class="btn-secondary btn-sm" (click)="close()">Close</button>
        <button
          type="button"
          class="btn-primary btn-sm"
          (click)="runImport()"
          [disabled]="!file() || importing()"
        >
          @if (importing()) {
            <app-spinner [size]="14" />
          }
          {{ importing() ? 'Importing…' : 'Import' }}
        </button>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CsvImportModal {
  private readonly io = inject(TableIoService);
  private readonly ref = inject<ModalRef<ImportSummary>>(MODAL_REF);
  private readonly data = inject<CsvImportData>(MODAL_DATA);

  protected readonly file = signal<File | null>(null);
  protected readonly importing = signal(false);
  protected readonly result = signal<ImportSummary | null>(null);
  protected readonly error = signal<string | null>(null);

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.file.set(input.files?.[0] ?? null);
  }

  protected downloadTemplate(): void {
    if (!this.data.templateUrl) return;
    this.io.download(this.data.templateUrl, this.data.templateFilename ?? 'template.csv').subscribe();
  }

  protected runImport(): void {
    const file = this.file();
    if (!file || this.importing()) return;
    this.importing.set(true);
    this.error.set(null);
    this.io
      .upload(this.data.importUrl, file)
      .pipe(finalize(() => this.importing.set(false)))
      .subscribe({
        next: (summary) => this.result.set(summary),
        error: () => this.error.set('Import failed. Check the file and try again.'),
      });
  }

  /** Return the summary so the opener can reload only when rows were created. */
  protected close(): void {
    this.ref.close(this.result() ?? undefined);
  }
}
