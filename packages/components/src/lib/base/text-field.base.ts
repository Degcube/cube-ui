import { Directive, ElementRef, afterNextRender, computed, input, viewChild } from "@angular/core";
import { CubeSize, CubeVariant } from "../interfaces/cube-size";
import { FormControlBase } from "./form-control.base";

let nextId = 0;

@Directive()
export abstract class TextFieldBase<T> extends FormControlBase<T> {
  /** Field key in a native form submit, set as the `name` attribute. Empty leaves the field out of such a submit. */
  public readonly name = input<string>("");
  /** Text above the field, linked to it through `for`. Leave it empty for no label. */
  public readonly label = input<string>("");
  /** Hint shown while the field is empty. */
  public readonly placeholder = input<string>("");
  /** Blocks editing by the user, clear and spin buttons included, while the field stays focusable. */
  public readonly readonly = input<boolean>(false);
  /** Stretches the control to the full width of its container. */
  public readonly block = input<boolean>(false);
  /** Scale of the field: `sm` and `lg` reduce or enlarge its padding and font size compared to `md`. */
  public readonly size = input<CubeSize>("md");
  /** `outlined` draws a border on the control background, `filled` uses a tinted background and shows the border only on focus or when invalid. */
  public readonly variant = input<CubeVariant>("outlined");
  /** Focuses the field once after the first render, unless it is disabled. Later changes have no effect. */
  public readonly autofocus = input<boolean>(false);
  /** Id of the native field, e.g. to link an external label. Generated when empty. */
  public readonly inputId = input<string>("");
  /** Accessible name when there is no visible label. */
  public readonly ariaLabel = input<string>("");
  /** Id of an element that describes the field, such as a hint or an error text, or several ids separated by spaces. */
  public readonly ariaDescribedBy = input<string>("");
  /**
   * Sets the native `required` attribute, which assistive technology announces. On its own it validates nothing in a reactive form: with
   * `formControl`, `formControlName` or `ngModel` on the same element Angular adds its `required` validator.
   */
  public readonly required = input<boolean>(false);

  protected readonly resolvedId = computed(() => this.inputId() || this._generatedId);
  protected readonly fieldRef = viewChild.required<ElementRef<HTMLInputElement | HTMLTextAreaElement>>("field");

  private readonly _generatedId = `${this.hostElement.localName}-${nextId++}`;

  // eslint-disable-next-line @angular-eslint/prefer-inject -- plain value passed by the subclass, not a DI token
  constructor(emptyValue: T) {
    super(emptyValue);

    afterNextRender(() => {
      if (this.autofocus() && !this.isDisabled())
        this.focus();
    });
  }

  public focus(): void {
    this.fieldRef().nativeElement.focus();
  }

  /** `own` is the id of a description the component renders itself, such as a counter. */
  protected describedBy(own: string | null = null): string | null {
    return [own, this.ariaDescribedBy()].filter((id) => !!id).join(" ") || null;
  }
}
