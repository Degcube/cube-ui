import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, computed, inject, input, output, viewChildren } from "@angular/core";
import { FormControlBase } from "../../base/form-control.base";
import { OptionListItem, selectAllState, selectionValues, toggleAllValues } from "../../helpers/option-list";
import { OptionListView } from "../../helpers/option-list-view";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { SelectOption, SelectOptionGroup } from "../../interfaces/select-option";
import { TextsService } from "../../services/texts.service";
import { CheckIndicatorComponent } from "../check-indicator/check-indicator.component";
import { IconComponent } from "../icon/icon.component";
import { ListboxValue } from "./listbox.types";

let nextId = 0;

@Component({
  selector: "cube-listbox",
  imports: [IconComponent, CheckIndicatorComponent],
  templateUrl: "./listbox.component.html",
  styleUrl: "./listbox.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-listbox",
    "[class.cube-listbox--disabled]": "isDisabled()",
    "[class.cube-listbox--invalid]": "isInvalid",
    "[class.cube-listbox--block]": "block()",
    "[class.cube-listbox--checkbox]": "multiple() && checkbox()",
    "[class.cube-listbox--sm]": "size() === 'sm'",
    "[class.cube-listbox--lg]": "size() === 'lg'",
    "[class.cube-listbox--variant-filled]": "variant() === 'filled'",
  },
})
export class ListboxComponent<T = unknown> extends FormControlBase<ListboxValue<T>> {
  protected readonly texts = inject(TextsService).texts;

  /** Options of the list, flat or as groups. An entry with `items` is a group: its `label` becomes a heading and only its items can be picked. */
  public readonly options = input.required<SelectOption<T>[] | SelectOptionGroup<T>[]>();
  /** Text above the list, which also names it through `aria-labelledby`. Leave it empty for no label. */
  public readonly label = input<string>("");
  /** Lets several options be selected: every change writes a `T[]`. Until then the value stays `null` unless the form sets an array. */
  public readonly multiple = input<boolean>(false);
  /**
   * Makes a plain click replace the selection and Ctrl/Meta+click toggle one option, instead of every click toggling.
   * The keyboard keeps toggling. Only used with `multiple`.
   */
  public readonly metaKeySelection = input<boolean>(false);
  /** Shows a check box in front of each option, and selected rows drop their background. Only used with `multiple`. */
  public readonly checkbox = input<boolean>(false);
  /** Shows a check icon at the end of selected options. */
  public readonly checkmark = input<boolean>(false);
  /** Adds a search box above the list that narrows the options by label, ignoring case. */
  public readonly filter = input<boolean>(false);
  /** Hint text in the search box. Only used with `filter`. `null` takes the text of the current language from `TextsService`. */
  public readonly filterPlaceholder = input<string | null>(null);
  /** Shows a select-all checkbox above the list. It acts on the enabled options the filter leaves. Only used with `multiple`, where Ctrl+A works without it. */
  public readonly showToggleAll = input<boolean>(true);
  /** Text and `aria-label` of the select-all checkbox. Only used with `showToggleAll`. `null` takes the text of the current language from `TextsService`. */
  public readonly selectAllLabel = input<string | null>(null);
  /** List text while `options` holds no option. `null` takes the text of the current language from `TextsService`. */
  public readonly emptyMessage = input<string | null>(null);
  /** List text when the search box matches nothing. Only used with `filter`. `null` takes the text of the current language from `TextsService`. */
  public readonly emptyFilterMessage = input<string | null>(null);
  /** Max height of the scrollable list, any CSS length. */
  public readonly scrollHeight = input<string>("200px");
  /** Stretches the control to the full width of its container. */
  public readonly block = input<boolean>(false);
  /** Scale of the control: `sm` and `lg` change the font size relative to `md`. */
  public readonly size = input<CubeSize>("md");
  /** Look of the box: `outlined` has a border, `filled` a tinted background with a border only on focus or when invalid. */
  public readonly variant = input<CubeVariant>("outlined");
  /** Decides if an option holds a selected value: receives the option value and the model value, returns `true` on a match. Uses `===` unless set. */
  public readonly compareWith = input<(a: T, b: T) => boolean>((a: T, b: T) => a === b);
  /** Id of the focusable list element, for references from outside such as `aria-controls`. Generated when empty. */
  public readonly inputId = input<string>("");
  /** Accessible name for the list, for use without a visible `label`. An empty string leaves `aria-label` off. */
  public readonly ariaLabel = input<string>("");
  /** Space-separated ids of the elements that name the list, in place of `label`. An empty string falls back to `label`. */
  public readonly ariaLabelledBy = input<string>("");

  /** Fires with the whole new value after the user changes the selection: `T` in single mode, `T[]` with `multiple`. Not when the form writes a value. */
  public readonly selectionChange = output<ListboxValue<T>>();
  /** Fires after select-all ran through the checkbox, Ctrl+A or `toggleAll()`: `true` if it selected options, `false` if it deselected them. */
  public readonly selectAllChange = output<boolean>();

  protected readonly id = `cube-listbox-${nextId++}`;
  protected readonly resolvedId = computed(() => this.inputId() || `${this.id}-list`);
  protected readonly selectedValues = computed<T[]>(() => selectionValues(this.value()));
  private readonly _optionElements = viewChildren<ElementRef<HTMLElement>>("optionEl");
  protected readonly view = new OptionListView<T>({
    id: this.id,
    options: this.options,
    selection: this.selectedValues,
    compareWith: this.compareWith,
    elements: this._optionElements,
  });
  protected readonly labelledBy = computed<string | null>(() => this.ariaLabelledBy() || (this.label() ? `${this.id}-label` : null));
  protected readonly selectAll = computed(() => selectAllState(this.view.visibleOptions(), (option) => this.view.isSelected(option)));

  private _typeahead = "";
  private _typeaheadTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    super(null);
    this.destroyRef.onDestroy(() => this._clearTypeaheadTimer());
  }

  /** Selects every enabled, visible option, or deselects them when all are selected. Multiple mode only. */
  public toggleAll(): void {
    if (!this.multiple() || this.isDisabled())
      return;

    const checked = this.selectAll() !== "true";

    this._commit(toggleAllValues(this.selectedValues(), this.view.visibleOptions(), checked, this.compareWith()));
    this.selectAllChange.emit(checked);
  }

  protected onOptionClick(item: OptionListItem<T>, event: MouseEvent): void {
    if (this.isDisabled() || item.option.disabled)
      return;

    this.view.navigator.active.set(item.index);

    if (!this.multiple()) {
      this._toggle(item.option);
    } else if (event.shiftKey) {
      this._selectRange(item.index);
    } else if (this.metaKeySelection() && !(event.ctrlKey || event.metaKey)) {
      // Plain click with metaKeySelection: the clicked option becomes the only selection.
      this._commit([item.option.value]);
    } else {
      this._toggle(item.option);
    }
  }

  protected onListFocus(): void {
    if (this.view.navigator.active() < 0 && !this.isDisabled())
      this.view.highlightSelected();
  }

  protected onBlur(event: FocusEvent): void {
    this.markTouchedOnLeave(event);
  }

  /** Keyboard handling shared by the list and the filter input (`typeahead` is only enabled on the list). */
  protected onKeydown(event: KeyboardEvent, typeahead: boolean): void {
    if (this.isDisabled())
      return;

    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        this.view.onArrowKey(event);
        const option = this.view.activeOption();

        if (option && event.shiftKey && this.multiple())
          this._select(option);

        break;
      }
      case "Home":
      case "End":
        this.view.onEdgeKey(event);
        break;
      case "Enter":
      case " ":
        // Space types into the filter box.
        if (event.key === " " && !typeahead)
          return;

        event.preventDefault();
        this._activateCurrent(event.shiftKey);
        break;
      case "a":
      case "A":
        if (!(event.ctrlKey || event.metaKey) || !this.multiple())
          return;

        event.preventDefault();
        this.toggleAll();
        break;
      default:
        if (typeahead && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          this._typeaheadSearch(event.key);
        }
    }
  }

  private _activateCurrent(extend: boolean): void {
    const option = this.view.activeOption();

    if (!option)
      return;

    if (extend && this.multiple()) {
      this._selectRange(this.view.navigator.active());
    } else {
      this._toggle(option);
    }
  }

  private _toggle(option: SelectOption<T>): void {
    if (option.disabled)
      return;

    if (!this.multiple()) {
      if (!this.view.isSelected(option))
        this._commit(option.value);

      return;
    }

    const compare = this.compareWith();
    const selected = this.selectedValues();

    this._commit(this.view.isSelected(option) ? selected.filter((value) => !compare(option.value, value)) : [...selected, option.value]);
  }

  private _select(option: SelectOption<T>): void {
    if (option.disabled || this.view.isSelected(option))
      return;

    this._commit([...this.selectedValues(), option.value]);
  }

  /** Adds every enabled option between the first selected option and `toIndex` (multiple mode). */
  private _selectRange(toIndex: number): void {
    const options = this.view.visibleOptions();
    const anchor = options.findIndex((option) => this.view.isSelected(option));
    const start = anchor >= 0 ? Math.min(anchor, toIndex) : toIndex;
    const end = anchor >= 0 ? Math.max(anchor, toIndex) : toIndex;
    const compare = this.compareWith();
    const next = [...this.selectedValues()];

    for (let i = start; i <= end; i++) {
      const option = options[i];

      if (!option.disabled && !next.some((value) => compare(option.value, value)))
        next.push(option.value);
    }

    this._commit(next);
  }

  private _commit(value: ListboxValue<T>): void {
    this.updateValue(value);
    this.selectionChange.emit(value);
  }

  private _typeaheadSearch(char: string): void {
    this._clearTypeaheadTimer();
    this._typeaheadTimer = setTimeout(() => (this._typeahead = ""), 500);
    // Repeating the same character cycles through the options starting with it.
    this._typeahead = this._typeahead.length === 1 && this._typeahead === char.toLowerCase() ? char.toLowerCase() : this._typeahead + char.toLowerCase();

    const options = this.view.visibleOptions();
    const start = this.view.navigator.active();
    // A longer text narrows the search down, so the current option stays when it still matches. One character moves on to the next match.
    const first = this._typeahead.length > 1 && start >= 0 ? 0 : 1;

    for (let step = first; step <= options.length; step++) {
      const index = (start + step) % options.length;
      const option = options[index];

      if (!option.disabled && option.label.toLowerCase().startsWith(this._typeahead)) {
        this.view.navigator.setActive(index);

        return;
      }
    }
  }

  private _clearTypeaheadTimer(): void {
    if (this._typeaheadTimer)
      clearTimeout(this._typeaheadTimer);

    this._typeaheadTimer = null;
  }
}
