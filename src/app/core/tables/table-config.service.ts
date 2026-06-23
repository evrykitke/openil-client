import { inject, Injectable } from '@angular/core';
import { Observable, of, shareReplay } from 'rxjs';

import { type TableConfigDto, TableConfigsClient } from '../api/service-proxies';

/**
 * Fetches backend-owned table configs and caches them for the session. The
 * config is static per entity, so each key is fetched at most once.
 */
@Injectable({ providedIn: 'root' })
export class TableConfigService {
  private readonly client = inject(TableConfigsClient);
  private readonly cache = new Map<string, Observable<TableConfigDto>>();

  /** Get the table config for an entity key (its route segment, e.g. `users`). */
  get(name: string): Observable<TableConfigDto> {
    const cached = this.cache.get(name);
    if (cached) return cached;
    const request = this.client.get(name).pipe(shareReplay(1));
    this.cache.set(name, request);
    return request;
  }
}
