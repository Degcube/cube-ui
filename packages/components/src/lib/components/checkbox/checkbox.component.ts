import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, afterNextRender, computed, input, linkedSignal, viewChild } from "@angular/core";
import { CheckControlBase } from "../../base/toggle-control.base";
import { CubeVariant } from "../../interfaces/cube-size";
import { IconComponent } from "../icon/icon.component";
import { CheckboxValue } from "./checkbox.types";

@Component({
  selector: "cube-checkbox",
  imports: [IconComponent],
  templateUrl: "./checkbox.component.html",
  styleUrl: "./checkbox.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-checkbox",
    "[class.cube-checkbox--sm]": "size() === 'sm'",
    "[class.cube-checkbox--lg]": "size() === 'lg'",
    "[class.cube-checkbox--variant-filled]": "variant() === 'filled'",
    "[class.cube-checkbox--block]": "block()",
    "[class.cube-checkbox--checked]": "checked()",
    "[class.cube-checkbox--indeterminate]": "isIndeterminate()",
    "[class.cube-checkbox--disabled]": "isDisabled()",
    "[class.cube-checkbox--readonly]": "readonly()",
    "[class.cube-checkbox--invalid]": "isInvalid",
    "[class.cube-checkbox--focus]": "focused()",
  },
})
export class CheckboxComponent<T = boolean> extends CheckControlBase<CheckboxValue<T>> {
  /** Text after the box, linked to the input. Projected content (`<cube-checkbox>Text</cube-checkbox>`) is rendered after it. */
  public readonly label = input<string>("");
  /** Field key in a native form submit, set as the `name` attribute. Empty leaves the box out of such a submit. */
  public readonly name = input<string>("");
  /**
   * Shows a dash for a mixed state without changing the form value.
   * The next user toggle clears it, and it only returns when the input goes to `false` and back to `true`.
   */
  public readonly indeterminate = input<boolean>(false);
  /** Sets the native `required` attribute. An unchecked box still passes in a reactive form, use `Validators.requiredTrue` for that. */
  public readonly required = input<boolean>(false);
  /** `outlined` draws a border around the box, `filled` tints it and hides the border while it is unchecked. */
  public readonly variant = input<CubeVariant>("outlined");
  /** Makes the host a full-width row instead of an inline element. */
  public readonly block = input<boolean>(false);
  /** Native `tabindex` of the input. `-1` takes the box out of the tab order. */
  public readonly tabindex = input<number>(0);
  /** Focuses the box once after the first render, unless it is disabled. Later changes have no effect. */
  public readonly autofocus = input<boolean>(false);
  /**
   * Stores `trueValue` or `falseValue` in the form.
   * `false` switches to array mode: the form holds the option values of all checked boxes and each box toggles its own `value`.
   */
  public readonly binary = input<boolean>(true);
  /** Form value of a checked box, compared with `===`. Only used in `binary` mode. */
  public readonly trueValue = input<T | boolean>(true);
  /** Form value of an unchecked box. Only used in `binary` mode, where a `null` from the form shows as unchecked too. */
  public readonly falseValue = input<T | boolean>(false);
  /**
   * Entry this box adds to or removes from the form array, compared with `===`. Bound as `[value]`.
   * Only used with `binary` set to `false`. `null` leaves the array unchanged and the box unchecked.
   */
  public readonly optionValue = input<T | null>(null, { alias: "value" });
  /**
   * Sets the state from outside, for use without a form control. Bound as `[checked]`, `null` leaves it to the value.
   * A click alone changes nothing then: the native `change` event reaches the host, and the parent answers by updating the binding.
   */
  public readonly checkedState = input<boolean | null>(null, { alias: "checked" });

  public readonly checked = computed<boolean>(() => {
    const state = this.checkedState();

    if (state !== null)
      return state;

    const value = this.value();

    if (!this.binary())
      return Array.isArray(value) && value.some((item) => item === this.optionValue());

    return value === this.trueValue();
  });

  protected override readonly followsControlValue = true;
  /** Follows the `indeterminate` input until the user toggles the box. */
  protected readonly isIndeterminate = linkedSignal<boolean>(() => this.indeterminate());

  private readonly _input = viewChild.required<ElementRef<HTMLInputElement>>("input");

  constructor() {
    super(false, "cube-checkbox");

    afterNextRender(() => {
      if (this.autofocus() && !this.isDisabled())
        this.focus();
    });
  }

  public override writeValue(value: CheckboxValue<T> | undefined): void {
    // A null form value means "unchecked": falseValue in binary mode, an empty array in array mode.
    if (value === null || value === undefined) {
      this.value.set(this.binary() ? this.falseValue() : []);

      return;
    }

    super.writeValue(value);
  }

  public focus(): void {
    this._input().nativeElement.focus();
  }

  protected onChange(event: Event): void {
    const box = event.target as HTMLInputElement;
    const checked = box.checked;

    this.isIndeterminate.set(false);
    this.updateValue(this.binary() ? this._binaryValue(checked) : this._arrayValue(checked));
    // A box without a value changes nothing, so the `[checked]` binding has no reason to undo the click.
    box.checked = this.checked();
  }

  private _binaryValue(checked: boolean): T | boolean {
    return checked ? this.trueValue() : this.falseValue();
  }

  private _arrayValue(checked: boolean): T[] {
    const option = this.optionValue();
    const current = this.value();
    const items = Array.isArray(current) ? current : [];

    if (option === null)
      return items;

    const without = items.filter((item) => item !== option);

    return checked ? [...without, option] : without;
  }
}
