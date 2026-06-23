import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, tap } from 'rxjs';

import { API_BASE_URL } from '../api/service-proxies';

export interface ImportSummary {
  created: number;
  failed: number;
  errors: string[];
}

export interface BulkActionResult {
  affected: number;
}

/** Download/upload helpers for config-driven table export/import (CSV). */
@Injectable({ providedIn: 'root' })
export class TableIoService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  /** GET a file (CSV) and trigger a browser download. */
  download(url: string, filename: string): Observable<void> {
    return this.http
      .get(`${this.baseUrl}${url}`, { responseType: 'blob' })
      .pipe(tap((blob) => this.save(blob, filename)), map(() => void 0));
  }

  /** POST a file as multipart `file` and return the import summary. */
  upload(url: string, file: File): Observable<ImportSummary> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<ImportSummary>(`${this.baseUrl}${url}`, form);
  }

  /** POST the selected row ids to a bulk-action route (e.g. `/products/bulk-delete`). */
  bulkAction(url: string, ids: unknown[]): Observable<BulkActionResult> {
    return this.http.post<BulkActionResult>(`${this.baseUrl}${url}`, { ids });
  }

  private save(blob: Blob, filename: string): void {
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(href);
  }
}
