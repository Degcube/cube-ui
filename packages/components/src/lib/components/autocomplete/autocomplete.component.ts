import { NgTemplateOutlet } from "@angular/common";
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewEncapsulation,
  computed,
  contentChild,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from "@angular/core";
import { PopupControlBase } from "../../base/popup-control.base";
import { OverlayPanelDirective } from "../../directives/overlay-panel/overlay-panel.directive";
import { selectedOptionSet, selectionValues } from "../../helpers/option-list";
import { OptionNavigator } from "../../helpers/option-navigator";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { SelectOption } from "../../interfaces/select-option";
import { FormatTextPipe } from "../../pipes/format-text/format-text.pipe";
import { TextsService } from "../../services/texts.service";
import { IconComponent } from "../icon/icon.component";
import { AutoCompleteOptionTemplateDirective } from "./autocomplete-option-template.directive";
import { AutoCompleteValue } from "./autocomplete.types";

let nextId = 0;

@Component({
  selector: "cube-autocomplete",
  imports: [FormatTextPipe, NgTemplateOutlet, IconComponent, OverlayPanelDirective],
  templateUrl: "./autocomplete.component.html",
  styleUrl: "./autocomplete.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-autocomplete",
    "[class.cube-autocomplete--open]": "overlay.open()",
    "[class.cube-autocomplete--disabled]": "isDisabled()",
    "[class.cube-autocomplete--readonly]": "readonly()",
    "[class.cube-autocomplete--invalid]": "isInvalid",
    "[class.cube-autocomplete--block]": "block()",
    "[class.cube-autocomplete--loading]": "loading()",
    "[class.cube-autocomplete--has-value]": "hasValue()",
    "[class.cube-autocomplete--dropdown]": "dropdown()",
    "[class.cube-autocomplete--clearable]": "clearable()",
    "[class.cube-autocomplete--sm]": "size() === 'sm'",
    "[class.cube-autocomplete--lg]": "size() === 'lg'",
    "[class.cube-autocomplete--variant-filled]": "variant() === 'filled'",
  },
})
export class AutoCompleteComponent<T = unknown> extends PopupControlBase<AutoCompleteValue<T>> {
  protected readonly texts = inject(TextsService).texts;

  /** Options of the panel for the current query, set by the parent in answer to `queryChange`. Shown as given, with `multiple` minus the selected ones. */
  public readonly suggestions = input<SelectOption<T>[]>([]);
  /** Typed characters needed to start a search: `0` also searches on an emptied input, shorter text closes the panel. Only typing checks it. */
  public readonly minLength = input<number>(1);
  /**
   * Time in ms between the last keystroke and `queryChange`. Only typing waits: `dropdown`, `completeOnFocus` and the arrow keys search at once.
   * Leaving the input cancels a search that still waits, and the panel stays closed for an answer that arrives afterwards.
   */
  public readonly delay = input<number>(300);
  /** Shows a chevron button after the input: it emits `queryChange` with an empty string, or closes the panel while it is open. */
  public readonly dropdown = input<boolean>(false);
  /**
   * On blur, selects the enabled suggestion whose label equals the typed text, ignoring case and outer spaces. Text equal to the label of the value stays.
   * Without a match it empties the input and, in single mode, sets the value to `null`.
   * When off, typed text stays in the field but never reaches the form. For real free text, offer the query itself as a suggestion.
   */
  public readonly forceSelection = input<boolean>(false);
  /**
   * Emits `queryChange` with the current text when the input gets focus with the panel closed, ignoring `minLength` and `delay`.
   * Not if the `dropdown` button gave it focus: that button searches with an empty string.
   */
  public readonly completeOnFocus = input<boolean>(false);
  /** Highlights the first enabled suggestion when the panel opens or new suggestions arrive, so Enter selects it right away. */
  public readonly autoHighlight = input<boolean>(true);
  /**
   * Lets several values be selected, shown as removable chips, and hides selected ones from the panel.
   * Every change writes a `T[]`. Until then the value stays `null` unless the form sets an array.
   */
  public readonly multiple = input<boolean>(false);
  /** Hint text in the empty input. Hidden once `multiple` shows chips. */
  public readonly placeholder = input<string>("");
  /** Text above the input, linked to it through `for`. Leave it empty for no label. */
  public readonly label = input<string>("");
  /** Stretches the control to the full width of its container. */
  public readonly block = input<boolean>(false);
  /** Scale of the control: `sm` and `lg` change the text size and the field padding relative to `md`. */
  public readonly size = input<CubeSize>("md");
  /** Look of the field: `outlined` has a border, `filled` a tinted background with a border only while focused, open or invalid. */
  public readonly variant = input<CubeVariant>("outlined");
  /** Panel text when there is no suggestion to show. Hidden while `loading`. `null` takes the text of the current language from `TextsService`. */
  public readonly emptyMessage = input<string | null>(null);
  /** Shows a spinner and hides `emptyMessage`. Set it during a search: the panel then waits for a new array instead of opening with the old suggestions. */
  public readonly loading = input<boolean>(false);
  /** Shows a clear button while a value is selected or text is typed, unless the control is disabled or `readonly`. It emits `clear`. */
  public readonly clearable = input<boolean>(false);
  /** Locks the input: no typing, searching, panel, chip removal or clearing. The value stays visible. */
  public readonly readonly = input<boolean>(false);
  /** Longest text the input takes, in characters, set as native `maxlength`. `null` means no limit. */
  public readonly maxlength = input<number | null>(null);
  /** Id of the text input, for an external `<label for>`. Generated when empty. */
  public readonly inputId = input<string>("");
  /** Accessible name for the input, for use without a visible `label`. An empty string leaves `aria-label` off. */
  public readonly ariaLabel = input<string>("");
  /** Space-separated ids of the elements that name the input. An empty string leaves `aria-labelledby` off. */
  public readonly ariaLabelledBy = input<string>("");
  /** Decides if two values are the same: receives an option value and a model value, returns `true` on a match. Uses `===` unless set. */
  public readonly compareWith = input<(a: T, b: T) => boolean>((a: T, b: T) => a === b);
  /**
   * Turns a value into its text when it has no suggestion and no label remembered from a selection, such as an initial form value.
   * Receives the value and returns the text. Without it the text is `String(value)`.
   */
  public readonly displayWith = input<(value: T) => string>((value: T) => String(value));

  /**
   * Fires with the search text so the parent can set `suggestions`: after typing, on focus with `completeOnFocus`, from the arrow keys with no suggestion
   * to show, and with an empty string from `dropdown`.
   */
  public readonly queryChange = output<string>();
  /**
   * Fires with the whole new value after a selection, chip removal, clearing or a `forceSelection` blur: `T` or `null`, with `multiple` a `T[]`.
   * Not for free text, and not when the form writes a value.
   */
  public readonly selectionChange = output<AutoCompleteValue<T>>();
  /** Fires after the clear button or `clearValue()` emptied the control, also if only typed text was removed. Has no payload. */
  public readonly clear = output<void>();

  protected readonly id = `cube-autocomplete-${nextId++}`;
  protected readonly resolvedId = computed(() => this.inputId() || `${this.id}-input`);
  protected readonly optionTemplate = contentChild(AutoCompleteOptionTemplateDirective<T>);
  protected readonly selectedValues = computed<T[]>(() => selectionValues(this.value()));
  /**
   * Text currently in the input. Follows the selected value's label (re-resolved when suggestions arrive later, e.g. for an
   * initial form value) until the user starts typing; typed text is kept until the next selection, clear or form write.
   */
  protected readonly inputText = linkedSignal<T | undefined, string>({
    source: () => this.selectedValues()[0],
    computation: (value, previous) => {
      if (this._editing && previous)
        return previous.value;

      return this.multiple() ? "" : this._labelOf(value);
    },
  });
  /** Selected values with their labels. A hover refreshes the chips too, and the label lookup walks all suggestions. */
  protected readonly chips = computed<{ value: T; label: string }[]>(() => this.selectedValues().map((value) => ({ value, label: this._labelOf(value) })));
  protected readonly hasValue = computed<boolean>(() => this.selectedValues().length > 0 || this.inputText().length > 0);
  protected readonly visibleOptions = computed<SelectOption<T>[]>(() => {
    const suggestions = this.suggestions();

    return this.multiple() ? suggestions.filter((option) => !this.isSelected(option)) : suggestions;
  });
  private readonly _optionElements = viewChildren<ElementRef<HTMLElement>>("optionEl");
  protected readonly navigator = new OptionNavigator({ id: this.id, options: this.visibleOptions, elements: this._optionElements, visible: this.overlay.open });

  private readonly _input = viewChild.required<ElementRef<HTMLInputElement>>("input");
  private readonly _field = viewChild.required<ElementRef<HTMLElement>>("field");
  /** Labels of values chosen through the panel, so they can be shown again without the suggestion being present. */
  private readonly _labels = signal<ReadonlyMap<T, string>>(new Map());
  /** Bumped on every `queryChange` emit so the effect below re-runs even when the parent answers with the same array. */
  private readonly _searchId = signal<number>(0);
  private readonly _selectedSet = computed<ReadonlySet<SelectOption<T>>>(() => {
    // A parent answering with the same array changed its entries without notifying `suggestions`.
    this._searchId();

    return selectedOptionSet(this.suggestions(), this.selectedValues(), this.compareWith());
  });
  private _lastSuggestions: SelectOption<T>[] | null = null;
  private _searchTimer: ReturnType<typeof setTimeout> | null = null;
  /** True between a `queryChange` emit and the answer that opens the panel. */
  private _searchPending = false;
  /** True while the input holds text typed by the user that has not been resolved to a selection yet. */
  private _editing = false;

  constructor() {
    super(null);
    this.destroyRef.onDestroy(() => this._cancelPendingSearch());
    // Opens the panel with the parent's answer to a search. The effect is keyed on both the `suggestions` input and the
    // search counter, so it runs (a) when a new array arrives and (b) right after each emit, which covers parents that
    // answer synchronously with the very same array reference (the input signal would not notify for that). In case (b)
    // with unchanged suggestions we only open when there is something to show and the parent is not `loading`; otherwise
    // the pending flag stays set and the panel opens once the new array arrives. The flag is cleared whenever the panel
    // closes or the search is cancelled, so a late answer to an abandoned search never reopens it.
    effect(() => {
      const suggestions = this.suggestions();

      this._searchId();
      untracked(() => {
        const changed = suggestions !== this._lastSuggestions;

        this._lastSuggestions = suggestions;

        if (!this._searchPending) {
          // A late answer while the panel is already open (e.g. opened with stale suggestions): re-highlight.
          if (changed && this.overlay.open())
            this._highlightFirst();

          return;
        }

        if (changed || (!this.loading() && suggestions.length > 0)) {
          this._searchPending = false;
          this.show();
        }
      });
    });
  }

  public override writeValue(value: AutoCompleteValue<T> | undefined): void {
    this._editing = false;
    super.writeValue(value);
    // A write that leaves the value as it is notifies nobody, so typed text would outlive a `reset()` of an empty control.
    this.inputText.set(this.multiple() ? "" : this._labelOf(this.selectedValues()[0]));
  }

  public show(): void {
    if (this.isDisabled())
      return;

    this._highlightFirst();
    this.openPanel(this._field().nativeElement);
  }

  /** Skips the debounce; the dropdown button uses an empty query. */
  public triggerSearch(query: string): void {
    if (this.isDisabled() || this.readonly())
      return;

    this._cancelPendingSearch();
    this._emitSearch(query);
  }

  public clearValue(): void {
    if (this.isDisabled() || this.readonly())
      return;

    this._cancelPendingSearch();
    this._editing = false;
    this.inputText.set("");

    if (this.selectedValues().length > 0)
      this._commit(this.multiple() ? [] : null);

    this.clear.emit();
    this.close();
    this._input().nativeElement.focus();
  }

  protected isSelected(option: SelectOption<T>): boolean {
    return this._selectedSet().has(option);
  }

  /** Selects a suggestion; `refocus` returns focus to the input (not wanted when selecting from the blur handler). */
  protected select(option: SelectOption<T>, refocus: boolean = true): void {
    if (option.disabled || this.isDisabled())
      return;

    this._rememberLabel(option);
    this._editing = false;

    if (this.multiple()) {
      this.inputText.set("");

      if (!this.isSelected(option))
        this._commit([...this.selectedValues(), option.value]);
    } else {
      this.inputText.set(option.label);

      if (!this.isSelected(option))
        this._commit(option.value);
    }

    this.close();

    if (refocus)
      this._input().nativeElement.focus();
  }

  protected removeValue(value: T): void {
    this._commit(this.selectedValues().filter((candidate) => candidate !== value));
    this._input().nativeElement.focus();
  }

  protected onDropdownClick(): void {
    if (this.overlay.open()) {
      this.close();

      return;
    }

    this.triggerSearch("");
    this._input().nativeElement.focus();
  }

  protected onFocus(): void {
    if (this.completeOnFocus() && !this.overlay.open() && !this._searchPending)
      this.triggerSearch(this.inputText());
  }

  protected onInput(event: Event): void {
    const query = (event.target as HTMLInputElement).value;

    this._editing = true;
    this.inputText.set(query);
    this._cancelPendingSearch();

    if (query.length < this.minLength()) {
      this.close();

      return;
    }

    this._searchTimer = setTimeout(() => {
      this._searchTimer = null;
      this._emitSearch(query);
    }, this.delay());
  }

  protected onBlur(event: FocusEvent): void {
    this.markTouchedOnLeave(event);
    this._cancelPendingSearch();

    if (!this.forceSelection())
      return;

    // Keep the text only when it is the label of the current value or of a listed suggestion (which is then selected).
    const text = this.inputText();
    const current = this.multiple() ? undefined : this.selectedValues()[0];

    if (current !== undefined && text === this._labelOf(current)) {
      this._editing = false;

      return;
    }

    const match = this.suggestions().find((option) => !option.disabled && option.label.toLowerCase() === text.trim().toLowerCase());

    if (match) {
      this.select(match, false);
    } else {
      this._editing = false;
      this.inputText.set("");

      if (current !== undefined)
        this._commit(null);
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (this.isDisabled() || this.readonly())
      return;

    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
        event.preventDefault();

        if (this.overlay.open()) {
          this.navigator.move(event.key === "ArrowDown" ? 1 : -1);
        } else if (this.visibleOptions().length > 0) {
          this.show();
        } else {
          this.triggerSearch(this.inputText());
        }

        break;
      case "Home":
      case "End":
        if (!this.overlay.open() || this.navigator.active() < 0)
          return;

        event.preventDefault();
        this.navigator.setActive(event.key === "Home" ? this.navigator.firstEnabled() : this.navigator.lastEnabled());
        break;
      case "Enter": {
        if (!this.overlay.open())
          return;

        event.preventDefault();
        const option = this.visibleOptions()[this.navigator.active()];

        if (option)
          this.select(option);

        break;
      }
      case "Backspace": {
        if (!this.multiple() || this.inputText().length > 0)
          return;

        const last = this.selectedValues().at(-1);

        if (last !== undefined)
          this.removeValue(last);

        break;
      }
      case "Escape":
      case "Tab":
        // Focus already stays in the input, so Escape has nothing to move it back to.
        this.closeOnKey(event);
        break;
    }
  }

  protected override onPanelRendered(): void {
    this.navigator.scrollToActive();
  }

  protected override onPanelClosed(): void {
    this.navigator.active.set(-1);
    this._searchPending = false;
  }

  /** Label shown for a value (chips, initial text): a label remembered from a selection, a suggestion's label or `displayWith`. */
  private _labelOf(value: T | undefined): string {
    if (value === undefined)
      return "";

    const compare = this.compareWith();

    for (const [known, label] of this._labels()) {
      if (compare(known, value))
        return label;
    }

    return this.suggestions().find((option) => compare(option.value, value))?.label ?? this.displayWith()(value);
  }

  private _emitSearch(query: string): void {
    this._searchPending = true;
    this.queryChange.emit(query);
    this._searchId.update((id) => id + 1);
  }

  private _highlightFirst(): void {
    this.navigator.active.set(this.autoHighlight() ? this.navigator.firstEnabled() : -1);
  }

  /** Drops older entries equal to the value first: `_labelOf` returns the first match, which would hide the new label. */
  private _rememberLabel(option: SelectOption<T>): void {
    const compare = this.compareWith();
    const labels = new Map(this._labels());

    for (const known of labels.keys()) {
      if (compare(known, option.value))
        labels.delete(known);
    }

    labels.set(option.value, option.label);
    this._labels.set(labels);
  }

  private _commit(value: AutoCompleteValue<T>): void {
    this.updateValue(value);
    this.selectionChange.emit(value);
  }

  private _cancelPendingSearch(): void {
    if (this._searchTimer)
      clearTimeout(this._searchTimer);

    this._searchTimer = null;
    this._searchPending = false;
  }
}
