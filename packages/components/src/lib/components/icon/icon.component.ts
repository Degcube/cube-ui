import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, input } from "@angular/core";
import { CUBE_ICONS, CubeIconName } from "../../helpers/icons";

@Component({
  selector: "cube-icon",
  templateUrl: "./icon.component.html",
  styleUrl: "./icon.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-icon",
    "[class.cube-icon--spin]": "spin()",
    "[style.font-size]": "size()",
    "[attr.aria-hidden]": "label() ? null : true",
    "[attr.role]": "label() ? 'img' : null",
    "[attr.aria-label]": "label() || null",
  },
})
export class IconComponent {
  /** Icon to draw, from the built-in set in `helpers/icons.ts`. */
  public readonly name = input.required<CubeIconName>();
  /** CSS size (font-size), e.g. "1.25em" or "20px". Defaults to the surrounding font size. */
  public readonly size = input<string | null>(null);
  /** Accessible label. Without it the icon is decorative (aria-hidden). */
  public readonly label = input<string>("");
  /** Rotates the icon continuously at one turn per second, as loading indicators do. */
  public readonly spin = input<boolean>(false);

  protected readonly paths = computed<readonly string[]>(() => CUBE_ICONS[this.name()]);
}
