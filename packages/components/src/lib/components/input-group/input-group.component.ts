import { ChangeDetectionStrategy, Component, ViewEncapsulation, input } from "@angular/core";

@Component({
  selector: "cube-input-group",
  templateUrl: "./input-group.component.html",
  styleUrl: "./input-group.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-input-group",
    "[class.cube-input-group--block]": "block()",
    role: "group",
  },
})
export class InputGroupComponent {
  /** Stretches the group to the full width of its container instead of the default control width. */
  public readonly block = input<boolean>(false);
}
