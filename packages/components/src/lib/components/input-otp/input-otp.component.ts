import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewEncapsulation,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  viewChildren,
} from "@angular/core";
import { FormControlBase } from "../../base/form-control.base";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { FormatTextPipe } from "../../pipes/format-text/format-text.pipe";
import { TextsService } from "../../services/texts.service";

let nextId = 0;

@Component({
  selector: "cube-input-otp",
  imports: [FormatTextPipe],
  templateUrl: "./input-otp.component.html",
  styleUrl: "./input-otp.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-input-otp",
    "[class.cube-input-otp--disabled]": "isDisabled()",
    "[class.cube-input-otp--invalid]": "isInvalid",
    "[class.cube-input-otp--block]": "block()",
    "[class.cube-input-otp--sm]": "size() === 'sm'",
    "[class.cube-input-otp--lg]": "size() === 'lg'",
    "[class.cube-input-otp--variant-filled]": "variant() === 'filled'",
    "(focusout)": "markTouchedOnLeave($event)",
  },
})
export class InputOtpComponent extends FormControlBase<string> {
  protected readonly texts = inject(TextsService).texts;

  /**
   * Number of boxes, and so the length of a complete code. Values below 1 render one box. A longer form value shows only its first characters.
   * A change spreads the current value over the new boxes.
   */
  public readonly length = input<number>(4);
  /** Accepts only the digits 0-9 from keyboard, paste and autofill, and asks for the numeric virtual keyboard. Values from the form are not filtered. */
  public readonly integerOnly = input<boolean>(false);
  /** Hides the characters by rendering every box as a password field. */
  public readonly mask = input<boolean>(false);
  /** Scale of the boxes: `sm` makes them smaller and `lg` larger than `md`. */
  public readonly size = input<CubeSize>("md");
  /** `outlined` draws a border around every box, `filled` tints the boxes and shows the border only on focus or when invalid. */
  public readonly variant = input<CubeVariant>("outlined");
  /** Stretches the control to full width, with the boxes sharing it evenly. */
  public readonly block = input<boolean>(false);
  /** Focuses the first box once after the first render, unless the control is disabled. Later changes have no effect. */
  public readonly autofocus = input<boolean>(false);
  /** Blocks all edits while the boxes stay reachable with Tab, the arrow keys, Home and End. */
  public readonly readonly = input<boolean>(false);
  /** Native `tabindex` of every box. `-1` takes all of them out of the tab order. */
  public readonly tabindex = input<number>(0);
  /** Text above the boxes, naming the group through `aria-labelledby`. Leave it empty for no label, `ariaLabel` then names the group. */
  public readonly label = input<string>("");
  /** Id of the first box (the following ones get `-1`, `-2`, ...), e.g. to link an external label. Generated when empty. */
  public readonly inputId = input<string>("");
  /** Accessible name for the group, used while `label` is empty. `null` takes the text of the current language from `TextsService`. */
  public readonly ariaLabel = input<string | null>(null);

  /**
   * Fires with the full code when typing, paste or autofill fills the last empty box.
   * A code written by the form does not fire it, nor does replacing a character of a complete code.
   */
  public readonly complete = output<string>();

  protected readonly resolvedId = computed(() => this.inputId() || this._generatedId);
  protected readonly slots = computed<number[]>(() => Array.from({ length: Math.max(1, this.length()) }, (_, i) => i));
  /** One entry per box; "" while empty. Follows `value` and `length`, and keeps the boxes while they still spell the same text, so gaps survive editing. */
  protected readonly tokens = linkedSignal<string[], string[]>({
    source: () => this._toTokens(this.value()),
    computation: (tokens, previous) => (previous?.value.length === tokens.length && previous.value.join("") === tokens.join("") ? previous.value : tokens),
  });
  protected readonly inputMode = computed(() => (this.integerOnly() ? "numeric" : "text"));

  private readonly _generatedId = `cube-input-otp-${nextId++}`;
  private readonly _inputs = viewChildren<ElementRef<HTMLInputElement>>("slot");

  constructor() {
    super("");

    afterNextRender(() => {
      if (this.autofocus() && !this.isDisabled())
        this._focusSlot(0);
    });
  }

  public focus(): void {
    this._focusSlot(0);
  }

  protected slotId(index: number): string {
    return index === 0 ? this.resolvedId() : `${this.resolvedId()}-${index}`;
  }

  protected token(index: number): string {
    return this.tokens()[index];
  }

  protected onKeydown(event: KeyboardEvent, index: number): void {
    const { key } = event;

    switch (key) {
      case "ArrowLeft":
        event.preventDefault();
        this._focusSlot(index - 1);

        return;
      case "ArrowRight":
        event.preventDefault();
        this._focusSlot(index + 1);

        return;
      case "Home":
        event.preventDefault();
        this._focusSlot(0);

        return;
      case "End":
        event.preventDefault();
        this._focusSlot(this.slots().length - 1);

        return;
    }

    if (this.readonly())
      return;

    switch (key) {
      case "Backspace":
        event.preventDefault();

        if (this.token(index)) {
          this._setToken(index, "");
        } else if (index > 0) {
          this._setToken(index - 1, "");
          this._focusSlot(index - 1);
        }

        return;
      case "Delete":
        event.preventDefault();
        this._setToken(index, "");

        return;
    }

    if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();

      if (!this._accepts(key))
        return;

      this._setToken(index, key);
      this._focusSlot(index + 1);
    }
  }

  protected onInput(event: Event, index: number): void {
    // Reached for input that bypassed keydown (IME, autofill, virtual keyboards): distribute whatever landed in the box.
    const element = event.target as HTMLInputElement;
    const chars = this._sanitize(element.value);
    // A cut, or a soft keyboard whose Backspace arrives without a key, empties the box without a keydown to handle.
    const emptied = element.value === "" && this.token(index) !== "" && !this.readonly();

    element.value = this.token(index);

    if (emptied) {
      this._setToken(index, "");

      return;
    }

    if (!chars.length || this.readonly())
      return;

    this._fill(chars, index);
  }

  protected onPaste(event: ClipboardEvent, index: number): void {
    if (this.readonly())
      return;

    event.preventDefault();
    const chars = this._sanitize(event.clipboardData?.getData("text") ?? "");

    if (!chars.length)
      return;

    // A full code always starts at the first box, a fragment continues from the focused one.
    this._fill(chars, chars.length >= this.slots().length ? 0 : index);
  }

  protected onFocus(event: FocusEvent): void {
    (event.target as HTMLInputElement).select();
  }

  private _accepts(char: string): boolean {
    return this.integerOnly() ? /^\d$/.test(char) : !/\s/.test(char);
  }

  private _sanitize(text: string): string[] {
    return Array.from(text).filter((char) => this._accepts(char));
  }

  private _toTokens(value: string): string[] {
    const chars = Array.from(value);

    return this.slots().map((i) => chars[i] ?? "");
  }

  private _setToken(index: number, char: string): void {
    const tokens = [...this.tokens()];

    tokens[index] = char;
    this._commit(tokens);
  }

  private _fill(chars: string[], from: number): void {
    const tokens = [...this.tokens()];
    const count = this.slots().length;
    let index = from;

    for (const char of chars) {
      if (index >= count)
        break;

      tokens[index++] = char;
    }

    this._commit(tokens);
    this._focusSlot(Math.min(index, count - 1));
  }

  private _isComplete(tokens: string[]): boolean {
    return tokens.every((token) => token !== "");
  }

  private _commit(tokens: string[]): void {
    const wasComplete = this._isComplete(this.tokens());
    const value = tokens.join("");

    this.tokens.set(tokens);
    this.updateValue(value);

    if (this._isComplete(tokens) && !wasComplete)
      this.complete.emit(value);
  }

  private _focusSlot(index: number): void {
    const inputs = this._inputs();
    const clamped = Math.max(0, Math.min(index, inputs.length - 1));

    inputs[clamped]?.nativeElement.focus();
  }
}
