import { ChangeDetectionStrategy, Component, forwardRef, input, signal } from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { PopoverModule } from 'primeng/popover';
import { TableModule } from 'primeng/table';

/**
 * Relation picker that opens a searchable PrimeNG table in an overlay anchored to
 * the field — an alternative to a plain dropdown for relations with many rows.
 * Implements `ControlValueAccessor`, so it binds with `formControlName` and holds
 * the selected row's id.
 */
@Component({
  selector: 'app-lookup-select',
  imports: [PopoverModule, TableModule],
  templateUrl: './lookup-select.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => LookupSelect), multi: true },
  ],
})
export class LookupSelect implements ControlValueAccessor {
  /** Candidate rows (typically the related entity's first page). */
  readonly options = input<any[]>([]);
  /** Row field shown as the label. */
  readonly displayField = input<string>('id');
  /** Row field stored as the control value. */
  readonly valueField = input<string>('id');
  readonly placeholder = input<string>('Select…');

  protected readonly value = signal<unknown>(null);
  protected readonly disabled = signal(false);

  private onChange: (v: unknown) => void = () => {};
  private onTouched: () => void = () => {};

  protected get selectedLabel(): string {
    const v = this.value();
    if (v == null || v === '') return '';
    const opt = this.options().find((o) => o[this.valueField()] === v);
    return opt ? String(opt[this.displayField()]) : String(v);
  }

  protected pick(opt: any, panel: { hide: () => void }): void {
    this.value.set(opt[this.valueField()]);
    this.onChange(this.value());
    this.onTouched();
    panel.hide();
  }

  protected clear(event: Event): void {
    event.stopPropagation();
    this.value.set(null);
    this.onChange(null);
  }

  // --- ControlValueAccessor ---
  writeValue(v: unknown): void {
    this.value.set(v ?? null);
  }
  registerOnChange(fn: (v: unknown) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(d: boolean): void {
    this.disabled.set(d);
  }
}
