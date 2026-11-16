import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule } from "@angular/forms";
import { By } from "@angular/platform-browser";
import { ColorFormat, formatColor, hsvToRgb, parseColor, rgbToHsv } from "./color";
import { ColorPickerComponent } from "./color-picker.component";

@Component({
  imports: [ColorPickerComponent, ReactiveFormsModule],
  template: `<cube-color-picker
    [label]="label()"
    [ariaLabel]="ariaLabel()"
    [format]="format()"
    [inline]="inline()"
    [defaultColor]="defaultColor()"
    [tabindex]="tabindex()"
    [formControl]="control"
    (openedChange)="lastOpened = $event" />`,
})
class HostComponent {
  public readonly control = new FormControl<string>("#1a2b3c", { nonNullable: true });
  public readonly label = signal<string>("Accent");
  public readonly ariaLabel = signal<string>("");
  public readonly format = signal<ColorFormat>("hex");
  public readonly inline = signal<boolean>(false);
  public readonly defaultColor = signal<string>("#ff0000");
  public readonly tabindex = signal<number>(0);
  public lastOpened: boolean | null = null;
}

@Component({
  imports: [ColorPickerComponent, ReactiveFormsModule],
  template: `<cube-color-picker label="Focused" [autofocus]="true" [formControl]="control" />`,
})
class AutofocusHostComponent {
  public readonly control = new FormControl<string>("#1a2b3c", { nonNullable: true });
}

describe("ColorPickerComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const trigger = (): HTMLButtonElement | null => fixture.nativeElement.querySelector(".cube-color-picker__trigger");
  const panel = (): HTMLElement | null => fixture.nativeElement.querySelector(".cube-color-picker__panel");
  const colorArea = (): HTMLElement => fixture.nativeElement.querySelector(".cube-color-picker__color");
  const hueBar = (): HTMLElement => fixture.nativeElement.querySelector(".cube-color-picker__hue");
  const keydown = (target: HTMLElement, key: string, shiftKey = false): void => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true }));
  };
  /** Presses a key and reports whether its default action was cancelled. */
  const pressed = (target: HTMLElement, key: string, shiftKey = false): boolean => {
    const event = new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true });

    target.dispatchEvent(event);

    return event.defaultPrevented;
  };
  const pointer = (target: HTMLElement, type: string, clientX: number, clientY = 5): void => {
    // jsdom has no PointerEvent; a MouseEvent with a pointerId carries everything the component reads.
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY, button: 0 });

    Object.defineProperty(event, "pointerId", { value: 1 });
    target.dispatchEvent(event);

    // jsdom has no pointer capture: the browser fires this itself right after the release.
    if (type === "pointerup")
      target.dispatchEvent(new Event("lostpointercapture"));
  };
  const mockRect = (element: HTMLElement, width: number, height: number): void => {
    element.getBoundingClientRect = (): DOMRect => ({ left: 0, top: 0, right: width, bottom: height, width, height, x: 0, y: 0, toJSON: () => ({}) });
    element.setPointerCapture = jest.fn();
  };
  const hueOf = (value: string): number => Math.round(rgbToHsv(parseColor(value)!).h);
  const open = async (): Promise<void> => {
    trigger()!.click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe("[label]", () => {
    it("by default: names the closed swatch button", () => {
      const label: HTMLLabelElement = fixture.nativeElement.querySelector("label");

      expect(label.getAttribute("for")).toBe(trigger()!.id);
      expect(trigger()!.getAttribute("aria-label")).toBe("Accent: #1a2b3c");
      expect(trigger()!.getAttribute("aria-haspopup")).toBe("dialog");
      expect(panel()).toBeNull();
    });
  });

  describe("[ariaLabel]", () => {
    beforeEach(async () => {
      host.label.set("");
      host.ariaLabel.set("Brand colour");
      await fixture.whenStable();
    });

    it("no visible label: names the trigger", () => {
      expect(trigger()!.getAttribute("aria-label")).toBe("Brand colour: #1a2b3c");
    });

    it("no visible label: names the panel", async () => {
      await open();
      expect(panel()!.getAttribute("aria-label")).toBe("Brand colour");
      expect(panel()!.getAttribute("aria-labelledby")).toBeNull();
    });
  });

  describe("[tabindex]", () => {
    it("value set: applies it to the trigger", async () => {
      expect(trigger()!.tabIndex).toBe(0);
      host.tabindex.set(3);
      await fixture.whenStable();

      expect(trigger()!.tabIndex).toBe(3);
    });
  });

  describe("[format]", () => {
    beforeEach(async () => {
      await open();
    });

    it("hex: writes a hex value with the hue of the panel", async () => {
      keydown(hueBar(), "ArrowRight");
      await fixture.whenStable();
      expect(host.control.value).toMatch(/^#[0-9a-f]{6}$/);
      // Hex quantises dark colours coarsely, so the round-tripped hue may be a degree or two off the panel state.
      expect(Math.abs(hueOf(host.control.value) - 211)).toBeLessThanOrEqual(2);
    });

    it("rgb: writes an rgb value with the hue of the panel", async () => {
      keydown(hueBar(), "ArrowRight");
      await fixture.whenStable();

      host.format.set("rgb");
      await fixture.whenStable();
      keydown(hueBar(), "PageUp");
      await fixture.whenStable();
      expect(host.control.value).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
      expect(Math.abs(hueOf(host.control.value) - 221)).toBeLessThanOrEqual(2);
      expect(hueBar().getAttribute("aria-valuenow")).toBe("221");
    });

    it("hsl: writes an hsl value to the control and the value field", async () => {
      keydown(hueBar(), "ArrowRight");
      keydown(hueBar(), "PageUp");
      await fixture.whenStable();

      host.format.set("hsl");
      await fixture.whenStable();
      keydown(hueBar(), "ArrowLeft", true);
      await fixture.whenStable();
      expect(host.control.value).toBe("hsl(211, 40%, 17%)");
      expect(fixture.nativeElement.querySelector(".cube-color-picker__value").value).toBe("hsl(211, 40%, 17%)");
    });
  });

  describe("[inline]", () => {
    beforeEach(async () => {
      host.inline.set(true);
      await fixture.whenStable();
    });

    it("true: renders a labelled panel without a trigger", () => {
      expect(trigger()).toBeNull();
      expect(panel()).not.toBeNull();
      expect(panel()!.getAttribute("role")).toBe("group");
      expect(panel()!.getAttribute("aria-labelledby")).toBe(fixture.nativeElement.querySelector(".cube-color-picker__label").id);
    });

    it("by default: leaves the panel out of the focus order", () => {
      expect(panel()!.hasAttribute("tabindex")).toBe(false);
    });

    it("control disabled during a drag on the hue bar: stops following the pointer", async () => {
      mockRect(hueBar(), 360, 10);
      pointer(hueBar(), "pointerdown", 180);
      const before = host.control.value;

      host.control.disable();
      await fixture.whenStable();
      pointer(hueBar(), "pointermove", 90);

      expect(host.control.value).toBe(before);
    });

    it("arrow key on the hue bar: moves the hue", async () => {
      keydown(hueBar(), "ArrowRight");
      await fixture.whenStable();
      expect(hueBar().getAttribute("aria-valuenow")).toBe("211");
    });

    it("Escape: keeps the panel open", async () => {
      keydown(hueBar(), "Escape");
      await fixture.whenStable();
      expect(panel()).not.toBeNull();
    });

    it("disabled control: takes the hue bar out of the tab order", async () => {
      host.control.disable();
      await fixture.whenStable();
      expect(hueBar().getAttribute("tabindex")).toBe("-1");
      expect(hueBar().getAttribute("aria-disabled")).toBe("true");
    });

    it("disabled control: ignores keyboard and pointer", async () => {
      host.control.disable();
      await fixture.whenStable();
      keydown(hueBar(), "ArrowRight");
      mockRect(hueBar(), 360, 10);
      pointer(hueBar(), "pointerdown", 180);
      expect(host.control.value).toBe("#1a2b3c");
    });
  });

  describe("[defaultColor]", () => {
    beforeEach(async () => {
      host.defaultColor.set("hsl(120, 100%, 50%)");
      host.control.setValue("");
      await fixture.whenStable();
    });

    it("empty value: labels the trigger with it in any notation", () => {
      expect(trigger()!.getAttribute("aria-label")).toBe("Accent: #00ff00");
    });

    it("empty value: starts the panel from it", async () => {
      await open();
      expect(hueBar().getAttribute("aria-valuenow")).toBe("120");
    });

    it("empty value: reaches the form only after an interaction", async () => {
      await open();
      // The form only receives a value once the user interacts.
      expect(host.control.value).toBe("");
      keydown(hueBar(), "ArrowRight");
      expect(host.control.value).toBe("#00ff04");
    });
  });

  describe("form control", () => {
    it("value in another notation: colours the swatch and labels the trigger in the selected format", async () => {
      host.control.setValue("rgb(255, 0, 0)");
      await fixture.whenStable();
      const swatch: HTMLElement = fixture.nativeElement.querySelector(".cube-color-picker__swatch");

      expect(parseColor(swatch.style.backgroundColor)).toEqual({ r: 255, g: 0, b: 0 });

      // The trigger label always shows the selected format, whatever notation the form wrote.
      expect(trigger()!.getAttribute("aria-label")).toBe("Accent: #ff0000");
    });

    it("empty value: falls back to the default colour", async () => {
      host.control.setValue("");
      await fixture.whenStable();
      expect(trigger()!.getAttribute("aria-label")).toBe("Accent: #ff0000");
    });

    it("unparsable value: falls back to the default colour without touching the value", async () => {
      host.control.setValue("not a colour");
      await fixture.whenStable();
      expect(trigger()!.getAttribute("aria-label")).toBe("Accent: #ff0000");
      expect(host.control.value).toBe("not a colour");
    });

    it("disabled while open: closes the panel", async () => {
      await open();
      host.control.disable();
      await fixture.whenStable();

      expect(panel()).toBeNull();
    });

    it("disabled: takes the trigger out of the tab order", async () => {
      host.control.disable();
      await fixture.whenStable();

      expect(trigger()!.disabled).toBe(true);
      expect(trigger()!.tabIndex).toBe(-1);
    });
  });

  describe("show()", () => {
    it("disabled control: keeps the panel closed", async () => {
      host.control.disable();
      await fixture.whenStable();

      // A click never reaches a disabled button, so only the public API exercises the guard.
      const component: ColorPickerComponent = fixture.debugElement.query(By.directive(ColorPickerComponent)).componentInstance;

      component.show();
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });

    it("popup: makes the panel focusable, so a press on its padding keeps the focus inside the component", async () => {
      await open();

      expect(panel()!.getAttribute("tabindex")).toBe("-1");

      panel()!.focus();
      await fixture.whenStable();

      expect(document.activeElement).toBe(panel());
      expect(host.control.touched).toBe(false);
    });
  });

  describe("click", () => {
    beforeEach(async () => {
      await open();
    });

    it("on the trigger: opens a dialog panel focused on the current colour with the handle on it and emits (openedChange)", () => {
      const handle: HTMLElement = fixture.nativeElement.querySelector(".cube-color-picker__color-handle");

      expect(panel()).not.toBeNull();
      expect(panel()!.getAttribute("role")).toBe("dialog");
      expect(trigger()!.getAttribute("aria-expanded")).toBe("true");
      expect(document.activeElement).toBe(colorArea());
      expect(hueBar().getAttribute("role")).toBe("slider");
      expect(hueBar().getAttribute("aria-valuenow")).toBe("210");
      expect(colorArea().getAttribute("role")).toBe("slider");
      expect(colorArea().getAttribute("aria-valuenow")).toBe("57");
      expect(colorArea().getAttribute("aria-valuetext")).toBe("Saturation 57%, brightness 24%");
      expect(handle.style.left).toBe("57%");
      expect(handle.style.top).toBe("76%");
      expect(host.lastOpened).toBe(true);
    });
  });

  describe("pointerdown", () => {
    it("outside the component: closes the panel", async () => {
      await open();
      document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });
  });

  describe("focusout", () => {
    beforeEach(async () => {
      await open();
      fixture.nativeElement.querySelector("cube-color-picker").dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: null }));
      await fixture.whenStable();
    });

    it("leaving the component: closes the panel with the control touched", () => {
      expect(panel()).toBeNull();
      expect(host.control.touched).toBe(true);
    });
  });

  describe("focus", () => {
    it("on the read-only value field: selects the value without closing the panel", async () => {
      await open();
      const field: HTMLInputElement = fixture.nativeElement.querySelector(".cube-color-picker__value");

      expect(field.readOnly).toBe(true);

      field.focus();
      await fixture.whenStable();
      expect(panel()).not.toBeNull();
      expect(field.selectionEnd! - field.selectionStart!).toBe(field.value.length);
    });
  });

  describe("mouseup", () => {
    let field: HTMLInputElement;

    beforeEach(async () => {
      await open();
      field = fixture.nativeElement.querySelector(".cube-color-picker__value");
    });

    it("click in the value field: selects the whole value again", () => {
      // A click collapses the selection on mouseup; the component re-selects everything unless a range was dragged.
      field.setSelectionRange(2, 2);
      field.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true }));
      expect(field.selectionEnd! - field.selectionStart!).toBe(field.value.length);
    });

    it("range dragged in the value field: keeps the range with the panel open", () => {
      field.setSelectionRange(1, 3);
      field.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true }));
      expect([field.selectionStart, field.selectionEnd]).toEqual([1, 3]);
      expect(panel()).not.toBeNull();
    });
  });

  describe("keydown", () => {
    it("Escape in the panel: closes it back onto the trigger and emits (openedChange)", async () => {
      await open();

      keydown(hueBar(), "Escape");
      await fixture.whenStable();
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(trigger());
      expect(host.lastOpened).toBe(false);
    });

    it("ArrowRight on the hue bar: moves the hue by one degree", async () => {
      await open();

      keydown(hueBar(), "ArrowRight");
      await fixture.whenStable();
      expect(hueBar().getAttribute("aria-valuenow")).toBe("211");
    });

    it("Home and End on the hue bar: jump to the ends of the range", async () => {
      await open();
      host.format.set("hsl");
      await fixture.whenStable();

      keydown(hueBar(), "Home");
      expect(host.control.value).toBe("hsl(0, 40%, 17%)");
      keydown(hueBar(), "End");
      await fixture.whenStable();
      expect(hueBar().getAttribute("aria-valuenow")).toBe("360");
      expect(host.control.value).toBe("hsl(0, 40%, 17%)");
    });

    it("Shift on the hue bar: steps by 10 on arrow and page keys", async () => {
      await open();
      const hue = (): string | null => hueBar().getAttribute("aria-valuenow");

      keydown(hueBar(), "ArrowRight", true);
      keydown(hueBar(), "ArrowUp", true);
      await fixture.whenStable();
      expect(hue()).toBe("230");

      keydown(hueBar(), "ArrowDown");
      await fixture.whenStable();
      expect(hue()).toBe("229");

      keydown(hueBar(), "PageUp", true);
      await fixture.whenStable();
      expect(hue()).toBe("239");
      keydown(hueBar(), "PageDown", true);
      keydown(hueBar(), "PageDown");
      await fixture.whenStable();
      expect(hue()).toBe("219");
    });

    it("ArrowLeft on the square: lowers the saturation", async () => {
      host.control.setValue("#ff0000");
      await open();

      keydown(colorArea(), "ArrowLeft");
      await fixture.whenStable();
      expect(colorArea().getAttribute("aria-valuenow")).toBe("99");
      expect(host.control.value).toBe("#ff0303");
    });

    it("up and down keys on the square: move the brightness", async () => {
      host.control.setValue("#ff0000");
      await open();

      keydown(colorArea(), "ArrowLeft");
      await fixture.whenStable();

      keydown(colorArea(), "ArrowDown");
      await fixture.whenStable();
      expect(colorArea().getAttribute("aria-valuetext")).toBe("Saturation 99%, brightness 99%");
      keydown(colorArea(), "PageDown");
      await fixture.whenStable();
      expect(colorArea().getAttribute("aria-valuetext")).toBe("Saturation 99%, brightness 89%");
      keydown(colorArea(), "PageUp");
      keydown(colorArea(), "ArrowUp");
      await fixture.whenStable();
      expect(colorArea().getAttribute("aria-valuetext")).toBe("Saturation 99%, brightness 100%");
    });

    it("Home on the square: removes the saturation without losing the hue", async () => {
      host.control.setValue("#ff0000");
      await open();

      keydown(hueBar(), "PageUp");
      keydown(colorArea(), "Home");
      await fixture.whenStable();
      expect(host.control.value).toBe("#ffffff");
      // The hue survives a fully desaturated colour, which the string value cannot express.
      expect(hueBar().getAttribute("aria-valuenow")).toBe("10");
    });

    it("End on the square: restores the full saturation", async () => {
      host.control.setValue("#ff0000");
      await open();

      keydown(hueBar(), "PageUp");
      keydown(colorArea(), "Home");
      await fixture.whenStable();
      keydown(colorArea(), "End");
      expect(host.control.value).toBe("#ff2a00");
    });

    it("Shift on the square: steps by 10 on arrow and page keys", async () => {
      host.control.setValue("#808080");
      host.format.set("hsl");
      await open();
      await fixture.whenStable();
      const valueText = (): string | null => colorArea().getAttribute("aria-valuetext");

      keydown(colorArea(), "End");
      await fixture.whenStable();
      expect(valueText()).toBe("Saturation 100%, brightness 50%");

      keydown(colorArea(), "ArrowLeft", true);
      keydown(colorArea(), "ArrowUp", true);
      await fixture.whenStable();
      expect(valueText()).toBe("Saturation 90%, brightness 60%");

      keydown(colorArea(), "ArrowRight", true);
      keydown(colorArea(), "ArrowDown", true);
      await fixture.whenStable();
      expect(valueText()).toBe("Saturation 100%, brightness 50%");

      keydown(colorArea(), "PageUp", true);
      await fixture.whenStable();
      expect(valueText()).toBe("Saturation 100%, brightness 60%");
      keydown(colorArea(), "PageDown", true);
      await fixture.whenStable();
      expect(valueText()).toBe("Saturation 100%, brightness 50%");
    });

    it("arrow key after a fractional drag: moves from the rounded panel state", async () => {
      host.control.setValue("#ff0000");
      await open();
      mockRect(hueBar(), 360, 10);
      mockRect(colorArea(), 100, 100);

      pointer(hueBar(), "pointerdown", 100.4);
      pointer(hueBar(), "pointerup", 100.4);
      keydown(hueBar(), "ArrowRight");
      expect(host.control.value).toBe(formatColor(hsvToRgb({ h: 101, s: 100, v: 100 }), "hex"));

      pointer(colorArea(), "pointerdown", 50.4, 0);
      pointer(colorArea(), "pointerup", 50.4, 0);
      keydown(colorArea(), "ArrowRight");
      expect(host.control.value).toBe(formatColor(hsvToRgb({ h: 101, s: 51, v: 100 }), "hex"));
    });

    it("slider key, also at the ends of the range: cancels the default action", async () => {
      host.control.setValue("#ff0000");
      await open();

      expect(pressed(hueBar(), "Home")).toBe(true);
      expect(pressed(hueBar(), "ArrowLeft")).toBe(true);
      expect(pressed(hueBar(), "ArrowDown")).toBe(true);
      expect(pressed(hueBar(), "PageDown")).toBe(true);
      await fixture.whenStable();
      expect(hueBar().getAttribute("aria-valuenow")).toBe("0");

      expect(pressed(hueBar(), "End")).toBe(true);
      expect(pressed(hueBar(), "ArrowRight")).toBe(true);
      expect(pressed(hueBar(), "ArrowUp")).toBe(true);
      expect(pressed(hueBar(), "PageUp")).toBe(true);
      await fixture.whenStable();
      expect(hueBar().getAttribute("aria-valuenow")).toBe("360");

      for (const key of ["End", "ArrowRight", "ArrowUp", "PageUp"]) {
        expect(pressed(colorArea(), key)).toBe(true);
      }

      await fixture.whenStable();
      expect(colorArea().getAttribute("aria-valuetext")).toBe("Saturation 100%, brightness 100%");

      for (const key of ["Home", "ArrowLeft", "ArrowDown", "PageDown"]) {
        expect(pressed(colorArea(), key)).toBe(true);
      }
    });

    it("any other key: leaves it to the browser", async () => {
      await open();

      for (const key of ["Enter", " ", "Tab", "a"]) {
        expect(pressed(hueBar(), key)).toBe(false);
        expect(pressed(colorArea(), key)).toBe(false);
      }
    });

    it("disabled: leaves the key to the browser", async () => {
      host.inline.set(true);
      host.control.disable();
      await fixture.whenStable();
      expect(pressed(hueBar(), "ArrowRight")).toBe(false);
      expect(pressed(colorArea(), "ArrowRight")).toBe(false);
    });
  });

  describe("pointer drag", () => {
    beforeEach(async () => {
      await open();
      mockRect(hueBar(), 360, 10);
      mockRect(colorArea(), 100, 100);
    });

    it("press on the hue bar: jumps to the pointer", () => {
      pointer(hueBar(), "pointerdown", 180);
      expect(hueBar().setPointerCapture).toHaveBeenCalledWith(1);
      expect(hueOf(host.control.value)).toBe(180);
    });

    it("move on the hue bar: follows the pointer", () => {
      pointer(hueBar(), "pointerdown", 180);
      pointer(hueBar(), "pointermove", 90);
      expect(hueOf(host.control.value)).toBe(90);
    });

    it("release on the hue bar: marks the control touched", async () => {
      pointer(hueBar(), "pointerdown", 180);
      pointer(hueBar(), "pointerup", 90);
      await fixture.whenStable();
      expect(host.control.touched).toBe(true);
    });

    it("move after the release on the hue bar: keeps the value", async () => {
      pointer(hueBar(), "pointerdown", 180);
      pointer(hueBar(), "pointermove", 90);
      pointer(hueBar(), "pointerup", 90);
      await fixture.whenStable();
      pointer(hueBar(), "pointermove", 300);
      expect(hueOf(host.control.value)).toBe(90);
    });

    it("press on the square: jumps to the pointer", () => {
      pointer(hueBar(), "pointerdown", 90);
      pointer(hueBar(), "pointerup", 90);

      pointer(colorArea(), "pointerdown", 100, 0);
      expect(colorArea().setPointerCapture).toHaveBeenCalledWith(1);
      expect(host.control.value).toBe("#80ff00");
    });

    it("move on the square: follows the pointer up to the limits", () => {
      pointer(hueBar(), "pointerdown", 90);
      pointer(hueBar(), "pointerup", 90);

      pointer(colorArea(), "pointerdown", 100, 0);
      pointer(colorArea(), "pointermove", 500, -50);
      expect(host.control.value).toBe("#80ff00");
      pointer(colorArea(), "pointermove", 0, 100);
      expect(host.control.value).toBe("#000000");
    });

    it("release on the square: ends the drag", async () => {
      const picker: HTMLElement = fixture.nativeElement.querySelector("cube-color-picker");

      pointer(colorArea(), "pointerdown", 100, 0);
      await fixture.whenStable();
      expect(picker.classList).toContain("cube-color-picker--dragging");

      pointer(colorArea(), "pointerup", 0, 100);
      await fixture.whenStable();
      expect(picker.classList).not.toContain("cube-color-picker--dragging");
    });
  });
});

describe("ColorPickerComponent autofocus", () => {
  describe("[autofocus]", () => {
    it("true: focuses the trigger once rendered", async () => {
      await TestBed.configureTestingModule({ imports: [AutofocusHostComponent] }).compileComponents();
      const fixture = TestBed.createComponent(AutofocusHostComponent);

      await fixture.whenStable();

      expect(document.activeElement).toBe(fixture.nativeElement.querySelector(".cube-color-picker__trigger"));
    });
  });
});
