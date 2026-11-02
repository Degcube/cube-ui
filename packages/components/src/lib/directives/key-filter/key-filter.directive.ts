import { Directive, OnChanges, SimpleChanges, computed, input } from "@angular/core";
import { AbstractControl, NG_VALIDATORS, ValidationErrors, Validator } from "@angular/forms";
import { KeyFilterError, KeyFilterPattern } from "./key-filter.types";

/** Regexes behind the presets. Anchored, so they also validate whole values. */
export const KEY_FILTER_PATTERNS: Readonly<Record<KeyFilterPattern, RegExp>> = {
  int: /^-?[0-9]*$/,
  pint: /^[0-9]*$/,
  num: /^-?[0-9.]*$/,
  pnum: /^[0-9.]*$/,
  money: /^[0-9.,\s]*$/,
  hex: /^[0-9A-Fa-f]*$/,
  email: /^[\w.@-]*$/,
  alpha: /^[A-Za-z_]*$/,
  alphanum: /^\w*$/,
};

@Directive({
  selector: "input[cubeKeyFilter], textarea[cubeKeyFilter], cube-input-text[cubeKeyFilter], cube-textarea[cubeKeyFilter]",
  providers: [{ provide: NG_VALIDATORS, useExisting: KeyFilterDirective, multi: true }],
  // Both events bubble from the inner field of cube-input-text and cube-textarea, and cancelling them at the host still blocks the insertion.
  host: {
    "(keydown)": "onKeydown($event)",
    "(beforeinput)": "onBeforeInput($event)",
  },
})
export class KeyFilterDirective implements OnChanges, Validator {
  /**
   * Characters that may be entered, as a preset or your own `RegExp`. Each one is tested alone, so its position is not checked: `int` takes a `-` anywhere.
   * Presets: `pint` digits, `int` digits and `-`, `pnum` digits and `.`, `num` digits, `.` and `-`, `money` digits, `.`, `,` and whitespace, `hex` hex digits,
   * `email` ASCII letters, digits, `_`, `.`, `-` and `@`, `alpha` ASCII letters and `_`, `alphanum` ASCII letters, digits and `_`.
   */
  public readonly cubeKeyFilter = input.required<KeyFilterPattern | RegExp>();
  /**
   * Blocks nothing and validates the control value instead, with the error under `keyFilter`. Empty values pass.
   * The pattern then tests the whole value, so a custom `RegExp` without `^` and `$` passes any value with one matching part.
   */
  public readonly validateOnly = input<boolean>(false);

  private readonly _regex = computed<RegExp>(() => {
    const pattern = this.cubeKeyFilter();

    return pattern instanceof RegExp ? pattern : KEY_FILTER_PATTERNS[pattern];
  });
  private readonly _patternName = computed<string>(() => {
    const pattern = this.cubeKeyFilter();

    return pattern instanceof RegExp ? pattern.source : pattern;
  });
  private _onValidatorChange?: () => void;

  public ngOnChanges(changes: SimpleChanges): void {
    // The control validates by itself at the start: asking it again would fire `valueChanges` on every load.
    if (Object.values(changes).some((change) => !change.firstChange))
      this._onValidatorChange?.();
  }

  public validate(control: AbstractControl): ValidationErrors | null {
    if (!this.validateOnly())
      return null;

    const value: unknown = control.value;

    if (value === null || value === undefined || value === "")
      return null;

    const text = String(value);

    if (this._test(text))
      return null;

    const error: KeyFilterError = { pattern: this._patternName(), actualValue: text };

    return { keyFilter: error };
  }

  public registerOnValidatorChange(fn: () => void): void {
    this._onValidatorChange = fn;
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (this.validateOnly())
      return;

    // Printable character without a modifier; shortcuts and navigation keys pass through.
    const { key } = event;

    if (key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey)
      return;

    if (!this._isValidInsertion(key))
      event.preventDefault();
  }

  protected onBeforeInput(event: InputEvent): void {
    if (this.validateOnly())
      return;

    // Covers paste, drop, IME and virtual keyboards. Deletions and formatting commands carry no data and are never blocked.
    if (!event.inputType.startsWith("insert") || event.data === null)
      return;

    if (!this._isValidInsertion(event.data))
      event.preventDefault();
  }

  /** Every character of the inserted text must match on its own; line breaks are left to the element (textarea). */
  private _isValidInsertion(text: string): boolean {
    for (const char of text) {
      if (char === "\n" || char === "\r")
        continue;

      if (!this._test(char))
        return false;
    }

    return true;
  }

  private _test(text: string): boolean {
    const regex = this._regex();

    regex.lastIndex = 0;

    return regex.test(text);
  }
}
