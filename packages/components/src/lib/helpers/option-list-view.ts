import { ElementRef, computed, signal } from "@angular/core";
import { SelectOption } from "../interfaces/select-option";
import { OptionListEntry, OptionListGroupView, flattenOptionViews, flattenOptions, groupOptionViews, selectedOptionSet } from "./option-list";
import { OptionNavigator } from "./option-navigator";

export interface OptionListViewOptions<T> {
  /** Prefix of the option and group ids. */
  id: string;
  options: () => readonly OptionListEntry<T>[];
  /** The selected values. */
  selection: () => readonly T[];
  compareWith: () => (a: T, b: T) => boolean;
  /** The rendered option elements, in list order. */
  elements: () => readonly ElementRef<HTMLElement>[];
  /** Whether the list is on screen. Default: always. */
  visible?: () => boolean;
}

export interface OptionListPopupKeys<T> {
  /** True when the popup has a search box: Space then types into it while the list is open. */
  filter: boolean;
  /** Opens the closed list. */
  show: () => void;
  /** Receives the highlighted option on Enter and Space. */
  activate: (option: SelectOption<T>) => void;
}

export class OptionListView<T> {
  public readonly filterText = signal<string>("");
  public readonly allOptions = computed<SelectOption<T>[]>(() => flattenOptions(this._config.options()));
  public readonly hasOptions = computed<boolean>(() => this.allOptions().length > 0);
  /** Groups after filtering; a single group with a null label when the options are flat. */
  public readonly visibleGroups = computed<OptionListGroupView<T>[]>(() => groupOptionViews(this._config.options(), this.filterText()));
  public readonly visibleOptions = computed<SelectOption<T>[]>(() => flattenOptionViews(this.visibleGroups()));
  public readonly navigator: OptionNavigator<SelectOption<T>>;

  private readonly _config: OptionListViewOptions<T>;
  private readonly _selectedSet = computed<ReadonlySet<SelectOption<T>>>(() =>
    selectedOptionSet(this.allOptions(), this._config.selection(), this._config.compareWith()),
  );

  constructor(config: OptionListViewOptions<T>) {
    this._config = config;
    this.navigator = new OptionNavigator({
      id: config.id,
      options: this.visibleOptions,
      elements: config.elements,
      visible: config.visible,
      same: (a, b): boolean => config.compareWith()(a.value, b.value),
    });
  }

  public groupId(index: number): string {
    return `${this._config.id}-group-${index}`;
  }

  public isSelected(option: SelectOption<T>): boolean {
    return this._selectedSet().has(option);
  }

  public activeOption(): SelectOption<T> | undefined {
    return this.visibleOptions()[this.navigator.active()];
  }

  /** Highlights the first selected option a user can reach, or else the first enabled one. */
  public highlightSelected(): void {
    const selected = this.visibleOptions().findIndex((option) => !option.disabled && this.isSelected(option));

    this.navigator.active.set(selected >= 0 ? selected : this.navigator.firstEnabled());
  }

  public onFilterInput(event: Event): void {
    this.filterText.set((event.target as HTMLInputElement).value);
    this.navigator.active.set(this.navigator.firstEnabled());
  }

  /** ArrowDown and ArrowUp on a shown list. */
  public onArrowKey(event: KeyboardEvent): void {
    event.preventDefault();
    this.navigator.move(event.key === "ArrowDown" ? 1 : -1);
  }

  /** Home and End on a shown list. */
  public onEdgeKey(event: KeyboardEvent): void {
    event.preventDefault();
    this.navigator.setActive(event.key === "Home" ? this.navigator.firstEnabled() : this.navigator.lastEnabled());
  }

  /** Navigation of a popup list: the arrow keys, Enter and Space open it, and once it is open they move or activate. Other keys stay with the component. */
  public onPopupKeydown(event: KeyboardEvent, keys: OptionListPopupKeys<T>): void {
    const open = this._config.visible?.() ?? true;

    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
        if (open) {
          this.onArrowKey(event);
        } else {
          event.preventDefault();
          keys.show();
        }

        break;
      case "Home":
      case "End":
        if (open)
          this.onEdgeKey(event);

        break;
      case "Enter":
      case " ": {
        if (event.key === " " && keys.filter && open)
          return;

        event.preventDefault();

        if (!open) {
          keys.show();

          return;
        }

        const option = this.activeOption();

        if (option)
          keys.activate(option);

        break;
      }
    }
  }
}
