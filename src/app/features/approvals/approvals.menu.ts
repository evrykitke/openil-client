import { CheckCheck } from 'lucide-angular';

import { MenuNode } from '../../core/menu/menu.model';
import { AppPermissions } from '../../core/auth/permissions';

/**
 * Approvals — the configurable approval engine. "Inbox" is the approver's queue
 * of pending requests; "Workflows" is the admin-maintained routing rules. Each
 * leaf is permission-gated so the group only shows for users who can see a child.
 */
export const approvalsMenu: MenuNode = {
  label: 'Approvals',
  icon: CheckCheck,
  order: 6,
  children: [
    {
      label: 'Inbox',
      route: '/approvals/requests',
      permission: AppPermissions.Approvals.Requests.View,
    },
    {
      label: 'Workflows',
      route: '/approvals/workflows',
      permission: AppPermissions.Approvals.Workflows.View,
    },
  ],
};
