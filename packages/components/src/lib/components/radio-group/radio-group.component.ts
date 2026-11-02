import { ChangeDetectionStrategy, Component, ViewEncapsulation, input } from "@angular/core";
import { RadioGroupOrientation } from "./radio-group.types";

let nextId = 0;

@Component({
  selector: "cube-radio-group",
  templateUrl: "./radio-group.component.html",
  styleUrl: "./radio-group.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-radio-group",
    role: "radiogroup",
    "[class.cube-radio-group--vertical]": "orientation() === 'vertical'",
    "[attr.aria-disabled]": "disabled() || null",
    "[attr.aria-labelledby]": "label() ? labelId : null",
    "[attr.aria-label]": "!label() && ariaLabel() ? ariaLabel() : null",
  },
})
export class RadioGroupComponent {
  /** Text above the radios, naming the group through `aria-labelledby`. Leave it empty for no label, `ariaLabel` then names the group. */
  public readonly label = input<string>("");
  /** Accessible name when no visible label is rendered. */
  public readonly ariaLabel = input<string>("");
  /** `horizontal` lays the radios out in a wrapping row, `vertical` in a column. */
  public readonly orientation = input<RadioGroupOrientation>("horizontal");
  /** Native group name applied to every radio button inside that has no `name` of its own. */
  public readonly name = input<string>("");
  /** Disables every radio button inside. */
  public readonly disabled = input<boolean>(false);

  protected readonly labelId = `cube-radio-group-${nextId++}-label`;
}
