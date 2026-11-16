import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, computed, input, signal, viewChild } from "@angular/core";
import { FormControlBase } from "../../base/form-control.base";
import { PointerDragDirective } from "../../directives/pointer-drag/pointer-drag.directive";
import { clamp, rescale, snapInRange, steppedKeyTarget } from "../../helpers/math";
import { MID, SIZE, arcPath, radians } from "./knob.helpers";

/** The dial runs clockwise from bottom left to bottom right and leaves a sixth of the circle open at the bottom. */
const ARC: readonly [number, number] = [radians(240), radians(-60)];
/** A pointer in the open part counts for the arc end on its side of this angle. */
const GAP_MIDDLE = radians(-90);

@Component({
  selector: "cube-knob",
  imports: [PointerDragDirective],
  templateUrl: "./knob.component.html",
  styleUrl: "./knob.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-knob",
    "[class.cube-knob--disabled]": "isDisabled()",
    "[class.cube-knob--readonly]": "readonly()",
    "[class.cube-knob--invalid]": "isInvalid",
    "[class.cube-knob--dragging]": "dragging()",
  },
})
export class KnobComponent extends FormControlBase<number> {
  /**
   * Value at the bottom left end of the arc, where the fill starts unless the range crosses zero, then it starts at `0`.
   * A lower form value is shown as `min`, while the form keeps it until the next change.
   */
  public readonly min = input<number>(0);
  /** Value at the bottom right end of the arc. A higher form value is shown as `max`, while the form keeps it until the next change. */
  public readonly max = input<number>(100);
  /**
   * Distance between values, counted from `min`; `max` stays reachable even off that grid. Arrow keys move one step, PageUp and PageDown ten.
   * `0` or less turns the grid off: a drag is continuous and keys move by 1.
   */
  public readonly step = input<number>(1);
  /** Width and height of the dial in px. Arc and text scale with it. */
  public readonly diameter = input<number>(100);
  /** Thickness of the arc in viewBox units, on a dial 100 units wide, so it scales with `diameter`. The edge of the dial cuts off anything above 20. */
  public readonly strokeWidth = input<number>(14);
  /** Prints the value in the middle of the dial, formatted by `valueTemplate`. Screen readers get that text either way. */
  public readonly showValue = input<boolean>(true);
  /** Receives the value, limited to `min` and `max`, and returns the text for the middle of the dial and for `aria-valuetext`. */
  public readonly valueTemplate = input<(value: number) => string>((value: number): string => String(value));
  /** Ignores pointer and keyboard but keeps the dial in the tab order, with `aria-readonly` set. */
  public readonly readonly = input<boolean>(false);
  /** Accessible name for the dial. An empty string leaves the attribute out, for use with `ariaLabelledBy`. */
  public readonly ariaLabel = input<string>("");
  /** Id of the element that labels the dial, or several separated by spaces. Outranks `ariaLabel` if both are set. */
  public readonly ariaLabelledBy = input<string>("");

  protected readonly dragging = signal<boolean>(false);
  protected readonly viewBox = `0 0 ${SIZE} ${SIZE}`;
  protected readonly rangePath = arcPath(ARC[0], ARC[1]);
  protected readonly clampedValue = computed<number>(() => this._clamp(this.value()));
  protected readonly displayValue = computed<string>(() => this.valueTemplate()(this.clampedValue()));
  protected readonly valuePath = computed<string>(() => arcPath(this._fillStart(), this._angleOf(this.clampedValue())));
  protected readonly interactive = computed<boolean>(() => !this.isDisabled() && !this.readonly());

  private readonly _svg = viewChild.required<ElementRef<SVGSVGElement>>("svg");

  constructor() {
    super(0);
  }

  protected onDragStart(event: PointerEvent): void {
    this._svg().nativeElement.focus();
    this.dragging.set(true);
    this.updateFromPointer(event);
  }

  protected onDragEnd(): void {
    this.dragging.set(false);
    this.markTouched();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (!this.interactive())
      return;

    const next = steppedKeyTarget(event.key, this.clampedValue(), this.min(), this.max(), this.step());

    if (next === null)
      return;

    event.preventDefault();
    this._setValue(next);
  }

  protected updateFromPointer(event: PointerEvent): void {
    const rect = this._svg().nativeElement.getBoundingClientRect();

    if (rect.width === 0 || rect.height === 0 || !this.interactive())
      return;

    // Pointer position in viewBox units, relative to the centre, with y pointing up.
    const dx = ((event.clientX - rect.left) / rect.width) * SIZE - MID;
    const dy = MID - ((event.clientY - rect.top) / rect.height) * SIZE;
    let angle = Math.atan2(dy, dx);

    // atan2 reports the lower left quarter as -180° to -90°. One more turn makes it 180° to 270°: it continues the arc, and the left half
    // of the gap lands beyond the arc start, where the clamp catches it.
    if (angle < GAP_MIDDLE)
      angle += 2 * Math.PI;

    this._setValue(rescale(clamp(angle, ARC[1], ARC[0]), ARC, [this.min(), this.max()]));
  }

  private _setValue(raw: number): void {
    const next = snapInRange(raw, this.step(), this.min(), this.max());

    if (next !== this.value())
      this.updateValue(next);
  }

  /** The filled arc starts at zero when the range crosses it, otherwise at the start of the dial. */
  private _fillStart(): number {
    return this.min() < 0 && this.max() > 0 ? this._angleOf(0) : ARC[0];
  }

  private _angleOf(value: number): number {
    return rescale(value, [this.min(), this.max()], ARC);
  }

  private _clamp(value: number): number {
    return clamp(value, this.min(), this.max());
  }
}
