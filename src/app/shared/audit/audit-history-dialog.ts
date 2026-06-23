import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { MODAL_DATA } from '../ui/modal/modal.tokens';
import { AuditHistory } from './audit-history';

export interface AuditHistoryDialogData {
  resourceType: string;
  resourceId: string;
  title?: string;
}

/**
 * Sheet wrapper that hosts the per-object {@link AuditHistory} timeline. Opened
 * from the Audit table's per-row history action via
 * `ModalService.openSheet(AuditHistoryDialog, { data })`.
 */
@Component({
  selector: 'app-audit-history-dialog',
  imports: [AuditHistory],
  template: `
    <div class="mb-3">
      <h2 class="text-lg font-semibold text-content">History</h2>
      <p class="text-sm text-muted">
        {{ data.title ?? data.resourceType }}
        <span class="text-subtle">· {{ data.resourceType }}</span>
      </p>
    </div>
    <app-audit-history [resourceType]="data.resourceType" [resourceId]="data.resourceId" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditHistoryDialog {
  protected readonly data = inject<AuditHistoryDialogData>(MODAL_DATA);
}
