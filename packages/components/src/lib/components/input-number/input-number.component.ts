import { NgTemplateOutlet } from "@angular/common";
import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, inject, input, signal } from "@angular/core";
import { TextFieldBase } from "../../base/text-field.base";
import { CubeIconName } from "../../helpers/icons";
import { LocaleService } from "../../services/locale.service";
import { TextsService } from "../../services/texts.service";
import { IconComponent } from "../icon/icon.component";
import { InputNumberButtonLayout } from "./input-number.types";
import { InputNumberCurrencyDisplay, InputNumberMode, InputNumberRoundingMode, NumberFormatter, createNumberFormatter } from "./number-format";

const REPEAT_DELAY = 400;
const REPEAT_INTERVAL = 50;

@Component({
  selector: "cube-input-number",
  imports: [IconComponent, NgTemplateOutlet],
  templateUrl: "./input-number.component.html",
  styleUrl: "./input-number.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-input-number",
    "[class.cube-input-number--disabled]": "isDisabled()",
    "[class.cube-input-number--invalid]": "isInvalid",
    "[class.cube-input-number--block]": "block()",
    "[class.cube-input-number--sm]": "size() === 'sm'",
    "[class.cube-input-number--lg]": "size() === 'lg'",
    "[class.cube-input-number--variant-filled]": "variant() === 'filled'",
    "[class.cube-input-number--stacked]": "showButtons() && buttonLayout() === 'stacked'",
    "[class.cube-input-number--horizontal]": "showButtons() && buttonLayout() === 'horizontal'",
    "[class.cube-input-number--vertical]": "showButtons() && buttonLayout() === 'vertical'",
    "[class.cube-input-number--clearable]": "clearable()",
    "[class.cube-input-number--has-value]": "value() !== null",
  },
})
export class InputNumberComponent extends TextFieldBase<number | null> {
  protected readonly texts = inject(TextsService).texts;
  private readonly _appLocale = inject(LocaleService).locale;

  /**
   * Lowest value the field commits, also exposed as `aria-valuemin`. `null` leaves it open.
   * Typed values below it stay until blur, Enter or a spin button clamps them. A form-written value also stays through a blur without a change.
   */
  public readonly min = input<number | null>(null);
  /**
   * Highest value the field commits, also exposed as `aria-valuemax`. `null` leaves it open and it wins over `min` when the two cross.
   * Typed values above it stay until blur, Enter or a spin button clamps them. A form-written value also stays through a blur without a change.
   */
  public readonly max = input<number | null>(null);
  /**
   * Amount a spin button or ArrowUp and ArrowDown add or subtract. Expects a positive number, fractions allowed. An empty field counts as 0.
   * The result is clamped to `min` and `max` but not snapped to multiples of `step`.
   */
  public readonly step = input<number>(1);
  /** Shows the spin buttons, which repeat the step while held. ArrowUp and ArrowDown work without them. */
  public readonly showButtons = input<boolean>(false);
  /**
   * Position of the spin buttons: `stacked` puts both in a column at the end of the field, `horizontal` puts decrement before and increment after it,
   * `vertical` puts increment above and decrement below it. Only used with `showButtons`.
   */
  public readonly buttonLayout = input<InputNumberButtonLayout>("stacked");
  /** Icon of the increment spin button. `null` picks `plus` with the `horizontal` `buttonLayout` and `chevron-up` otherwise. */
  public readonly incrementButtonIcon = input<CubeIconName | null>(null);
  /** Icon of the decrement spin button. `null` picks `minus` with the `horizontal` `buttonLayout` and `chevron-down` otherwise. */
  public readonly decrementButtonIcon = input<CubeIconName | null>(null);
  /**
   * `decimal` shows a localized number, `currency` adds the currency set by `currency` and `currencyDisplay` and uses its fraction digits.
   * Ignored with `format` set to `false`.
   */
  public readonly mode = input<InputNumberMode>("decimal");
  /** ISO 4217 code such as `EUR`, used with `mode` set to `currency`. A code that is not three letters throws. */
  public readonly currency = input<string>("USD");
  /**
   * Form of the currency with `mode` set to `currency`: `symbol` shows `€` or `US$`, `narrowSymbol` the shortest symbol such as `$`, `code` shows `EUR`
   * and `name` the written name such as `euros`.
   */
  public readonly currencyDisplay = input<InputNumberCurrencyDisplay>("symbol");
  /**
   * BCP 47 locale for formatting and parsing, such as `de-DE`. `null` takes the locale set through `LocaleService`, which is the one of the browser unless the application chose another.
   * Ignored with `format` set to `false`.
   */
  public readonly locale = input<string | null>(null);
  /** Shows the group separators of the locale, as in `1,234`. Ignored with `format` set to `false`. */
  public readonly useGrouping = input<boolean>(true);
  /**
   * Fewest fraction digits shown, padded with zeros, from 0 to 100. `null` uses none for `decimal` and the digits of the currency for `currency`.
   * Raises the default maximum along with it. Ignored with `format` set to `false`.
   */
  public readonly minFractionDigits = input<number | null>(null);
  /**
   * Most fraction digits kept, from 0 to 100. Throws below `minFractionDigits`. `null` uses 3 for `decimal` and the digits of the currency for `currency`.
   * Ignored with `format` set to `false`.
   */
  public readonly maxFractionDigits = input<number | null>(null);
  /**
   * How a value beyond `maxFractionDigits` is rounded, in the formatted text and, on Enter or a blur after a change, in the form value:
   * `round` half away from zero, `floor` down, `ceil` up, `trunc` toward zero. Ignored with `format` set to `false`.
   */
  public readonly roundingMode = input<InputNumberRoundingMode>("round");
  /**
   * Formats the number through `locale`, `mode`, grouping and fraction digits.
   * `false` shows and parses it as plain text like `1234.5`, with only `prefix` and `suffix` around it.
   */
  public readonly format = input<boolean>(true);
  /** Text shown before the number, such as `~`, and skipped when typed text is parsed. Empty adds nothing. */
  public readonly prefix = input<string>("");
  /** Text shown after the number, such as ` kg` with its leading space, and skipped when typed text is parsed. Empty adds nothing. */
  public readonly suffix = input<string>("");
  /** Character limit for typing, set as native `maxlength`. It counts the whole text, so `prefix`, `suffix` and separators too. `null` sets none. */
  public readonly maxlength = input<number | null>(null);
  /**
   * Lets the value stay `null` when the field is emptied. With `false` blur or Enter replaces `null` with `min`, or with 0 clamped to the range,
   * and an editable field shows that fallback up front while the form still holds `null`.
   */
  public readonly allowEmpty = input<boolean>(true);
  /** Shows a button that sets the value to `null` and focuses the field, as long as there is a value and the field is editable. */
  public readonly clearable = input<boolean>(false);

  protected readonly formatter = computed<NumberFormatter>(() =>
    createNumberFormatter({
      locale: this.locale() ?? this._appLocale() ?? undefined,
      mode: this.mode(),
      currency: this.currency(),
      currencyDisplay: this.currencyDisplay(),
      useGrouping: this.useGrouping(),
      minFractionDigits: this.minFractionDigits(),
      maxFractionDigits: this.maxFractionDigits(),
      prefix: this.prefix(),
      suffix: this.suffix(),
      roundingMode: this.roundingMode(),
      format: this.format(),
    }),
  );
  protected readonly formattedValue = computed<string>(() => {
    const value = this.value();

    // Without allowEmpty an editable field can never be blank: show the value it will be committed to on blur.
    return this.formatter().format(value === null && !this.allowEmpty() && !this.buttonsDisabled() ? this._clamp(this.min() ?? 0) : value);
  });
  protected readonly displayText = computed<string>(() => (this._editing() ? this._editText() : this.formattedValue()));
  protected readonly incrementIcon = computed<CubeIconName>(() => this.incrementButtonIcon() ?? (this.buttonLayout() === "horizontal" ? "plus" : "chevron-up"));
  protected readonly decrementIcon = computed<CubeIconName>(
    () => this.decrementButtonIcon() ?? (this.buttonLayout() === "horizontal" ? "minus" : "chevron-down"),
  );
  protected readonly buttonsDisabled = computed<boolean>(() => this.isDisabled() || this.readonly());

  private readonly _editing = signal<boolean>(false);
  private readonly _editText = signal<string>("");
  private _valueOnFocus: number | null = null;
  private _repeatTimeout: ReturnType<typeof setTimeout> | null = null;
  private _repeatInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    super(null);
    this.destroyRef.onDestroy(() => this.stopSpin());
  }

  public override writeValue(value: number | null | undefined): void {
    super.writeValue(value);
    // A focused field shows the text being edited, so the write has to replace it. And leaving the field must not treat it as an edit.
    this._valueOnFocus = this.value();
    this._editText.set(this.formattedValue());
  }

  /** Adds `direction * step` to the value, clamped to min/max, and re-formats the field. */
  public spin(direction: 1 | -1): void {
    if (this.buttonsDisabled())
      return;

    // An empty field without `allowEmpty` shows the number it will commit, so stepping starts there and not at 0.
    const current = this.value() ?? (this.allowEmpty() ? 0 : this._clamp(this.min() ?? 0));
    const next = this._clamp(this._round(current + direction * this.step()));

    if (next !== this.value())
      this.updateValue(next);

    this._editText.set(this.formatter().format(next));
  }

  public clear(): void {
    if (this.buttonsDisabled() || this.value() === null)
      return;

    this.stopSpin();
    this._editText.set("");
    this.updateValue(null);
    this.focus();
  }

  protected override onDisabled(): void {
    this.stopSpin();
  }

  protected startSpin(event: Event, direction: 1 | -1): void {
    // Only the primary button: a right click opens the context menu, where no pointerup would end the repetition.
    if (event instanceof MouseEvent && event.button !== 0)
      return;

    // Keep focus on the field so the caret and the touched state behave like typing.
    event.preventDefault();

    if (this.buttonsDisabled())
      return;

    this.stopSpin();
    this.focus();
    this.spin(direction);
    this._repeatTimeout = setTimeout(() => {
      this._repeatInterval = setInterval(() => this.spin(direction), REPEAT_INTERVAL);
    }, REPEAT_DELAY);
  }

  protected stopSpin(): void {
    if (this._repeatTimeout !== null)
      clearTimeout(this._repeatTimeout);

    if (this._repeatInterval !== null)
      clearInterval(this._repeatInterval);

    this._repeatTimeout = null;
    this._repeatInterval = null;
  }

  protected onFocus(): void {
    this._valueOnFocus = this.value();
    this._editText.set(this.formattedValue());
    this._editing.set(true);
  }

  protected onInput(event: Event): void {
    const text = (event.target as HTMLInputElement).value;

    this._editText.set(text);

    const parsed = this.formatter().parse(text);

    if (parsed === null) {
      // No digits at all, in any script, counts as "cleared"; partial garbage keeps the last valid value until blur re-formats it.
      if (!/\p{Nd}/u.test(text) && this.value() !== null)
        this.updateValue(null);

      return;
    }

    // Not clamped here: the model mirrors what is typed (aria-valuenow included) until the value is committed.
    if (parsed !== this.value())
      this.updateValue(parsed);
  }

  protected onBlur(): void {
    this.stopSpin();

    // Passing through must not rewrite what the form holds; an empty field still takes its `allowEmpty` fallback, which it already shows.
    if (!this.buttonsDisabled() && (this.value() === null || this.value() !== this._valueOnFocus))
      this._commit();

    this._editing.set(false);
    this.markTouched();
  }

  protected onClearPointerDown(event: Event): void {
    // Keep the focus on the field while the clear button is clicked, so no blur (and no touched state) is triggered.
    event.preventDefault();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (this.buttonsDisabled())
      return;

    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      this.spin(event.key === "ArrowUp" ? 1 : -1);
    } else if (event.key === "Enter") {
      // Let the form submit, but with a committed (clamped, rounded, re-formatted) value.
      this._commit();
      this._editText.set(this.formattedValue());
    }
  }

  private _commit(): void {
    const value = this.value();
    const committed = value === null ? (this.allowEmpty() ? null : this._clamp(this.min() ?? 0)) : this._clamp(this.formatter().round(value));

    if (committed !== value)
      this.updateValue(committed);
  }

  private _clamp(value: number): number {
    const min = this.min();
    const max = this.max();
    let result = value;

    if (min !== null && result < min)
      result = min;

    if (max !== null && result > max)
      result = max;

    return result;
  }

  /** Removes binary floating point noise (0.1 + 0.2) using the precision of the step and the current value. */
  private _round(value: number): number {
    const decimals = Math.max(this._decimals(this.step()), this._decimals(this.value() ?? 0));

    return Number(value.toFixed(Math.min(decimals, 20)));
  }

  private _decimals(value: number): number {
    // String() writes numbers below 1e-6 with an exponent: "1.5e-7" has one digit in the mantissa and seven more from the exponent.
    const [mantissa, exponent = "0"] = String(value).split("e");
    const fraction = mantissa.split(".")[1] ?? "";

    return Math.max(fraction.length - Number(exponent), 0);
  }
}
