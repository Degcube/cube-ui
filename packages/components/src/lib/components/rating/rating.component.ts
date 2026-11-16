import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, computed, inject, input, signal, viewChildren } from "@angular/core";
import { FormControlBase } from "../../base/form-control.base";
import { CubeIconName } from "../../helpers/icons";
import { clamp } from "../../helpers/math";
import { formatText } from "../../helpers/texts";
import { TextsService } from "../../services/texts.service";
import { IconComponent } from "../icon/icon.component";

@Component({
  selector: "cube-rating",
  imports: [IconComponent],
  templateUrl: "./rating.component.html",
  styleUrl: "./rating.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-rating",
    "[class.cube-rating--disabled]": "isDisabled()",
    "[class.cube-rating--readonly]": "readonly()",
    "[class.cube-rating--invalid]": "isInvalid",
    "(focusout)": "markTouchedOnLeave($event)",
  },
})
export class RatingComponent extends FormControlBase<number | null> {
  protected readonly texts = inject(TextsService).texts;

  /** Count of stars, which is also the highest value a click can select. Fractions are rounded down, `0` or less renders none. */
  public readonly stars = input<number>(5);
  /** Shows a clear button in front of the stars and enables Backspace/Delete. */
  public readonly clearable = input<boolean>(false);
  /** Displays the value but ignores clicks, hover and keys and disables the clear button. The stars stay in the tab order, with `aria-readonly` set. */
  public readonly readonly = input<boolean>(false);
  /** Icon of the stars up to the value or the hovered star, drawn filled. */
  public readonly onIcon = input<CubeIconName>("star");
  /** Icon of the stars above the value or the hovered star, drawn as an outline. */
  public readonly offIcon = input<CubeIconName>("star");
  /** Accessible name for the star group. An empty string leaves it unnamed. `null` takes the text of the current language from `TextsService`. */
  public readonly ariaLabel = input<string | null>(null);
  /** Accessible name and tooltip of the clear button. Only used with `clearable`. `null` takes the text of the current language from `TextsService`. */
  public readonly clearAriaLabel = input<string | null>(null);

  protected readonly hoverValue = signal<number | null>(null);
  protected readonly starValues = computed<number[]>(() => Array.from({ length: Math.max(0, Math.floor(this.stars())) }, (_, i) => i + 1));
  protected readonly previewValue = computed<number | null>(() => this.hoverValue() ?? this.value());
  protected readonly interactive = computed<boolean>(() => !this.isDisabled() && !this.readonly());

  private readonly _starButtons = viewChildren<ElementRef<HTMLButtonElement>>("starButton");

  constructor() {
    super(null);
  }

  public clear(): void {
    if (!this.interactive() || !this.clearable() || this.value() === null)
      return;

    this.updateValue(null);
  }

  protected isOn(star: number): boolean {
    const value = this.previewValue();

    return value !== null && star <= value;
  }

  /** Roving tabindex: the selected star (or the first one) is the single tab stop. */
  protected tabIndex(star: number): number {
    if (this.isDisabled())
      return -1;

    // Round down and clamp so a fractional value, or one above `stars` or below 1, still leaves exactly one tab stop.
    const stop = clamp(Math.floor(this.value() ?? 1), 1, this.starValues().length);

    return star === stop ? 0 : -1;
  }

  protected starLabel(star: number): string {
    return formatText(star === 1 ? this.texts().rating.star : this.texts().rating.stars, { count: star });
  }

  protected select(star: number): void {
    if (!this.interactive())
      return;

    if (star !== this.value())
      this.updateValue(star);
  }

  protected onStarEnter(star: number): void {
    if (this.interactive())
      this.hoverValue.set(star);
  }

  protected onPointerLeave(): void {
    this.hoverValue.set(null);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (!this.interactive())
      return;

    const stars = this.starValues().length;
    const current = this.value();
    let next: number | null;

    switch (event.key) {
      case "ArrowRight":
      case "ArrowUp":
        next = Math.min(stars, (current ?? 0) + 1);
        break;
      case "ArrowLeft":
      case "ArrowDown":
        next = Math.max(1, (current ?? 1) - 1);
        break;
      case "Home":
        next = 1;
        break;
      case "End":
        next = stars;
        break;
      case "Backspace":
      case "Delete":
        if (!this.clearable())
          return;

        next = null;
        break;
      default:
        return;
    }

    event.preventDefault();

    if (next === null) {
      this.clear();
      this._focusStar(1);
    } else {
      this.select(next);
      this._focusStar(next);
    }
  }

  private _focusStar(star: number): void {
    this._starButtons()[star - 1]?.nativeElement.focus();
  }
}
