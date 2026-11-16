import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, input } from "@angular/core";
import { CheckControlBase } from "../../base/toggle-control.base";

@Component({
  selector: "cube-toggle-switch",
  templateUrl: "./toggle-switch.component.html",
  styleUrl: "./toggle-switch.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    "[class]": "hostClasses()",
    "[class.cube-toggle-switch--checked]": "checked()",
    "[class.cube-toggle-switch--disabled]": "isDisabled()",
    "[class.cube-toggle-switch--readonly]": "readonly()",
    "[class.cube-toggle-switch--invalid]": "isInvalid",
    "[class.cube-toggle-switch--focus]": "focused()",
  },
})
export class ToggleSwitchComponent<T = boolean> extends CheckControlBase<T | boolean> {
  /** Text after the track, linked to the input. Projected content (`<cube-toggle-switch>Text</cube-toggle-switch>`) is rendered after it. */
  public readonly label = input<string>("");
  /** Field key in a native form submit, set as the `name` attribute. Empty leaves the switch out of such a submit. */
  public readonly name = input<string>("");
  /** Id of an external element that labels the switch. Screen readers prefer it over `ariaLabel` when both are set. */
  public readonly ariaLabelledBy = input<string>("");
  /** Form value of the on state, compared with `===`. Any other form value reads as off. */
  public readonly trueValue = input<T | boolean>(true);
  /** Form value of the off state. A `null` written by the form also reads as off. */
  public readonly falseValue = input<T | boolean>(false);

  public readonly checked = computed<boolean>(() => this.value() === this.trueValue());

  protected readonly hostClasses = computed(() => `cube-toggle-switch cube-toggle-switch--${this.size()}`);

  constructor() {
    super(false, "cube-toggle-switch");
  }

  public override writeValue(value: T | boolean | null | undefined): void {
    super.writeValue(value ?? this.falseValue());
  }

  public toggle(): void {
    if (this.isDisabled() || this.readonly())
      return;

    this.updateValue(this.checked() ? this.falseValue() : this.trueValue());
  }

  protected onChange(event: Event): void {
    this.toggle();
    // A listener that writes the old value back leaves `checked()` as it was, so the binding has no reason to undo the click.
    (event.target as HTMLInputElement).checked = this.checked();
  }

  protected onKeydown(event: KeyboardEvent): void {
    // Space toggles natively (click); Enter is not a native checkbox activation key, so handle it here.
    if (event.key === "Enter") {
      event.preventDefault();
      this.toggle();
    }
  }
}
