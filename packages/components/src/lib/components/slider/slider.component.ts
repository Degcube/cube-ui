import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewEncapsulation,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
  viewChildren,
} from "@angular/core";
import { FormControlBase } from "../../base/form-control.base";
import { PointerDragDirective } from "../../directives/pointer-drag/pointer-drag.directive";
import { clamp, steppedKeyTarget, snapInRange } from "../../helpers/math";
import { TextsService } from "../../services/texts.service";
import { SliderOrientation, SliderValue } from "./slider.types";

let nextId = 0;

@Component({
  selector: "cube-slider",
  imports: [PointerDragDirective],
  templateUrl: "./slider.component.html",
  styleUrl: "./slider.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-slider",
    "[class.cube-slider--vertical]": "orientation() === 'vertical'",
    "[class.cube-slider--disabled]": "isDisabled()",
    "[class.cube-slider--invalid]": "isInvalid",
    "[class.cube-slider--dragging]": "dragging() !== null",
    "[class.cube-slider--block]": "block()",
  },
})
export class SliderComponent extends FormControlBase<SliderValue> {
  protected readonly texts = inject(TextsService).texts;

  /** Value at the left end of the track, or the bottom when vertical. A lower form value sits at that end, while the form keeps it until the next change. */
  public readonly min = input<number>(0);
  /** Value at the right end of the track, or the top when vertical. A higher form value sits at that end, while the form keeps it until the next change. */
  public readonly max = input<number>(100);
  /**
   * Grid the handles snap to, counted from `min`; `max` stays reachable even off the grid. Arrow keys move one step, PageUp and PageDown ten.
   * `0` or less turns the grid off: a drag is continuous and keys move by 1.
   */
  public readonly step = input<number>(1);
  /** Direction of the track: `horizontal` runs from left to right, `vertical` from bottom to top, with its height from `--cube-slider-height`. */
  public readonly orientation = input<SliderOrientation>("horizontal");
  /** Shows two handles that stop at each other and makes the value a `[start, end]` tuple. A number from the form counts as `end`, with `start` at `min`. */
  public readonly range = input<boolean>(false);
  /** Stretches the slider to the full width of its container instead of the control width. */
  public readonly block = input<boolean>(false);
  /** Accessible name for the handle. With `range` the handles read `<ariaLabel> start` and `<ariaLabel> end`, or `start` and `end` if it is empty. */
  public readonly ariaLabel = input<string>("");
  /** Id of the element that labels the handles, or several separated by spaces. Outranks `ariaLabel`. With `range` the handles add `start` and `end` to it. */
  public readonly ariaLabelledBy = input<string>("");

  /**
   * Fires with the value, a `[start, end]` tuple with `range`, when the pointer is released or cancelled after a press on the track or a handle.
   * That includes a press that moved nothing, but not keyboard changes or form writes. The form value already follows the drag.
   */
  public readonly slideEnd = output<SliderValue>();

  protected readonly id = `cube-slider-${nextId++}`;
  /** Index of the handle currently being dragged. */
  protected readonly dragging = signal<number | null>(null);
  /** Both handle positions, normalized and clamped. For single mode index 0 is unused (= min). */
  protected readonly values = computed<[number, number]>(() => {
    const value = this.value();

    if (this.range()) {
      const [start, end] = Array.isArray(value) ? value : [this.min(), typeof value === "number" ? value : this.min()];
      const a = this._clamp(start);
      const b = this._clamp(end);

      return a <= b ? [a, b] : [b, a];
    }

    return [this.min(), this._clamp(Array.isArray(value) ? value[1] : value)];
  });
  protected readonly handleIndexes = computed<number[]>(() => (this.range() ? [0, 1] : [1]));
  protected readonly startPercent = computed<number>(() => (this.range() ? this._percent(this.values()[0]) : 0));
  protected readonly endPercent = computed<number>(() => this._percent(this.values()[1]));

  private readonly _track = viewChild.required<ElementRef<HTMLElement>>("track");
  private readonly _handles = viewChildren<ElementRef<HTMLElement>>("handle");
  /** A press on two handles at the same value: the first move decides which one follows, as only one of them can go that way. */
  private _undecided = false;

  constructor() {
    super(0);
  }

  public override writeValue(value: SliderValue | null | undefined): void {
    super.writeValue(value ?? (this.range() ? [this.min(), this.min()] : this.min()));
  }

  protected handleLabel(index: number): string | null {
    const label = this.ariaLabel();

    if (!this.range())
      return label || null;

    return `${label && !this.ariaLabelledBy() ? `${label} ` : ""}${index === 0 ? this.texts().slider.start : this.texts().slider.end}`.trim();
  }

  /** A `range` handle lists itself as well: `aria-labelledby` would otherwise replace its `aria-label` and leave both handles with one name. */
  protected handleLabelledBy(index: number): string | null {
    const labelledBy = this.ariaLabelledBy();

    if (!labelledBy)
      return null;

    return this.range() ? `${labelledBy} ${this.id}-${index}` : labelledBy;
  }

  protected onTrackDragStart(event: PointerEvent): void {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>(".cube-slider__handle") : null;
    const handleIndex = target ? this._handles().findIndex((ref) => ref.nativeElement === target) : -1;
    const pointerValue = this._valueFromPointer(event);
    const [start, end] = this.values();
    const overlapping = this.range() && start === end;
    const index = handleIndex >= 0 && !overlapping ? this.handleIndexes()[handleIndex] : this._nearestHandle(pointerValue);

    if (index === null) {
      this._undecided = true;
      target?.focus();

      return;
    }

    if (handleIndex < 0)
      this._setHandle(index, pointerValue);

    this._grab(index);
  }

  protected onTrackDragMove(event: PointerEvent): void {
    if (this.isDisabled())
      return;

    const pointerValue = this._valueFromPointer(event);

    if (this._undecided) {
      const index = this._nearestHandle(pointerValue);

      if (index === null)
        return;

      this._undecided = false;
      this._grab(index);
    }

    const dragging = this.dragging();

    if (dragging !== null)
      this._setHandle(dragging, pointerValue);
  }

  protected onTrackDragEnd(): void {
    this._undecided = false;
    this.dragging.set(null);
    this.markTouched();
    this.slideEnd.emit(this.value());
  }

  protected onHandleKeydown(event: KeyboardEvent, index: number): void {
    if (this.isDisabled())
      return;

    const next = steppedKeyTarget(event.key, this.values()[index], this.min(), this.max(), this.step());

    if (next === null)
      return;

    event.preventDefault();
    this._setHandle(index, next);
  }

  /** Moves one handle (0 = start, 1 = end/single) to a snapped, clamped value without crossing the other handle. */
  private _setHandle(index: number, raw: number): void {
    const [start, end] = this.values();
    let next = this._snap(raw);

    if (this.range()) {
      if (index === 0)
        next = Math.min(next, end);

      if (index === 1)
        next = Math.max(next, start);

      const tuple: [number, number] = index === 0 ? [next, end] : [start, next];

      if (tuple[0] !== start || tuple[1] !== end)
        this.updateValue(tuple);

      return;
    }

    if (next !== end)
      this.updateValue(next);
  }

  private _grab(index: number): void {
    this.dragging.set(index);
    this._handles()[this.handleIndexes().indexOf(index)]?.nativeElement.focus();
  }

  /** `null` for a value on two handles at the same position: neither is nearer, and each can only move to its own side. */
  private _nearestHandle(value: number): number | null {
    if (!this.range())
      return 1;

    const [start, end] = this.values();

    if (start === end)
      return value < start ? 0 : value > end ? 1 : null;

    return Math.abs(value - start) < Math.abs(value - end) ? 0 : 1;
  }

  private _valueFromPointer(event: PointerEvent): number {
    const rect = this._track().nativeElement.getBoundingClientRect();
    const ratio =
      this.orientation() === "vertical"
        ? rect.height > 0
          ? (rect.bottom - event.clientY) / rect.height
          : 0
        : rect.width > 0
          ? (event.clientX - rect.left) / rect.width
          : 0;

    return this.min() + clamp(ratio, 0, 1) * (this.max() - this.min());
  }

  private _percent(value: number): number {
    const span = this.max() - this.min();

    return span > 0 ? ((value - this.min()) / span) * 100 : 0;
  }

  private _snap(value: number): number {
    return snapInRange(value, this.step(), this.min(), this.max());
  }

  private _clamp(value: number): number {
    return clamp(value, this.min(), this.max());
  }
}
