import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, inject, input } from "@angular/core";
import { ToggleControlBase } from "../../base/toggle-control.base";
import { CubeIconName } from "../../helpers/icons";
import { TextsService } from "../../services/texts.service";
import { ButtonComponent } from "../button/button.component";
import { ButtonIconPosition } from "../button/button.types";

@Component({
  selector: "cube-toggle-button",
  imports: [ButtonComponent],
  templateUrl: "./toggle-button.component.html",
  styleUrl: "./toggle-button.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    "[class]": "hostClasses()",
    "[class.cube-toggle-button--checked]": "value()",
    "[class.cube-toggle-button--disabled]": "isDisabled()",
    "[class.cube-toggle-button--invalid]": "isInvalid",
    "[class.cube-toggle-button--block]": "block()",
  },
})
export class ToggleButtonComponent extends ToggleControlBase<boolean> {
  protected readonly texts = inject(TextsService).texts;

  /** Button text while on. Empty leaves only the icon, which then needs `ariaLabel`. `null` takes the text of the current language from `TextsService`. */
  public readonly onLabel = input<string | null>(null);
  /** Button text while off. Empty leaves only the icon, which then needs `ariaLabel`. `null` takes the text of the current language from `TextsService`. */
  public readonly offLabel = input<string | null>(null);
  /** Icon while on. `null` shows none. */
  public readonly onIcon = input<CubeIconName | null>(null);
  /** Icon while off. `null` shows none. */
  public readonly offIcon = input<CubeIconName | null>(null);
  /** Puts the icon before the label with `left` and after it with `right`. */
  public readonly iconPos = input<ButtonIconPosition>("left");
  /** Stretches the button to the full width of its container. */
  public readonly block = input<boolean>(false);
  /** Reserves the width of the longer label so the button does not resize when toggled. */
  public readonly fixedWidth = input<boolean>(false);
  /** Lets the user switch the button off again. With `false` it stays on once it is on, and only the form can turn it off. */
  public readonly allowEmpty = input<boolean>(true);

  protected readonly currentLabel = computed(() =>
    this.value() ? (this.onLabel() ?? this.texts().toggleButton.on) : (this.offLabel() ?? this.texts().toggleButton.off),
  );
  protected readonly currentIcon = computed<CubeIconName | null>(() => (this.value() ? this.onIcon() : this.offIcon()));
  protected readonly hostClasses = computed(() => `cube-toggle-button cube-toggle-button--${this.size()}`);

  constructor() {
    super(false, "cube-toggle-button");
  }

  /** Flips the value unless disabled, readonly, or switching off is not allowed. */
  public toggle(): void {
    if (this.isDisabled() || this.readonly())
      return;

    if (this.value() && !this.allowEmpty())
      return;

    this.updateValue(!this.value());
  }
}
