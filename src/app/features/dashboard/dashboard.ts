import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Blank dashboard — clean slate. Drop widgets/cards here as features land. */
@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dashboard {}
