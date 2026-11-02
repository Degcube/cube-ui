import { Directive, computed, input, signal } from "@angular/core";
import { CubeSize } from "../interfaces/cube-size";
import { FormControlBase } from "./form-control.base";

let nextId = 0;

@Directive()
export abstract class ToggleControlBase<T> extends FormControlBase<T> {
  /** Id of the focusable element, e.g. to link an external label. Generated when empty. */
  public readonly inputId = input<string>("");
  /** Keeps the value from changing through user interaction while staying focusable. */
  public readonly readonly = input<boolean>(false);
  /** Scale of the control: `sm` makes it smaller and `lg` larger than `md`. */
  public readonly size = input<CubeSize>("md");
  /** Accessible name when there is no visible label, or when the label alone does not describe the control. */
  public readonly ariaLabel = input<string>("");

  protected readonly id = computed(() => this.inputId() || this._generatedId);

  private readonly _generatedId: string;

  /** @param idPrefix Start of the generated id, e.g. "cube-checkbox". */
  // eslint-disable-next-line @angular-eslint/prefer-inject -- plain values passed by the subclass, not DI tokens
  constructor(emptyValue: T, idPrefix: string) {
    super(emptyValue);
    this._generatedId = `${idPrefix}-${nextId++}`;
  }
}

@Directive()
export abstract class CheckControlBase<T> extends ToggleControlBase<T> {
  protected readonly focused = signal<boolean>(false);

  /** A click flips the native input before `change` fires, so readonly has to cancel the click itself. */
  protected onClick(event: Event): void {
    if (this.readonly())
      event.preventDefault();
  }

  protected onFocus(): void {
    this.focused.set(true);
  }

  protected onBlur(): void {
    this.focused.set(false);
    this.markTouched();
  }
}
