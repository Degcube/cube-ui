import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, inject, input } from "@angular/core";
import { CheckControlBase } from "../../base/toggle-control.base";
import { RadioGroupComponent } from "../radio-group/radio-group.component";

@Component({
  selector: "cube-radio-button",
  templateUrl: "./radio-button.component.html",
  styleUrl: "./radio-button.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    "[class]": "hostClasses()",
    "[class.cube-radio-button--checked]": "checked()",
    "[class.cube-radio-button--disabled]": "disabledState()",
    "[class.cube-radio-button--readonly]": "readonly()",
    "[class.cube-radio-button--invalid]": "isInvalid",
    "[class.cube-radio-button--focus]": "focused()",
  },
})
export class RadioButtonComponent<T = unknown> extends CheckControlBase<T | null> {
  private readonly _group = inject(RadioGroupComponent, { optional: true });

  /** Form value of this radio, written when it gets selected. Bound as `[value]`. `null` never shows as checked, it means nothing is selected. */
  public readonly optionValue = input.required<T>({ alias: "value" });
  /** Native group name. Radios sharing a name are mutually exclusive and support arrow-key navigation. Falls back to the surrounding group's name. */
  public readonly name = input<string>("");
  /** Text after the circle, linked to the input. Projected content is rendered after it. */
  public readonly label = input<string>("");
  /**
   * Match test for this radio: receives its `value` and the current form value, returns `true` to check it. Never called for a `null` form value.
   * Set it for values that are equal without being `===`, such as objects from different requests.
   */
  public readonly compareWith = input<(a: T, b: T) => boolean>((a: T, b: T) => a === b);

  public readonly checked = computed<boolean>(() => {
    const value = this.value();

    return value !== null && this.compareWith()(this.optionValue(), value);
  });

  protected override readonly followsControlValue = true;
  protected readonly hostClasses = computed(() => `cube-radio-button cube-radio-button--${this.size()}`);
  protected readonly groupName = computed<string>(() => this.name() || this._group?.groupName() || "");
  protected readonly disabledState = computed<boolean>(() => this.isDisabled() || (this._group?.disabled() ?? false));

  constructor() {
    super(null, "cube-radio-button");
  }

  protected onChange(event: Event): void {
    const radio = event.target as HTMLInputElement;

    if (radio.checked && !this.checked())
      this.updateValue(this.optionValue());

    // A listener that writes the old value back leaves `checked()` as it was, so the binding has no reason to undo the click.
    radio.checked = this.checked();
  }
}
