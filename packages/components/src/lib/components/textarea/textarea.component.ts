import { ChangeDetectionStrategy, Component, ViewEncapsulation, afterRenderEffect, computed, inject, input } from "@angular/core";
import { TextFieldBase } from "../../base/text-field.base";
import { formatText } from "../../helpers/texts";
import { TextsService } from "../../services/texts.service";

/** Share of `maxlength` from which the visually hidden status announces the remaining characters. */
const LIMIT_ANNOUNCE_RATIO = 0.9;

@Component({
  selector: "cube-textarea",
  templateUrl: "./textarea.component.html",
  styleUrl: "./textarea.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-textarea",
    "[class.cube-textarea--disabled]": "isDisabled()",
    "[class.cube-textarea--invalid]": "isInvalid",
    "[class.cube-textarea--block]": "block()",
    "[class.cube-textarea--auto-resize]": "autoResize()",
    "[class.cube-textarea--sm]": "size() === 'sm'",
    "[class.cube-textarea--lg]": "size() === 'lg'",
    "[class.cube-textarea--variant-filled]": "variant() === 'filled'",
    "[class.cube-textarea--filled]": "value() !== ''",
  },
})
export class TextareaComponent extends TextFieldBase<string> {
  protected readonly texts = inject(TextsService).texts;

  /** Number of visible lines, and the lowest height with `autoResize`. */
  public readonly rows = input<number>(3);
  /** Grows and shrinks the field with its content, up to `maxRows`, and removes the resize handle. */
  public readonly autoResize = input<boolean>(false);
  /** Line limit for `autoResize`: beyond it the field stops growing and scrolls. `null` means no limit. */
  public readonly maxRows = input<number | null>(null);
  /**
   * Character limit for typing and pasting, set as native `maxlength`. `null` sets none. Values from the form are not cut.
   * With `showCount` the counter shows it and screen readers hear the remaining characters from 90% on.
   */
  public readonly maxlength = input<number | null>(null);
  /** Shows a character counter (`n` or `n / maxlength`) under the field. */
  public readonly showCount = input<boolean>(false);

  protected readonly count = computed(() => this.value().length);
  /**
   * Text of the visually hidden live region. The visible counter is not announced on every keystroke; instead this
   * status only gets content once 90% of `maxlength` is used, so screen reader users hear when they run out of room.
   */
  protected readonly limitStatus = computed<string>(() => {
    const maxlength = this.maxlength();

    if (maxlength === null || this.count() < Math.ceil(maxlength * LIMIT_ANNOUNCE_RATIO))
      return "";

    const remaining = Math.max(0, maxlength - this.count());

    const { limitReached, remainingOne, remainingOther } = this.texts().textarea;

    return remaining === 0 ? limitReached : formatText(remaining === 1 ? remainingOne : remainingOther, { count: remaining });
  });

  private _lastWidth: number | null = null;
  /** Whether `autoResize` wrote the inline height and overflow. Without it an inline height comes from the user dragging the resize handle. */
  private _sized = false;

  constructor() {
    super("");

    afterRenderEffect(() => {
      // Re-measure whenever the content or the resize configuration changes.
      this.value();
      const enabled = this.autoResize();
      const maxRows = this.maxRows();

      this._resize(enabled, maxRows);
    });

    // The content wraps differently when the field's width changes (responsive layouts, block toggles), so re-measure then too.
    afterRenderEffect((onCleanup) => {
      if (!this.autoResize() || typeof ResizeObserver !== "function")
        return;

      const field = this.fieldRef().nativeElement;
      const observer = new ResizeObserver((entries) => {
        const width = entries[0].contentRect.width;

        if (width === this._lastWidth)
          return;

        this._lastWidth = width;
        this._resize(this.autoResize(), this.maxRows());
      });

      observer.observe(field);
      onCleanup(() => observer.disconnect());
    });
  }

  private _resize(enabled: boolean, maxRows: number | null): void {
    const field = this.fieldRef().nativeElement;

    if (!enabled) {
      if (this._sized) {
        field.style.height = "";
        field.style.overflowY = "";
        this._sized = false;
      }

      return;
    }

    this._sized = true;
    field.style.height = "auto";

    const style = getComputedStyle(field);
    const borderBox = style.boxSizing === "border-box";
    // scrollHeight leaves the borders out, which a border-box height has to hold as well.
    const borders = borderBox ? (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0) : 0;
    let height = field.scrollHeight + borders;
    let overflow = "hidden";

    if (maxRows !== null) {
      const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2;
      const padding = borderBox ? (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0) : 0;
      const max = lineHeight * maxRows + padding + borders;

      if (height > max) {
        height = max;
        overflow = "auto";
      }
    }

    field.style.height = `${height}px`;
    field.style.overflowY = overflow;
  }
}
