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
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from "@angular/core";
import { PopupControlBase } from "../../base/popup-control.base";
import { OverlayPanelDirective } from "../../directives/overlay-panel/overlay-panel.directive";
import { nextEnabledIndex } from "../../helpers/option-list";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { FormatTextPipe } from "../../pipes/format-text/format-text.pipe";
import { TextsService } from "../../services/texts.service";
import { IconComponent } from "../icon/icon.component";
import { CascadeSelectOptionTemplateDirective } from "./cascade-select-option-template.directive";
import { CascadeLevel, CascadeOption, CascadePath } from "./cascade-select.types";

let nextId = 0;

@Component({
  selector: "cube-cascade-select",
  imports: [FormatTextPipe, NgTemplateOutlet, IconComponent, OverlayPanelDirective],
  templateUrl: "./cascade-select.component.html",
  styleUrl: "./cascade-select.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-cascade-select",
    "[class.cube-cascade-select--open]": "overlay.open()",
    "[class.cube-cascade-select--disabled]": "isDisabled()",
    "[class.cube-cascade-select--invalid]": "isInvalid",
    "[class.cube-cascade-select--block]": "block()",
    "[class.cube-cascade-select--has-value]": "selectedOption() !== null",
    "[class.cube-cascade-select--clearable]": "clearable()",
    "[class.cube-cascade-select--loading]": "loading()",
    "[class.cube-cascade-select--sm]": "size() === 'sm'",
    "[class.cube-cascade-select--lg]": "size() === 'lg'",
    "[class.cube-cascade-select--variant-filled]": "variant() === 'filled'",
  },
})
export class CascadeSelectComponent<T = unknown> extends PopupControlBase<T | null> {
  protected readonly texts = inject(TextsService).texts;

  /** Nested options of the panel. An entry with non-empty `items` opens a sub-level, any other entry is a leaf that needs a `value` to be selectable. */
  public readonly options = input.required<CascadeOption<T>[]>();
  /** Text in the trigger while no leaf matches the value. `null` takes the text of the current language from `TextsService`. */
  public readonly placeholder = input<string | null>(null);
  /** Panel text while `options` is empty. `null` takes the text of the current language from `TextsService`. */
  public readonly emptyMessage = input<string | null>(null);
  /** Text above the trigger, linked to it through `for`. Leave it empty for no label. */
  public readonly label = input<string>("");
  /** Stretches the control to the full width of its container. */
  public readonly block = input<boolean>(false);
  /** Scale of the control: `sm` and `lg` change the text size and the trigger padding relative to `md`. */
  public readonly size = input<CubeSize>("md");
  /** Look of the trigger: `outlined` has a border, `filled` a tinted background with a border only while focused, open or invalid. */
  public readonly variant = input<CubeVariant>("outlined");
  /** Swaps the chevron for a spinner and sets `aria-busy` on the trigger. The panel still opens. */
  public readonly loading = input<boolean>(false);
  /** Id of the trigger button, for an external `<label for>`. Generated when empty. */
  public readonly inputId = input<string>("");
  /** Accessible name for the trigger, for use without a visible `label`. An empty string leaves `aria-label` off. */
  public readonly ariaLabel = input<string>("");
  /** Space-separated ids of the elements that name the trigger. An empty string leaves `aria-labelledby` off. */
  public readonly ariaLabelledBy = input<string>("");
  /** Shows a clear button while a leaf is selected and the control is enabled. It sets the value to `null` and emits `selectionChange`. */
  public readonly clearable = input<boolean>(false);
  /** Text between the labels of the selected path in the trigger, used as is: ` / ` gives `Group / Leaf`. `null` shows the leaf label only. */
  public readonly pathSeparator = input<string | null>(null);
  /** Decides if a leaf holds the current value: receives the leaf value and the form value, returns `true` on a match. Uses `===` unless set. */
  public readonly compareWith = input<(a: T, b: T) => boolean>((a: T, b: T) => a === b);

  /** Fires with the new value after the user picks a different leaf, or with `null` after clearing. Not when the form writes a value. */
  public readonly selectionChange = output<T | null>();
  /**
   * Fires with the group whose sub-level just opened because the pointer or an arrow, Home or End key highlighted it.
   * Not when the panel opens on a group, and not when ArrowRight or Enter moves into a sub-level that is already open.
   */
  public readonly groupChange = output<CascadeOption<T>>();

  protected readonly id = `cube-cascade-select-${nextId++}`;
  protected readonly resolvedId = computed(() => this.inputId() || `${this.id}-trigger`);
  protected readonly optionTemplate = contentChild(CascadeSelectOptionTemplateDirective<T>);
  /** Highlighted option index per level, from the root down. The last entry is the level that receives keyboard input. */
  protected readonly activePath = signal<number[]>([]);
  protected readonly selectedPath = computed<CascadeOption<T>[]>(() => {
    const value = this.value();

    return value === null ? [] : (this._findPath(this.options(), value)?.options ?? []);
  });
  protected readonly selectedOption = computed<CascadeOption<T> | null>(() => this.selectedPath().at(-1) ?? null);
  protected readonly displayLabel = computed<string>(() => {
    const path = this.selectedPath();

    if (path.length === 0)
      return "";

    const separator = this.pathSeparator();

    return separator === null ? path[path.length - 1].label : path.map((option) => option.label).join(separator);
  });
  /** Columns currently rendered in the panel: the root plus one level per highlighted group along `activePath`. */
  protected readonly levels = computed<CascadeLevel<T>[]>(() => {
    const levels: CascadeLevel<T>[] = [{ level: 0, options: this.options() }];

    for (const index of this.activePath()) {
      const option = levels[levels.length - 1].options[index];

      if (!option || !this.isGroup(option))
        break;

      levels.push({ level: levels.length, options: option.items ?? [] });
    }

    return levels;
  });
  protected readonly activeOptionId = computed<string | null>(() => {
    const path = this.activePath();

    return this.overlay.open() && path.length > 0 ? this.optionId(path.length - 1, path[path.length - 1]) : null;
  });

  private readonly _trigger = viewChild.required<ElementRef<HTMLButtonElement>>("trigger");
  private readonly _optionElements = viewChildren<ElementRef<HTMLElement>>("optionEl");

  constructor() {
    super(null);

    // A column that appears makes the panel wider: without measuring it again, the sub-levels of a trigger near the right edge run off the viewport.
    effect(() => {
      const columns = this.levels().length;

      untracked(() => {
        if (columns > 0 && this.overlay.open())
          this.openPanel(this._trigger().nativeElement);
      });
    });
  }

  public show(): void {
    if (this.overlay.open() || this.isDisabled())
      return;

    const value = this.value();
    const selected = value === null ? null : this._findPath(this.options(), value);

    if (selected) {
      this.activePath.set(selected.indices);
    } else {
      const first = this._nextEnabledIndex(this.options(), -1, 1);

      this.activePath.set(first >= 0 ? [first] : []);
    }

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

  protected optionId(level: number, index: number): string {
    return `${this.id}-option-${level}-${index}`;
  }

  protected isGroup(option: CascadeOption<T>): boolean {
    return (option.items?.length ?? 0) > 0;
  }

  protected isActive(level: number, index: number): boolean {
    return this.activePath()[level] === index;
  }

  /** True for the selected leaf and for every group on the path to it. */
  protected isSelected(option: CascadeOption<T>): boolean {
    return this.selectedPath().includes(option);
  }

  protected activate(level: number, index: number): void {
    const option = this.levels()[level]?.options[index];

    if (!option || option.disabled)
      return;

    const changed = this.activePath()[level] !== index;

    this.activePath.set([...this.activePath().slice(0, level), index]);

    if (changed && this.isGroup(option))
      this.groupChange.emit(option);
  }

  protected onOptionClick(level: number, index: number): void {
    const option = this.levels()[level]?.options[index];

    if (!option || option.disabled)
      return;

    if (this.isGroup(option)) {
      this.activate(level, index);
      this._enterActiveGroup();
    } else {
      this.select(option);
    }
  }

  protected select(option: CascadeOption<T>): void {
    const value = option.value;

    if (option.disabled || this.isGroup(option) || value === undefined)
      return;

    const current = this.value();

    if (current === null || !this.compareWith()(value, current)) {
      this.updateValue(value);
      this.selectionChange.emit(value);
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

    switch (event.key) {
      case "Delete":
      case "Backspace":
        if (!this.clearable() || this.value() === null)
          return;

        event.preventDefault();
        this.clear();
        break;
      case "ArrowDown":
      case "ArrowUp":
        event.preventDefault();

        if (this.overlay.open()) {
          this._moveActive(event.key === "ArrowDown" ? 1 : -1);
        } else {
          this.show();
        }

        break;
      case "ArrowRight":
        if (!this.overlay.open())
          return;

        event.preventDefault();
        this._enterActiveGroup();
        break;
      case "ArrowLeft":
        if (!this.overlay.open())
          return;

        event.preventDefault();
        this._leaveLevel();
        break;
      case "Home":
      case "End": {
        if (!this.overlay.open())
          return;

        event.preventDefault();
        const options = this._focusedLevel().options;

        this._setActive(event.key === "Home" ? this._nextEnabledIndex(options, -1, 1) : this._nextEnabledIndex(options, options.length, -1));
        break;
      }
      case "Enter":
      case " ":
        event.preventDefault();
        this._activateCurrent();
        break;
      case "Escape":
      case "Tab":
        this.closeOnKey(event, this._trigger().nativeElement);
        break;
    }
  }

  protected override onPanelRendered(): void {
    this._scrollActiveIntoView();
  }

  protected override onPanelClosed(): void {
    this.activePath.set([]);
  }

  private _activateCurrent(): void {
    if (!this.overlay.open()) {
      this.show();

      return;
    }

    const option = this._activeOption();

    if (!option)
      return;

    if (this.isGroup(option)) {
      this._enterActiveGroup();
    } else {
      this.select(option);
    }
  }

  private _enterActiveGroup(): void {
    const option = this._activeOption();

    if (!option || !this.isGroup(option))
      return;

    const first = this._nextEnabledIndex(option.items ?? [], -1, 1);

    if (first < 0)
      return;

    // The sub-level is already rendered (and groupChange emitted) since the group got highlighted; only move into it.
    this.activePath.set([...this.activePath(), first]);
    this._scrollActiveIntoView();
  }

  private _leaveLevel(): void {
    const path = this.activePath();

    if (path.length <= 1)
      return;

    this.activePath.set(path.slice(0, -1));
    this._scrollActiveIntoView();
  }

  private _focusedLevel(): CascadeLevel<T> {
    const levels = this.levels();

    return levels[Math.max(0, Math.min(this.activePath().length - 1, levels.length - 1))];
  }

  private _activeOption(): CascadeOption<T> | null {
    const path = this.activePath();

    return path.length > 0 ? (this._focusedLevel().options[path[path.length - 1]] ?? null) : null;
  }

  private _moveActive(direction: 1 | -1): void {
    const path = this.activePath();
    const level = this._focusedLevel();
    const next = this._nextEnabledIndex(level.options, path.length > 0 ? path[path.length - 1] : -1, direction);

    if (next >= 0)
      this._setActive(next);
  }

  private _setActive(index: number): void {
    if (index < 0)
      return;

    const level = this._focusedLevel().level;

    this.activate(level, index);
    this._scrollActiveIntoView();
  }

  private _nextEnabledIndex(options: CascadeOption<T>[], from: number, direction: 1 | -1): number {
    return nextEnabledIndex(options, from, direction, (option) => !!option.disabled);
  }

  private _scrollActiveIntoView(): void {
    const id = this.activeOptionId();

    if (id === null)
      return;

    const element = this._optionElements().find((ref) => ref.nativeElement.id === id)?.nativeElement;

    element?.scrollIntoView?.({ block: "nearest" });
  }

  private _findPath(options: CascadeOption<T>[], value: T): CascadePath<T> | null {
    const compare = this.compareWith();

    for (let i = 0; i < options.length; i++) {
      const option = options[i];

      if (this.isGroup(option)) {
        const nested = this._findPath(option.items ?? [], value);

        if (nested)
          return { options: [option, ...nested.options], indices: [i, ...nested.indices] };
      } else if (option.value !== undefined && compare(option.value, value)) {
        return { options: [option], indices: [i] };
      }
    }

    return null;
  }
}
