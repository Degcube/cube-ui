import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, computed, inject, input, output, viewChild, viewChildren } from "@angular/core";
import { PopupControlBase } from "../../base/popup-control.base";
import { OverlayPanelDirective } from "../../directives/overlay-panel/overlay-panel.directive";
import { OptionListView } from "../../helpers/option-list-view";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { SelectOption, SelectOptionGroup } from "../../interfaces/select-option";
import { TextsService } from "../../services/texts.service";
import { IconComponent } from "../icon/icon.component";

let nextId = 0;

@Component({
  selector: "cube-select",
  imports: [IconComponent, OverlayPanelDirective],
  templateUrl: "./select.component.html",
  styleUrl: "./select.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-select",
    "[class.cube-select--open]": "overlay.open()",
    "[class.cube-select--disabled]": "isDisabled()",
    "[class.cube-select--invalid]": "isInvalid",
    "[class.cube-select--block]": "block()",
    "[class.cube-select--has-value]": "selectedOption() !== null",
    "[class.cube-select--clearable]": "clearable()",
    "[class.cube-select--sm]": "size() === 'sm'",
    "[class.cube-select--lg]": "size() === 'lg'",
    "[class.cube-select--variant-filled]": "variant() === 'filled'",
  },
})
export class SelectComponent<T = unknown> extends PopupControlBase<T | null> {
  protected readonly texts = inject(TextsService).texts;

  /** Options of the panel, flat or as groups. An entry with `items` is a group: its `label` becomes a heading and only its items can be picked. */
  public readonly options = input.required<SelectOption<T>[] | SelectOptionGroup<T>[]>();
  /** Text in the trigger while no option matches the value. `null` takes the text of the current language from `TextsService`. */
  public readonly placeholder = input<string | null>(null);
  /** Panel text while `options` holds no option. `null` takes the text of the current language from `TextsService`. */
  public readonly emptyMessage = input<string | null>(null);
  /** Panel text when the search box matches nothing. Only used with `filter`. `null` takes the text of the current language from `TextsService`. */
  public readonly emptyFilterMessage = input<string | null>(null);
  /** Text above the trigger, linked to it through `for`. Leave it empty for no label. */
  public readonly label = input<string>("");
  /** Stretches the control to the full width of its container. */
  public readonly block = input<boolean>(false);
  /** Scale of the control: `sm` and `lg` change the text size and the trigger padding relative to `md`. */
  public readonly size = input<CubeSize>("md");
  /** Look of the trigger: `outlined` has a border, `filled` a tinted background with a border only while focused, open or invalid. */
  public readonly variant = input<CubeVariant>("outlined");
  /** Shows a clear button while an option is selected and the control is enabled. It sets the value to `null` and emits `selectionChange`. */
  public readonly clearable = input<boolean>(false);
  /** Adds a search box above the options that narrows them by label, ignoring case. The query resets each time the panel opens. */
  public readonly filter = input<boolean>(false);
  /** Hint text in the search box. Only used with `filter`. `null` takes the text of the current language from `TextsService`. */
  public readonly filterPlaceholder = input<string | null>(null);
  /** Decides if an option holds a selected value: receives the option value and the model value, returns `true` on a match. Uses `===` unless set. */
  public readonly compareWith = input<(a: T, b: T) => boolean>((a: T, b: T) => a === b);
  /** Id of the trigger button, for an external `<label for>`. Generated when empty. */
  public readonly inputId = input<string>("");
  /** Accessible name for the trigger, for use without a visible `label`. An empty string leaves `aria-label` off. */
  public readonly ariaLabel = input<string>("");
  /** Space-separated ids of the elements that name the trigger. An empty string leaves `aria-labelledby` off. */
  public readonly ariaLabelledBy = input<string>("");

  /** Fires with the new value after the user picks a different option, or with `null` after clearing. Not when the form writes a value. */
  public readonly selectionChange = output<T | null>();

  protected readonly id = `cube-select-${nextId++}`;
  protected readonly resolvedId = computed(() => this.inputId() || `${this.id}-trigger`);
  private readonly _optionElements = viewChildren<ElementRef<HTMLElement>>("optionEl");
  protected readonly view = new OptionListView<T>({
    id: this.id,
    options: this.options,
    selection: (): T[] => {
      const value = this.value();

      return value === null ? [] : [value];
    },
    compareWith: this.compareWith,
    elements: this._optionElements,
    visible: this.overlay.open,
  });
  protected readonly selectedOption = computed<SelectOption<T> | null>(() => {
    const value = this.value();

    if (value === null)
      return null;

    const compare = this.compareWith();

    return this.view.allOptions().find((option) => compare(option.value, value)) ?? null;
  });

  private readonly _trigger = viewChild.required<ElementRef<HTMLButtonElement>>("trigger");
  private readonly _filterInput = viewChild<ElementRef<HTMLInputElement>>("filterInput");

  constructor() {
    super(null);
  }

  public show(): void {
    if (this.overlay.open() || this.isDisabled())
      return;

    this.view.filterText.set("");
    this.view.highlightSelected();
    this.openPanel(this._trigger().nativeElement);
  }

  public clear(): void {
    if (this.isDisabled() || this.value() === null)
      return;

    this.updateValue(null);
    this.selectionChange.emit(null);
    this.close();
    this._trigger().nativeElement.focus();
  }

  protected select(option: SelectOption<T>): void {
    if (option.disabled)
      return;

    if (!this.view.isSelected(option)) {
      this.updateValue(option.value);
      this.selectionChange.emit(option.value);
    }

    this.close();
    this._trigger().nativeElement.focus();
  }

  protected onBlur(event: FocusEvent): void {
    this.markTouchedOnLeave(event);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (this.isDisabled())
      return;

    // Only on the trigger itself: in the filter input these keys edit the query.
    if ((event.key === "Delete" || event.key === "Backspace") && event.target === this._trigger().nativeElement && this.clearable() && this.value() !== null) {
      event.preventDefault();
      this.clear();

      return;
    }

    this.closeOnKey(event, this._trigger().nativeElement);
    this.view.onPopupKeydown(event, { filter: this.filter(), show: () => this.show(), activate: (option) => this.select(option) });
  }

  protected override onPanelRendered(): void {
    this._filterInput()?.nativeElement.focus();
    this.view.navigator.scrollToActive();
  }

  protected override onPanelClosed(): void {
    this.view.navigator.active.set(-1);
  }
}
