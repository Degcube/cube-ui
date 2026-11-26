import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, computed, inject, input, output, viewChild, viewChildren } from "@angular/core";
import { PopupControlBase } from "../../base/popup-control.base";
import { OverlayPanelDirective } from "../../directives/overlay-panel/overlay-panel.directive";
import { selectAllState, toggleAllValues } from "../../helpers/option-list";
import { OptionListView } from "../../helpers/option-list-view";
import { formatText } from "../../helpers/texts";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { SelectOption, SelectOptionGroup } from "../../interfaces/select-option";
import { FormatTextPipe } from "../../pipes/format-text/format-text.pipe";
import { TextsService } from "../../services/texts.service";
import { CheckIndicatorComponent } from "../check-indicator/check-indicator.component";
import { IconComponent } from "../icon/icon.component";
import { MultiSelectDisplay } from "./multi-select.types";

let nextId = 0;

@Component({
  selector: "cube-multi-select",
  imports: [FormatTextPipe, IconComponent, CheckIndicatorComponent, OverlayPanelDirective],
  templateUrl: "./multi-select.component.html",
  styleUrl: "./multi-select.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-multi-select",
    "[class.cube-multi-select--open]": "overlay.open()",
    "[class.cube-multi-select--disabled]": "isDisabled()",
    "[class.cube-multi-select--invalid]": "isInvalid",
    "[class.cube-multi-select--block]": "block()",
    "[class.cube-multi-select--has-value]": "selectedOptions().length > 0",
    "[class.cube-multi-select--clearable]": "clearable()",
    "[class.cube-multi-select--limit-reached]": "limitReached()",
    "[class.cube-multi-select--sm]": "size() === 'sm'",
    "[class.cube-multi-select--lg]": "size() === 'lg'",
    "[class.cube-multi-select--variant-filled]": "variant() === 'filled'",
  },
})
export class MultiSelectComponent<T = unknown> extends PopupControlBase<T[]> {
  protected readonly texts = inject(TextsService).texts;

  /** Options of the panel, flat or as groups. An entry with `items` is a group: its `label` becomes a heading and only its items can be picked. */
  public readonly options = input.required<SelectOption<T>[] | SelectOptionGroup<T>[]>();
  /** Text in the trigger while no selected value matches an option. `null` takes the text of the current language from `TextsService`. */
  public readonly placeholder = input<string | null>(null);
  /** Text above the trigger, linked to it through `for`. Leave it empty for no label. */
  public readonly label = input<string>("");
  /** Selected values in the trigger: `comma` lists their labels separated by commas, `chip` shows removable chips. */
  public readonly display = input<MultiSelectDisplay>("comma");
  /** Most labels the trigger shows. Beyond that it shows `selectedItemsLabel`. `null` shows all, `0` shows the count for any selection. */
  public readonly maxSelectedLabels = input<number | null>(null);
  /**
   * Trigger text once `maxSelectedLabels` is exceeded. `{count}` is replaced by the number of selected values. `null` takes the text of the
   * current language from `TextsService`.
   */
  public readonly selectedItemsLabel = input<string | null>(null);
  /**
   * Most values the user can select: select-all adds options only up to it, and at the limit unselected options turn disabled and select-all deselects.
   * `null` means no limit. A larger form value stays as it is.
   */
  public readonly selectionLimit = input<number | null>(null);
  /** Panel text while `options` holds no option. `null` takes the text of the current language from `TextsService`. */
  public readonly emptyMessage = input<string | null>(null);
  /** Panel text when the search box matches nothing. Only used with `filter`. `null` takes the text of the current language from `TextsService`. */
  public readonly emptyFilterMessage = input<string | null>(null);
  /** Stretches the control to the full width of its container. */
  public readonly block = input<boolean>(false);
  /** Scale of the control: `sm` and `lg` change the text size and the trigger padding relative to `md`. */
  public readonly size = input<CubeSize>("md");
  /** Look of the trigger: `outlined` has a border, `filled` a tinted background with a border only while focused, open or invalid. */
  public readonly variant = input<CubeVariant>("outlined");
  /** Shows a clear button while a selected value has an option and the control is enabled. It sets the value to an empty array. */
  public readonly clearable = input<boolean>(false);
  /** Adds a search box above the options that narrows them by label, ignoring case. The query resets each time the panel opens. */
  public readonly filter = input<boolean>(false);
  /** Hint text in the search box. Only used with `filter`. `null` takes the text of the current language from `TextsService`. */
  public readonly filterPlaceholder = input<string | null>(null);
  /** Shows a select-all checkbox in the panel header. It acts on the enabled options the filter leaves. Ctrl+A in the open panel works without it. */
  public readonly showToggleAll = input<boolean>(true);
  /** Text and `aria-label` of the select-all checkbox. Only used with `showToggleAll`. `null` takes the text of the current language from `TextsService`. */
  public readonly selectAllLabel = input<string | null>(null);
  /** Decides if an option holds a selected value: receives the option value and the model value, returns `true` on a match. Uses `===` unless set. */
  public readonly compareWith = input<(a: T, b: T) => boolean>((a: T, b: T) => a === b);
  /** Id of the trigger button, for an external `<label for>`. Generated when empty. */
  public readonly inputId = input<string>("");
  /** Accessible name for the trigger, for use without a visible `label`. An empty string leaves `aria-label` off. */
  public readonly ariaLabel = input<string>("");
  /** Space-separated ids of the elements that name the trigger. An empty string leaves `aria-labelledby` off. */
  public readonly ariaLabelledBy = input<string>("");

  /** Fires with the whole new array after an option toggle, chip removal, Backspace, clearing or select-all. Not when the form writes a value. */
  public readonly selectionChange = output<T[]>();
  /** Fires after select-all ran through the checkbox, Ctrl+A or `toggleAll()`: `true` if it selected options, `false` if it deselected them. */
  public readonly selectAllChange = output<boolean>();

  protected readonly id = `cube-multi-select-${nextId++}`;
  protected readonly resolvedId = computed(() => this.inputId() || `${this.id}-trigger`);
  private readonly _optionElements = viewChildren<ElementRef<HTMLElement>>("optionEl");
  /** Limit-disabled options are not `disabled`, so they stay reachable by keyboard and can be read out. */
  protected readonly view = new OptionListView<T>({
    id: this.id,
    options: this.options,
    selection: this.value,
    compareWith: this.compareWith,
    elements: this._optionElements,
    visible: this.overlay.open,
  });
  /** Options matching the selected values, in selection order. Values without an option are kept in the model but not shown. */
  protected readonly selectedOptions = computed<SelectOption<T>[]>(() => {
    const compare = this.compareWith();
    const all = this.view.allOptions();

    return this.value().flatMap((value) => {
      const option = all.find((candidate) => compare(candidate.value, value));

      return option ? [option] : [];
    });
  });
  protected readonly limitReached = computed<boolean>(() => {
    const limit = this.selectionLimit();

    return limit !== null && this.value().length >= limit;
  });
  protected readonly showCountLabel = computed<boolean>(() => {
    const max = this.maxSelectedLabels();

    return max !== null && this.selectedOptions().length > max;
  });
  /** Text shown in the trigger (comma display or count label); empty when chips are rendered. */
  protected readonly displayText = computed<string>(() => {
    const selected = this.selectedOptions();

    if (selected.length === 0)
      return "";

    if (this.showCountLabel())
      return formatText(this.selectedItemsLabel() ?? this.texts().common.selectedItems, { count: selected.length });

    return this.display() === "chip" ? "" : selected.map((option) => option.label).join(", ");
  });
  /** Limit-disabled options do not count: at the limit the box is checked, so the next toggle deselects. */
  protected readonly selectAll = computed(() =>
    selectAllState(
      this.view.visibleOptions().filter((option) => !this.isOptionDisabled(option)),
      (option) => this.view.isSelected(option),
    ),
  );

  private readonly _trigger = viewChild.required<ElementRef<HTMLButtonElement>>("trigger");
  private readonly _filterInput = viewChild<ElementRef<HTMLInputElement>>("filterInput");

  constructor() {
    super([]);
  }

  public show(): void {
    if (this.overlay.open() || this.isDisabled())
      return;

    this.view.filterText.set("");
    this.view.highlightSelected();
    this.openPanel(this._trigger().nativeElement);
  }

  public clear(): void {
    if (this.isDisabled() || this.value().length === 0)
      return;

    this._commit([]);
    this.close();
    this._trigger().nativeElement.focus();
  }

  /** Selects every enabled option listed in the panel (respecting `selectionLimit`), or deselects them when all are selected or the limit is reached. */
  public toggleAll(): void {
    if (this.isDisabled())
      return;

    const checked = this.selectAll() !== "true";

    this._commit(toggleAllValues(this.value(), this.view.visibleOptions(), checked, this.compareWith(), this.selectionLimit()));
    this.selectAllChange.emit(checked);
  }

  protected isOptionDisabled(option: SelectOption<T>): boolean {
    return !!option.disabled || (this.limitReached() && !this.view.isSelected(option));
  }

  protected toggleOption(option: SelectOption<T>): void {
    if (this.isOptionDisabled(option) || this.isDisabled())
      return;

    const compare = this.compareWith();

    this._commit(this.view.isSelected(option) ? this.value().filter((value) => !compare(option.value, value)) : [...this.value(), option.value]);
  }

  /** Removes a value through its chip. Stops the event so the trigger does not toggle the panel. */
  protected removeChip(event: Event, option: SelectOption<T>): void {
    event.stopPropagation();
    event.preventDefault();

    const compare = this.compareWith();

    this._commit(this.value().filter((value) => !compare(option.value, value)));
  }

  protected onBlur(event: FocusEvent): void {
    this.markTouchedOnLeave(event);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (this.isDisabled())
      return;

    switch (event.key) {
      case "a":
      case "A":
        if (!(event.ctrlKey || event.metaKey) || !this.overlay.open())
          return;

        event.preventDefault();
        this.toggleAll();
        break;
      case "Backspace": {
        // Like the chips: only a value that is shown and not disabled, so the key never removes something the user cannot see.
        const last = this.selectedOptions()
          .filter((option) => !option.disabled)
          .at(-1);

        if (this.overlay.open() || last === undefined)
          return;

        event.preventDefault();
        this._commit(this.value().filter((value) => !this.compareWith()(last.value, value)));
        break;
      }
      case "Escape":
      case "Tab":
        this.closeOnKey(event, this._trigger().nativeElement);
        break;
      default:
        this.view.onPopupKeydown(event, { filter: this.filter(), show: () => this.show(), activate: (option) => this.toggleOption(option) });
    }
  }

  protected override onPanelRendered(): void {
    this._filterInput()?.nativeElement.focus();
    this.view.navigator.scrollToActive();
  }

  protected override onPanelClosed(): void {
    this.view.navigator.active.set(-1);
  }

  private _commit(value: T[]): void {
    this.updateValue(value);
    this.selectionChange.emit(value);
  }
}
