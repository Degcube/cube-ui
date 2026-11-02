import { ChangeDetectionStrategy, Component, ViewEncapsulation, input } from "@angular/core";
import { IconComponent } from "../icon/icon.component";

@Component({
  selector: "cube-check-indicator",
  imports: [IconComponent],
  templateUrl: "./check-indicator.component.html",
  styleUrl: "./check-indicator.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-check-indicator",
    "aria-hidden": "true",
    "[class.cube-check-indicator--checked]": "checked()",
    "[class.cube-check-indicator--partial]": "!checked() && partial()",
  },
})
export class CheckIndicatorComponent {
  /** Fills the box and shows a check mark. Wins over `partial`. */
  public readonly checked = input<boolean>(false);
  /** Fills the box and shows a dash, for example when only some descendants are selected. Ignored while `checked` is `true`. */
  public readonly partial = input<boolean>(false);
}
