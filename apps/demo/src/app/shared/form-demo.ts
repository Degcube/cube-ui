import { Signal } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { AbstractControl } from "@angular/forms";

/**
 * Mirrors a form control's value as a signal so the demo pages can print it with the json pipe.
 * Starts with the raw value (disabled controls included), then follows `valueChanges`. Call it in an injection context (field initializer).
 */
export function formValueSignal<TValue, TRawValue extends TValue>(control: AbstractControl<TValue, TRawValue>): Signal<TValue | TRawValue> {
  return toSignal(control.valueChanges, { initialValue: control.getRawValue() });
}
