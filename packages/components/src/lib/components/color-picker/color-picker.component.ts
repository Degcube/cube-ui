import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, afterNextRender, computed, inject, input, signal, viewChild } from "@angular/core";
import { PopupControlBase } from "../../base/popup-control.base";
import { OverlayPanelDirective } from "../../directives/overlay-panel/overlay-panel.directive";
import { PointerDragDirective } from "../../directives/pointer-drag/pointer-drag.directive";
import { clamp, sliderKeyTarget } from "../../helpers/math";
import { formatText } from "../../helpers/texts";
import { TextsService } from "../../services/texts.service";
import { ColorFormat, HsvColor, formatColor, hsvToRgb, parseColor, rgbToHex, rgbToHsv } from "./color";

const FALLBACK_HSV: HsvColor = { h: 0, s: 100, v: 100 };
const HUE_MAX = 360;
const SMALL_STEP = 1;
const LARGE_STEP = 10;

let nextId = 0;

@Component({
  selector: "cube-color-picker",
  imports: [OverlayPanelDirective, PointerDragDirective],
  templateUrl: "./color-picker.component.html",
  styleUrl: "./color-picker.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-color-picker",
    "[class.cube-color-picker--inline]": "inline()",
    "[class.cube-color-picker--overlay]": "!inline()",
    "[class.cube-color-picker--open]": "overlay.open()",
    "[class.cube-color-picker--disabled]": "isDisabled()",
    "[class.cube-color-picker--invalid]": "isInvalid",
    "[class.cube-color-picker--block]": "block()",
    "[class.cube-color-picker--dragging]": "dragging() !== null",
    "(focusout)": "onFocusOut($event)",
  },
})
export class ColorPickerComponent extends PopupControlBase<string> {
  protected readonly texts = inject(TextsService).texts;

  /**
   * Notation of the form value: `hex` gives `#1a2b3c`, `rgb` gives `rgb(26, 43, 60)` and `hsl` gives `hsl(210, 40%, 17%)`.
   * Values in another notation are still read, without alpha, and rewritten on the next interaction.
   */
  public readonly format = input<ColorFormat>("hex");
  /** Renders the panel permanently instead of a swatch button with an overlay. `openedChange` never fires then. */
  public readonly inline = input<boolean>(false);
  /**
   * Colour shown while the value is empty or unparsable, as hex, `rgb()` or `hsl()`, or red if this one is unparsable too.
   * It reaches the form only after an interaction.
   */
  public readonly defaultColor = input<string>("#ff0000");
  /** Text above the swatch button, linked to it through `for`, or naming the panel when `inline`. Leave it empty for no label. */
  public readonly label = input<string>("");
  /** Stretches the swatch button, or the panel when `inline`, to the full width of its container. */
  public readonly block = input<boolean>(false);
  /** Position of the swatch button in the tab order, as in the native attribute: `-1` skips it. Not used when `inline`, and always `-1` while disabled. */
  public readonly tabindex = input<number>(0);
  /** Focuses the swatch button, or the colour square when `inline`, after the first render unless disabled. Setting it later does nothing. */
  public readonly autofocus = input<boolean>(false);
  /**
   * Accessible name for the swatch button and panel while `label` is empty. Without both they read `Colour` and `Colour picker`.
   * The button appends the current value.
   */
  public readonly ariaLabel = input<string>("");

  protected readonly id = `cube-color-picker-${nextId++}`;
  protected readonly dragging = signal<"color" | "hue" | null>(null);
  /**
   * Panel state. While the user interacts it lives in `_hsvOverride` (so the hue survives saturation/brightness 0, which
   * the string value cannot express); a value written by the form resets it and the state derives from that string again.
   */
  protected readonly hsv = computed<HsvColor>(() => this._hsvOverride() ?? this._parse(this.value()) ?? this._parse(this.defaultColor()) ?? FALLBACK_HSV);
  protected readonly hue = computed<number>(() => Math.round(this.hsv().h));
  protected readonly saturation = computed<number>(() => Math.round(this.hsv().s));
  protected readonly brightness = computed<number>(() => Math.round(this.hsv().v));
  protected readonly cssColor = computed<string>(() => rgbToHex(hsvToRgb(this.hsv())));
  /** Fully saturated hue, drives the gradient of the square. */
  protected readonly hueColor = computed<string>(() => `hsl(${this.hue()}, 100%, 50%)`);
  /** Current state in the selected format (what the form receives on the next interaction). */
  protected readonly formattedValue = computed<string>(() => formatColor(hsvToRgb(this.hsv()), this.format()));
  protected readonly colorValueText = computed<string>(() =>
    formatText(this.texts().colorPicker.saturationBrightnessValue, { saturation: this.saturation(), brightness: this.brightness() }),
  );
  protected readonly triggerLabel = computed<string>(() => `${this.label() || this.ariaLabel() || this.texts().colorPicker.label}: ${this.formattedValue()}`);
  protected readonly panelLabel = computed<string | null>(() => (this.label() ? null : this.ariaLabel() || this.texts().colorPicker.panel));
  protected readonly panelVisible = computed<boolean>(() => this.inline() || this.overlay.open());

  private readonly _hsvOverride = signal<HsvColor | null>(null);
  private readonly _trigger = viewChild<ElementRef<HTMLButtonElement>>("trigger");
  private readonly _colorArea = viewChild<ElementRef<HTMLElement>>("colorArea");
  private readonly _hueBar = viewChild<ElementRef<HTMLElement>>("hueBar");

  constructor() {
    super("");
    this.overlay.configure({ matchWidth: false });

    afterNextRender(() => {
      if (this.autofocus() && !this.isDisabled())
        (this._trigger() ?? this._colorArea())?.nativeElement.focus();
    });
  }

  public override writeValue(value: string | null | undefined): void {
    super.writeValue(value);
    this._hsvOverride.set(null);
  }

  public override show(): void {
    const trigger = this._trigger();

    if (this.inline() || this.overlay.open() || this.isDisabled() || !trigger)
      return;

    this.openPanel(trigger.nativeElement);
  }

  protected override onPanelRendered(): void {
    this._colorArea()?.nativeElement.focus();
  }

  protected override onPanelClosed(): void {
    this.dragging.set(null);
  }

  protected onTriggerKeydown(event: KeyboardEvent): void {
    if (this.isDisabled())
      return;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      this.show();
    } else if (event.key === "Escape" && this.overlay.open()) {
      event.preventDefault();
      this.close();
    }
  }

  protected onPanelKeydown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || this.inline())
      return;

    event.preventDefault();
    this.close();
    this._trigger()?.nativeElement.focus();
  }

  protected onColorDragStart(event: PointerEvent): void {
    this._colorArea()?.nativeElement.focus();
    this.dragging.set("color");
    this.updateColorFromPointer(event);
  }

  protected onHueDragStart(event: PointerEvent): void {
    this._hueBar()?.nativeElement.focus();
    this.dragging.set("hue");
    this.updateHueFromPointer(event);
  }

  protected onDragEnd(): void {
    this.dragging.set(null);
    this.markTouched();
  }

  protected onColorKeydown(event: KeyboardEvent): void {
    if (this.isDisabled())
      return;

    const { h, s, v } = this.hsv();
    const step = event.shiftKey ? LARGE_STEP : SMALL_STEP;
    const moves: Record<string, Partial<HsvColor> | undefined> = {
      ArrowRight: { s: Math.round(s) + step },
      ArrowLeft: { s: Math.round(s) - step },
      ArrowUp: { v: Math.round(v) + step },
      ArrowDown: { v: Math.round(v) - step },
      PageUp: { v: Math.round(v) + LARGE_STEP },
      PageDown: { v: Math.round(v) - LARGE_STEP },
      Home: { s: 0 },
      End: { s: 100 },
    };
    const move = moves[event.key];

    if (!move)
      return;

    event.preventDefault();
    this._setHsv({ h, s, v, ...move });
  }

  protected onHueKeydown(event: KeyboardEvent): void {
    if (this.isDisabled())
      return;

    const { h, s, v } = this.hsv();
    const hue = sliderKeyTarget(event.key, Math.round(h), 0, HUE_MAX, event.shiftKey ? LARGE_STEP : SMALL_STEP, LARGE_STEP);

    if (hue === null)
      return;

    event.preventDefault();
    this._setHsv({ h: hue, s, v });
  }

  /** Selects the whole value on focus and on click (mouseup would otherwise collapse the focus selection), unless the user dragged a range. */
  protected selectValue(event: Event): void {
    const field = event.target as HTMLInputElement;

    if (event.type === "mouseup") {
      if (field.selectionStart !== field.selectionEnd)
        return;

      event.preventDefault();
    }

    field.select();
  }

  protected onFocusOut(event: FocusEvent): void {
    if (this.markTouchedOnLeave(event) && !this.inline())
      this.close();
  }

  protected updateColorFromPointer(event: PointerEvent): void {
    const area = this._colorArea();

    if (!area || this.isDisabled())
      return;

    const rect = area.nativeElement.getBoundingClientRect();
    const x = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0;
    const y = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0;

    this._setHsv({ h: this.hsv().h, s: x * 100, v: (1 - y) * 100 });
  }

  protected updateHueFromPointer(event: PointerEvent): void {
    const bar = this._hueBar();

    if (!bar || this.isDisabled())
      return;

    const rect = bar.nativeElement.getBoundingClientRect();
    const x = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0;
    const { s, v } = this.hsv();

    this._setHsv({ h: x * HUE_MAX, s, v });
  }

  private _setHsv(next: HsvColor): void {
    const clamped: HsvColor = { h: clamp(next.h, 0, HUE_MAX), s: clamp(next.s, 0, 100), v: clamp(next.v, 0, 100) };

    this._hsvOverride.set(clamped);

    const formatted = formatColor(hsvToRgb(clamped), this.format());

    if (formatted !== this.value())
      this.updateValue(formatted);
  }

  private _parse(text: string): HsvColor | null {
    const rgb = parseColor(text);

    return rgb ? rgbToHsv(rgb) : null;
  }
}
