import { ChangeDetectionStrategy, Component, ViewEncapsulation, input } from "@angular/core";
import { TextFieldBase } from "../../base/text-field.base";
import { CubeIconName } from "../../helpers/icons";
import { IconComponent } from "../icon/icon.component";
import { InputTextIconPosition, InputTextInputMode, InputTextType } from "./input-text.types";

@Component({
  selector: "cube-input-text",
  imports: [IconComponent],
  templateUrl: "./input-text.component.html",
  styleUrl: "./input-text.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-input-text",
    "[class.cube-input-text--disabled]": "isDisabled()",
    "[class.cube-input-text--invalid]": "isInvalid",
    "[class.cube-input-text--block]": "block()",
    "[class.cube-input-text--sm]": "size() === 'sm'",
    "[class.cube-input-text--lg]": "size() === 'lg'",
    "[class.cube-input-text--variant-filled]": "variant() === 'filled'",
    "[class.cube-input-text--filled]": "value() !== ''",
    "[class.cube-input-text--readonly]": "readonly()",
    "[class.cube-input-text--icon-left]": "icon() && iconPosition() === 'left'",
    "[class.cube-input-text--icon-right]": "icon() && iconPosition() === 'right'",
  },
})
export class InputTextComponent extends TextFieldBase<string> {
  /** Native `type` of the field. The form value stays a string with `number` too, use `cube-input-number` for a numeric value. */
  public readonly type = input<InputTextType>("text");
  /** Decorative icon inside the field, hidden from screen readers. `null` shows none. */
  public readonly icon = input<CubeIconName | null>(null);
  /** Side that holds `icon`: `left` is the start of the field and `right` its end, so they swap in right-to-left text. */
  public readonly iconPosition = input<InputTextIconPosition>("left");
  /** Character limit for typing and pasting, set as native `maxlength`. `null` sets none. Form values are not cut. Browsers ignore it for `type` `number`. */
  public readonly maxlength = input<number | null>(null);
  /** Token for the native `autocomplete` attribute, such as `email` or `name`. The default `off` asks the browser to offer no saved entries. */
  public readonly autocomplete = input<string>("off");
  /** Virtual keyboard hint, set as native `inputmode`. An empty string leaves the attribute off. */
  public readonly inputmode = input<InputTextInputMode>("");
  /** Id(s) of external element(s) that label the field. */
  public readonly ariaLabelledBy = input<string>("");

  constructor() {
    super("");
  }
}
