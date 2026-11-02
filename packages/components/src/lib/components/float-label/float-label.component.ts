import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, input } from "@angular/core";
import { FloatLabelVariant } from "./float-label.types";

@Component({
  selector: "cube-float-label",
  templateUrl: "./float-label.component.html",
  styleUrl: "./float-label.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    "[class]": "hostClasses()",
    "[class.cube-float-label--block]": "block()",
  },
})
export class FloatLabelComponent {
  /**
   * Where the label goes once it floats: `over` above the field, `in` inside the top of the field, `on` onto the border.
   * `fixed` keeps it small inside the top of the field at all times, so the placeholder stays visible below it.
   */
  public readonly variant = input<FloatLabelVariant>("over");
  /** Stretches the wrapper to full width. Combine it with `[block]="true"` on the wrapped control. */
  public readonly block = input<boolean>(false);

  protected readonly hostClasses = computed(() => `cube-float-label cube-float-label--${this.variant()}`);
}
