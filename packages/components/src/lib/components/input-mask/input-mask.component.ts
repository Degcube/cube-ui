import { ChangeDetectionStrategy, Component, ViewEncapsulation, afterRenderEffect, computed, inject, input, output, untracked } from "@angular/core";
import { TextFieldBase } from "../../base/text-field.base";
import { TextsService } from "../../services/texts.service";
import { IconComponent } from "../icon/icon.component";
import { InputMaskDefinition } from "./input-mask.types";

/** Mask characters: 9 = digit, a = letter (`characterPattern`), * = letter or digit. `?` marks the start of the optional part. */
const DIGIT = /[0-9]/;
const ALPHANUMERIC = /[A-Za-z0-9]/;
const DEFAULT_CHARACTER_PATTERN = /[A-Za-z]/;
/** Delay before positioning the caret on focus: browsers place their own caret after the focus event on pointer focus. */
const FOCUS_CARET_DELAY = 10;

@Component({
  selector: "cube-input-mask",
  imports: [IconComponent],
  templateUrl: "./input-mask.component.html",
  styleUrl: "./input-mask.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-input-mask",
    "[class.cube-input-mask--disabled]": "isDisabled()",
    "[class.cube-input-mask--invalid]": "isInvalid",
    "[class.cube-input-mask--block]": "block()",
    "[class.cube-input-mask--sm]": "size() === 'sm'",
    "[class.cube-input-mask--lg]": "size() === 'lg'",
    "[class.cube-input-mask--variant-filled]": "variant() === 'filled'",
    "[class.cube-input-mask--filled]": "value() !== ''",
  },
})
export class InputMaskComponent extends TextFieldBase<string> {
  protected readonly texts = inject(TextsService).texts;

  /**
   * Pattern of the field: `9` takes a digit, `a` a letter (see `characterPattern`), `*` a letter or digit, and `?` makes all slots after it optional.
   * Every other character is a literal, these four cannot be escaped. Examples: `(999) 999-9999`, `99/99/9999`, `aa-9999?9`.
   * The form holds `""` until a character is typed.
   */
  public readonly mask = input.required<string>();
  /**
   * Character shown in empty slots. A string as long as the mask sets one character per position, an empty string falls back to `_`.
   * A typed character equal to its slot character counts as empty, so pick one the slot rejects.
   */
  public readonly slotChar = input<string>("_");
  /** Regex a single character must match to fill an `a` slot. Its `g` and `y` flags are ignored. */
  public readonly characterPattern = input<RegExp>(DEFAULT_CHARACTER_PATTERN);
  /** Empties the field and the form value on blur when the required part is not completely filled. `false` keeps partial text. Ignored with `keepBuffer`. */
  public readonly autoClear = input<boolean>(true);
  /** Leaves the buffer (slot characters included) in the field on blur instead of re-deriving, trimming or auto-clearing it. */
  public readonly keepBuffer = input<boolean>(false);
  /** Writes only the typed characters to the form, without literals and slot characters. `complete` emits the same text. */
  public readonly unmask = input<boolean>(false);
  /** Shows a button that empties the value while there is one and the field is neither disabled nor read-only. */
  public readonly clearable = input<boolean>(false);
  /** Token for the native `autocomplete` attribute, such as `tel`. Autofilled text runs through the mask. */
  public readonly autocomplete = input<string>("off");

  /**
   * Fires with the form value, which follows `unmask`, each time user input fills the last required slot.
   * A value written by the form does not fire it, nor does an edit that leaves the required part filled.
   */
  public readonly complete = output<string>();

  private readonly _definition = computed<InputMaskDefinition>(() => this._parse(this.mask(), this.slotChar(), this.characterPattern()));
  private _appliedDefinition: InputMaskDefinition | null = null;
  private _buffer: string[] = [];
  private _focusText = "";
  /** `_focusText` with the mask applied: focus turns an empty field into `(___) ___-____`. */
  private _focusMasked = "";
  private _lastEmitted: string | null = null;
  private _wasComplete = false;

  constructor() {
    super("");

    // The write phase runs before the autofocus hook of the base class, so `onFocus` sees the applied value.
    afterRenderEffect({
      write: () => {
        // Re-apply the form value whenever it, or the mask, changes. Values we produced ourselves are already in the field.
        const definition = this._definition();
        const value = this.value();

        untracked(() => {
          const definitionChanged = definition !== this._appliedDefinition;

          if (definitionChanged) {
            this._appliedDefinition = definition;
            this._buffer = [...definition.defaultBuffer];
          }

          if (definitionChanged || value !== this._lastEmitted)
            this._applyValue(value);
        });
      },
    });
  }

  /** Characters typed so far, without literals and slot characters. */
  public get unmaskedValue(): string {
    const { tests } = this._definition();

    return this._buffer.filter((char, i) => tests[i] !== null && char !== this._placeholderAt(i)).join("");
  }

  public clear(): void {
    if (this.isDisabled() || this.readonly())
      return;

    const field = this.fieldRef().nativeElement;

    this._clearBuffer(0, this._definition().length);
    this._setFieldValue(document.activeElement === field ? this._buffer.join("") : "");
    this._commit();
    this._setCaret(this._definition().firstNonMaskPos);
  }

  protected onFocus(): void {
    if (this.readonly())
      return;

    const field = this.fieldRef().nativeElement;

    this._focusText = field.value;
    this._checkVal(true);
    this._focusMasked = field.value;
    setTimeout(() => {
      if (field !== document.activeElement)
        return;

      const pos = this._checkVal(true);

      if (this._isCompleted()) {
        field.setSelectionRange(0, this._definition().length);
      } else {
        this._setCaret(pos);
      }
    }, FOCUS_CARET_DELAY);
  }

  protected onBlur(): void {
    if (this.readonly()) {
      // A read-only field must not rewrite (or auto-clear) its own value.
      this.markTouched();

      return;
    }

    const field = this.fieldRef().nativeElement;

    if (!this.keepBuffer())
      this._checkVal(false);

    this._commit();

    if (field.value !== this._focusText)
      field.dispatchEvent(new Event("change", { bubbles: true }));

    this.markTouched();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (this.readonly())
      return;

    const field = this.fieldRef().nativeElement;
    const { key } = event;

    if (key === "Backspace" || key === "Delete") {
      event.preventDefault();
      let begin = field.selectionStart ?? 0;
      let end = field.selectionEnd ?? begin;

      if (end === begin) {
        if (key === "Delete") {
          begin = this._seekNext(begin - 1);
          end = this._seekNext(begin);
        } else {
          begin = this._seekPrev(begin);
        }
      }

      this._clearBuffer(begin, end);
      this._shiftLeft(begin, end - 1);
      this._commit();

      return;
    }

    if (key === "Escape") {
      // Restore the value the field had on focus. When nothing changed the key bubbles on (e.g. to close a dialog).
      if (field.value === this._focusMasked)
        return;

      event.preventDefault();
      this._setFieldValue(this._focusText);
      const pos = this._checkVal(true);

      this._commit();
      this._setCaret(pos);

      return;
    }

    if (key === "Enter") {
      // Let the form submit, but with an up-to-date model.
      this._checkVal(true);
      this._commit();

      return;
    }

    // Printable character (not a shortcut): insert into the buffer instead of the native text.
    if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      this._insert(key);
    }
  }

  protected onPaste(event: ClipboardEvent): void {
    if (this.readonly())
      return;

    event.preventDefault();
    const text = event.clipboardData?.getData("text") ?? "";

    if (text)
      this._insert(text);
  }

  protected onClearPointerDown(event: Event): void {
    // Keep the focus (and the visible mask) on the input while the clear button is clicked.
    event.preventDefault();
  }

  protected onInput(): void {
    // Fallback for input that bypassed keydown (IME composition, autofill, cut, Android soft keyboards): re-derive the buffer.
    const pos = this._checkVal(true);

    this._commit();
    this._setCaret(pos);
  }

  private _parse(mask: string, slotChar: string, characterPattern: RegExp): InputMaskDefinition {
    // A `g` or `y` regex would start each `test` at the position of the previous one, but every test here is about one character.
    const letter = new RegExp(characterPattern.source, characterPattern.flags.replace(/[gy]/g, ""));
    const maskTests: Readonly<Record<string, RegExp>> = { "9": DIGIT, a: letter, "*": ALPHANUMERIC };
    const tests: (RegExp | null)[] = [];
    const defaultBuffer: string[] = [];
    let partialPosition = -1;
    let firstNonMaskPos = -1;
    let lastRequiredNonMaskPos = -1;

    for (const char of mask) {
      if (char === "?") {
        partialPosition = tests.length;
        continue;
      }

      const test = maskTests[char] ?? null;
      const index = tests.length;

      tests.push(test);

      if (test) {
        if (firstNonMaskPos < 0)
          firstNonMaskPos = index;

        if (partialPosition < 0)
          lastRequiredNonMaskPos = index;

        defaultBuffer.push(index < slotChar.length ? slotChar.charAt(index) : slotChar.charAt(0) || "_");
      } else {
        defaultBuffer.push(char);
      }
    }

    const length = tests.length;

    return { tests, length, partialPosition: partialPosition < 0 ? length : partialPosition, firstNonMaskPos, lastRequiredNonMaskPos, defaultBuffer };
  }

  private _placeholderAt(index: number): string {
    return this._definition().defaultBuffer[index];
  }

  private _applyValue(value: string): void {
    this._lastEmitted = value;

    if (!value) {
      this._clearBuffer(0, this._definition().length);
      this._setFieldValue("");
      this._wasComplete = false;

      return;
    }

    this._setFieldValue(value);
    // With `unmask` the form holds slot characters only, so a digit that equals a literal of the mask still belongs in a slot.
    this._checkVal(true, !this.unmask());
    this._wasComplete = this._isCompleted();
  }

  /** Inserts typed or pasted text at the caret, replacing the selection. Characters that do not fit their slot are dropped. */
  private _insert(text: string): void {
    const field = this.fieldRef().nativeElement;
    const { tests, length } = this._definition();
    const begin = field.selectionStart ?? 0;
    const end = field.selectionEnd ?? begin;

    if (end > begin) {
      this._clearBuffer(begin, end);
      this._shiftLeft(begin, end - 1);
    }

    let pos = this._seekNext(begin - 1);

    for (const char of text) {
      if (pos >= length)
        break;

      if (tests[pos]?.test(char)) {
        this._shiftRight(pos);
        this._buffer[pos] = char;
        pos = this._seekNext(pos);
      }
    }

    this._writeBuffer();
    this._setCaret(pos);
    this._commit();
  }

  /** First editable position after `pos`, or the mask length. */
  private _seekNext(pos: number): number {
    const { tests, length } = this._definition();
    let next = pos;

    while (++next < length) {
      if (tests[next])
        return next;
    }

    return length;
  }

  /** Last editable position before `pos`, or -1. */
  private _seekPrev(pos: number): number {
    const { tests } = this._definition();
    let prev = pos;

    while (--prev >= 0) {
      if (tests[prev])
        return prev;
    }

    return prev;
  }

  private _clearBuffer(start: number, end: number): void {
    const { tests, length } = this._definition();

    for (let i = Math.max(start, 0); i < end && i < length; i++) {
      if (tests[i])
        this._buffer[i] = this._placeholderAt(i);
    }
  }

  /** Fills the cleared range starting at `begin` by pulling the characters after `end` left. */
  private _shiftLeft(begin: number, end: number): void {
    if (begin < 0)
      return;

    const { tests, length, firstNonMaskPos } = this._definition();

    for (let i = begin, j = this._seekNext(end); i < length; i++) {
      const test = tests[i];

      if (!test)
        continue;

      if (j < length && test.test(this._buffer[j])) {
        this._buffer[i] = this._buffer[j];
        this._buffer[j] = this._placeholderAt(j);
      } else {
        break;
      }

      j = this._seekNext(j);
    }

    this._writeBuffer();
    this._setCaret(Math.max(firstNonMaskPos, begin));
  }

  /** Makes room at `pos` by pushing later characters right; the last one is dropped when it no longer fits. */
  private _shiftRight(pos: number): void {
    const { tests, length } = this._definition();
    let carry = this._placeholderAt(pos);

    for (let i = pos; i < length; i++) {
      const test = tests[i];

      if (!test)
        continue;

      const next = this._seekNext(i);
      const current = this._buffer[i];

      this._buffer[i] = carry;

      if (next < length && tests[next]?.test(current)) {
        carry = current;
      } else {
        break;
      }
    }
  }

  private _writeBuffer(): void {
    this._setFieldValue(this._buffer.join(""));
  }

  private _setFieldValue(text: string): void {
    this.fieldRef().nativeElement.value = text;
  }

  private _setCaret(pos: number): void {
    const field = this.fieldRef().nativeElement;

    if (document.activeElement === field)
      field.setSelectionRange(pos, pos);
  }

  /**
   * Rebuilds the buffer from the field's text (typed, pasted or written by the form) and returns the next free position.
   * With `allow` false (blur) an incomplete value is cleared when `autoClear` is on, or when nothing was typed at all.
   * With `hasLiterals` false the text holds no mask literals, so none of its characters are skipped as one.
   */
  private _checkVal(allow: boolean, hasLiterals = true): number {
    const field = this.fieldRef().nativeElement;
    const { tests, length, partialPosition, defaultBuffer } = this._definition();
    const text = field.value;
    let lastMatch = -1;
    let pos = 0;

    for (let i = 0; i < length; i++) {
      const test = tests[i];

      if (test) {
        this._buffer[i] = this._placeholderAt(i);

        while (pos < text.length) {
          const char = text.charAt(pos++);

          if (test.test(char)) {
            this._buffer[i] = char;
            lastMatch = i;
            break;
          }
        }

        if (this._buffer[i] === this._placeholderAt(i)) {
          this._clearBuffer(i + 1, length);
          break;
        }
      } else if (hasLiterals && this._buffer[i] === text.charAt(pos) && i !== partialPosition) {
        pos++;
        lastMatch = i;
      }
    }

    if (allow) {
      this._writeBuffer();
    } else if (lastMatch + 1 < partialPosition) {
      if (this.autoClear() || this._buffer.join("") === defaultBuffer.join("")) {
        this._clearBuffer(0, length);
        this._setFieldValue("");
      } else {
        this._writeBuffer();
      }
    } else {
      this._writeBuffer();
      this._setFieldValue(field.value.substring(0, lastMatch + 1));
    }

    return this._seekNext(lastMatch);
  }

  private _isCompleted(): boolean {
    const { tests, firstNonMaskPos, lastRequiredNonMaskPos } = this._definition();

    for (let i = firstNonMaskPos; i >= 0 && i <= lastRequiredNonMaskPos; i++) {
      if (tests[i] && this._buffer[i] === this._placeholderAt(i))
        return false;
    }

    return true;
  }

  /** Masked text for the model: the full buffer, minus unfilled optional slots at the end. */
  private _maskedValue(): string {
    const { tests, length, partialPosition } = this._definition();
    let end = partialPosition;

    for (let i = partialPosition; i < length; i++) {
      if (tests[i] && this._buffer[i] !== this._placeholderAt(i))
        end = i + 1;
    }

    return this._buffer.join("").substring(0, end);
  }

  private _commit(): void {
    const raw = this.unmaskedValue;
    const modelValue = this.unmask() ? raw : raw ? this._maskedValue() : "";

    if (modelValue !== this._lastEmitted) {
      this._lastEmitted = modelValue;
      this.updateValue(modelValue);
    }

    const completed = raw.length > 0 && this._isCompleted();

    if (completed && !this._wasComplete)
      this.complete.emit(modelValue);

    this._wasComplete = completed;
  }
}
