import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, computed, input, output, signal, viewChildren } from "@angular/core";
import { FormControlBase } from "../../base/form-control.base";
import { selectedOptionSet } from "../../helpers/option-list";
import { CubeSize } from "../../interfaces/cube-size";
import { SelectOption } from "../../interfaces/select-option";
import { IconComponent } from "../icon/icon.component";

@Component({
  selector: "cube-select-button",
  imports: [IconComponent],
  templateUrl: "./select-button.component.html",
  styleUrl: "./select-button.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: "group",
    "[class]": "hostClasses()",
    "[class.cube-select-button--disabled]": "isDisabled()",
    "[class.cube-select-button--invalid]": "isInvalid",
    "[class.cube-select-button--block]": "block()",
    "[attr.aria-label]": "ariaLabel() || null",
    "[attr.aria-labelledby]": "ariaLabelledBy() || null",
  },
})
export class SelectButtonComponent<T = unknown> extends FormControlBase<T | T[] | null> {
  /** One button per option, with its icon and label. An option's `disabled` disables that button. */
  public readonly options = input.required<SelectOption<T>[]>();
  /** Lets several options be selected: every change writes a `T[]`. Until then the value stays `null` unless the form sets an array. */
  public readonly multiple = input<boolean>(false);
  /** Lets the user deselect the last selected option. With `false` a click on it does nothing. */
  public readonly allowEmpty = input<boolean>(true);
  /** Scale of the buttons: `sm` and `lg` change the text size and padding relative to `md`. */
  public readonly size = input<CubeSize>("md");
  /** Stretches the control to the full width of its container and shares it equally between the buttons. */
  public readonly block = input<boolean>(false);
  /** Accessible name for the button group, for use without a visible `label`. An empty string leaves `aria-label` off. */
  public readonly ariaLabel = input<string>("");
  /** Space-separated ids of the elements that name the button group. An empty string leaves `aria-labelledby` off. */
  public readonly ariaLabelledBy = input<string>("");
  /** Decides if an option holds a selected value: receives the option value and the model value, returns `true` on a match. Uses `===` unless set. */
  public readonly compareWith = input<(a: T, b: T) => boolean>((a: T, b: T) => a === b);

  /** Fires with the new value after a click on an option: `T` or `null`, with `multiple` a `T[]`. Not when the form writes a value. */
  public readonly selectionChange = output<T | T[] | null>();

  protected readonly hostClasses = computed(() => `cube-select-button cube-select-button--${this.size()}`);
  /** Index of the option that last had focus; drives the roving tabindex. */
  protected readonly activeIndex = signal<number>(-1);
  /** The option reachable with Tab: the last focused one, else the first selected, else the first enabled. */
  protected readonly tabbableIndex = computed<number>(() => {
    const options = this.options();
    const active = this.activeIndex();

    if (active >= 0 && active < options.length && !options[active].disabled)
      return active;

    const selected = options.findIndex((option) => !option.disabled && this.isSelected(option));

    return selected >= 0 ? selected : options.findIndex((option) => !option.disabled);
  });

  private readonly _optionElements = viewChildren<ElementRef<HTMLButtonElement>>("optionEl");
  private readonly _selectedValues = computed<T[]>(() => {
    const value = this.value();

    if (Array.isArray(value))
      return value;

    return value === null ? [] : [value];
  });
  private readonly _selectedSet = computed<ReadonlySet<SelectOption<T>>>(() => selectedOptionSet(this.options(), this._selectedValues(), this.compareWith()));

  constructor() {
    super(null);
  }

  protected isSelected(option: SelectOption<T>): boolean {
    return this._selectedSet().has(option);
  }

  protected select(option: SelectOption<T>): void {
    if (this.isDisabled() || option.disabled)
      return;

    const next = this.multiple() ? this._toggleMultiple(option) : this._toggleSingle(option);

    if (next === undefined)
      return;

    this.updateValue(next);
    this.selectionChange.emit(next);
  }

  protected onFocus(index: number): void {
    this.activeIndex.set(index);
  }

  protected onKeydown(event: KeyboardEvent, index: number): void {
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        event.preventDefault();
        this._focusOption(this._nextEnabledIndex(index, 1));
        break;
      case "ArrowLeft":
      case "ArrowUp":
        event.preventDefault();
        this._focusOption(this._nextEnabledIndex(index, -1));
        break;
      case "Home":
        event.preventDefault();
        this._focusOption(this._nextEnabledIndex(-1, 1));
        break;
      case "End":
        event.preventDefault();
        this._focusOption(this._nextEnabledIndex(this.options().length, -1));
        break;
    }
  }

  /** Returns the next value, or undefined when the interaction is not allowed. */
  private _toggleSingle(option: SelectOption<T>): T | null | undefined {
    if (!this.isSelected(option))
      return option.value;

    return this.allowEmpty() ? null : undefined;
  }

  /** Returns the next value, or undefined when the interaction is not allowed. */
  private _toggleMultiple(option: SelectOption<T>): T[] | undefined {
    const current = this._selectedValues();

    if (!this.isSelected(option))
      return [...current, option.value];

    const compare = this.compareWith();
    const next = current.filter((item) => !compare(option.value, item));

    return next.length > 0 || this.allowEmpty() ? next : undefined;
  }

  /** Index of the next enabled option in the given direction, wrapping around; -1 when there is none. */
  private _nextEnabledIndex(from: number, direction: 1 | -1): number {
    const options = this.options();
    const count = options.length;

    for (let step = 1; step <= count; step++) {
      const index = (((from + direction * step) % count) + count) % count;

      if (!options[index].disabled)
        return index;
    }

    return -1;
  }

  private _focusOption(index: number): void {
    if (index < 0)
      return;

    this.activeIndex.set(index);
    this._optionElements()[index]?.nativeElement.focus();
  }
}
