import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { SliderComponent } from "./slider.component";
import { SliderValue } from "./slider.types";

@Component({
  imports: [SliderComponent, ReactiveFormsModule],
  template: `<cube-slider
    [min]="0"
    [max]="100"
    [step]="step()"
    [range]="range()"
    ariaLabel="Volume"
    [ariaLabelledBy]="labelledBy()"
    [formControl]="control"
    (slideEnd)="lastSlideEnd = $event" />`,
})
class HostComponent {
  public readonly control = new FormControl<SliderValue>(20, { nonNullable: true, validators: [Validators.max(90)] });
  public readonly step = signal<number>(1);
  public readonly range = signal<boolean>(false);
  public readonly labelledBy = signal<string>("");
  public lastSlideEnd: SliderValue | null = null;
}

describe("SliderComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const track = (): HTMLElement => fixture.nativeElement.querySelector(".cube-slider__track");
  const handles = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-slider__handle"));
  const keydown = (handle: HTMLElement, key: string): void => {
    handle.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  };
  /** Presses a key and reports whether its default action was cancelled. */
  const pressed = (handle: HTMLElement, key: string): boolean => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });

    handle.dispatchEvent(event);

    return event.defaultPrevented;
  };
  const pointer = (type: string, clientX: number, target: HTMLElement = track()): void => {
    // jsdom has no PointerEvent; a MouseEvent with a pointerId carries everything the component reads.
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY: 5, button: 0 });

    Object.defineProperty(event, "pointerId", { value: 1 });
    target.dispatchEvent(event);

    // jsdom has no pointer capture: the browser fires this itself right after the release.
    if (type === "pointerup")
      target.dispatchEvent(new Event("lostpointercapture"));
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();

    const element = track();

    element.getBoundingClientRect = (): DOMRect => ({ left: 0, right: 200, top: 0, bottom: 10, width: 200, height: 10, x: 0, y: 0, toJSON: () => ({}) });
    element.setPointerCapture = jest.fn();
  });

  describe("form control", () => {
    it("by default: exposes one handle with slider semantics", () => {
      const [handle] = handles();

      expect(handles().length).toBe(1);
      expect(handle.getAttribute("role")).toBe("slider");
      expect(handle.getAttribute("aria-label")).toBe("Volume");
      expect(handle.getAttribute("aria-valuemin")).toBe("0");
      expect(handle.getAttribute("aria-valuemax")).toBe("100");
      expect(handle.getAttribute("aria-valuenow")).toBe("20");
      expect(handle.getAttribute("aria-orientation")).toBe("horizontal");
    });

    it("value set from outside: positions the handle", async () => {
      const [handle] = handles();

      expect(handle.style.left).toBe("20%");

      host.control.setValue(75);
      await fixture.whenStable();
      expect(handle.style.left).toBe("75%");
    });

    it("touched and invalid: marks the host invalid", async () => {
      const hostElement: HTMLElement = fixture.nativeElement.querySelector("cube-slider");

      host.control.setValue(95);
      await fixture.whenStable();
      expect(hostElement.classList).not.toContain("cube-slider--invalid");

      handles()[0].dispatchEvent(new Event("blur"));
      await fixture.whenStable();
      expect(host.control.touched).toBe(true);
      expect(hostElement.classList).toContain("cube-slider--invalid");
      expect(handles()[0].getAttribute("aria-invalid")).toBe("true");
    });

    it("disabled: takes the handle out of the tab order", async () => {
      host.control.disable();
      await fixture.whenStable();

      const [handle] = handles();

      expect(handle.getAttribute("tabindex")).toBe("-1");
      expect(handle.getAttribute("aria-disabled")).toBe("true");
    });

    it("disabled: ignores keyboard and pointer", async () => {
      host.control.disable();
      await fixture.whenStable();

      keydown(handles()[0], "ArrowRight");
      pointer("pointerdown", 100);
      expect(host.control.value).toBe(20);
    });
  });

  describe("keydown", () => {
    it("step of 1: moves by the distance of the key up to the limits", () => {
      const [handle] = handles();

      keydown(handle, "ArrowRight");
      expect(host.control.value).toBe(21);
      keydown(handle, "ArrowLeft");
      keydown(handle, "ArrowDown");
      expect(host.control.value).toBe(19);
      keydown(handle, "PageUp");
      expect(host.control.value).toBe(29);
      keydown(handle, "PageDown");
      expect(host.control.value).toBe(19);
      keydown(handle, "End");
      expect(host.control.value).toBe(100);
      keydown(handle, "ArrowUp");
      expect(host.control.value).toBe(100);
      keydown(handle, "Home");
      expect(host.control.value).toBe(0);
    });

    it("fractional step: snaps to the step", async () => {
      host.step.set(0.1);
      host.control.setValue(0.2);
      await fixture.whenStable();
      keydown(handles()[0], "ArrowRight");
      expect(host.control.value).toBe(0.3);
    });

    it("step of 0: falls back to a unit step", async () => {
      const [handle] = handles();

      // A step of 0 means "continuous"; the keyboard falls back to a unit step.
      host.step.set(0);
      host.control.setValue(50);
      await fixture.whenStable();
      keydown(handle, "PageUp");
      expect(host.control.value).toBe(60);
      keydown(handle, "ArrowRight");
      expect(host.control.value).toBe(61);
    });

    it("ArrowLeft from a max that is no multiple of the step: moves to the last step below it", async () => {
      host.step.set(30);
      host.control.setValue(100);
      await fixture.whenStable();

      keydown(handles()[0], "ArrowLeft");
      await fixture.whenStable();

      expect(host.control.value).toBe(90);
    });

    it("max that is no multiple of the step: still reaches the max", async () => {
      host.step.set(30);
      await fixture.whenStable();

      keydown(handles()[0], "End");
      await fixture.whenStable();
      expect(host.control.value).toBe(100);

      keydown(handles()[0], "End");
      await fixture.whenStable();
      expect(host.control.value).toBe(100);

      host.control.setValue(90);
      await fixture.whenStable();

      keydown(handles()[0], "ArrowRight");
      expect(host.control.value).toBe(100);
    });

    it("slider key: cancels the default action", () => {
      const [handle] = handles();
      const keys = ["ArrowRight", "ArrowUp", "ArrowLeft", "ArrowDown", "PageUp", "PageDown", "Home", "End"];

      for (const key of keys) {
        expect(pressed(handle, key)).toBe(true);
      }
    });

    it("slider key at the end of the range: cancels the default action without changing the value", async () => {
      const [handle] = handles();

      host.control.setValue(100);
      await fixture.whenStable();

      for (const key of ["ArrowRight", "ArrowUp", "PageUp", "End"]) {
        expect(pressed(handle, key)).toBe(true);
        expect(host.control.value).toBe(100);
      }

      host.control.setValue(0);
      await fixture.whenStable();

      for (const key of ["ArrowLeft", "ArrowDown", "PageDown", "Home"]) {
        expect(pressed(handle, key)).toBe(true);
        expect(host.control.value).toBe(0);
      }
    });

    it("any other key: leaves it to the browser", () => {
      const [handle] = handles();

      for (const key of ["Enter", " ", "Tab", "a"]) {
        expect(pressed(handle, key)).toBe(false);
      }
    });

    it("disabled: leaves the key to the browser", async () => {
      const [handle] = handles();

      host.control.disable();
      await fixture.whenStable();
      expect(pressed(handle, "ArrowRight")).toBe(false);
    });
  });

  describe("pointer drag", () => {
    it("control disabled during a drag: stops following the pointer", async () => {
      pointer("pointerdown", 100);
      host.control.disable();
      await fixture.whenStable();

      pointer("pointermove", 160);

      expect(host.control.value).toBe(50);
      pointer("pointerup", 160);
    });

    it("press on the track: jumps to the pointer", () => {
      pointer("pointerdown", 100);
      expect(host.control.value).toBe(50);
      expect(track().setPointerCapture).toHaveBeenCalledWith(1);
    });

    it("move during a drag: follows the pointer up to the limit", () => {
      pointer("pointerdown", 100);

      pointer("pointermove", 150);
      expect(host.control.value).toBe(75);

      pointer("pointermove", 500);
      expect(host.control.value).toBe(100);
    });

    it("release: marks the control touched", async () => {
      pointer("pointerdown", 100);
      pointer("pointerup", 100);
      await fixture.whenStable();
      expect(host.control.touched).toBe(true);
    });

    it("move after the release: keeps the value", async () => {
      pointer("pointerdown", 100);
      pointer("pointermove", 500);
      pointer("pointerup", 500);
      await fixture.whenStable();

      pointer("pointermove", 20);
      expect(host.control.value).toBe(100);
    });
  });

  describe("(slideEnd)", () => {
    it("release: emits the final value", async () => {
      pointer("pointerdown", 100);
      pointer("pointermove", 500);
      pointer("pointerup", 500);
      await fixture.whenStable();
      expect(host.lastSlideEnd).toBe(100);
    });
  });

  describe("[ariaLabelledBy]", () => {
    it("single handle: labels it with the given ids", async () => {
      host.labelledBy.set("price");
      await fixture.whenStable();
      expect(handles()[0].getAttribute("aria-labelledby")).toBe("price");
    });

    it("two handles: adds the own start or end label of each handle to the given ids", async () => {
      host.range.set(true);
      host.control.setValue([20, 60]);
      host.labelledBy.set("price");
      await fixture.whenStable();

      const [start, end] = handles();

      expect(start.id).not.toBe(end.id);
      expect(start.getAttribute("aria-labelledby")).toBe(`price ${start.id}`);
      expect(end.getAttribute("aria-labelledby")).toBe(`price ${end.id}`);
      expect(start.getAttribute("aria-label")).toBe("start");
      expect(end.getAttribute("aria-label")).toBe("end");
    });
  });

  describe("[range]", () => {
    beforeEach(async () => {
      host.range.set(true);
      host.control.setValue([20, 60]);
      await fixture.whenStable();
    });

    it("by default: labels two handles limited by each other", () => {
      const [start, end] = handles();

      expect(handles().length).toBe(2);
      expect(start.getAttribute("aria-label")).toBe("Volume start");
      expect(end.getAttribute("aria-valuemin")).toBe("20");
      expect(start.getAttribute("aria-valuemax")).toBe("60");
    });

    it("keyboard: stops a handle at the other handle", () => {
      const [start, end] = handles();

      keydown(start, "End");
      expect(host.control.value).toEqual([60, 60]);

      keydown(end, "Home");
      expect(host.control.value).toEqual([60, 60]);

      keydown(end, "ArrowRight");
      expect(host.control.value).toEqual([60, 61]);
    });

    it("pointer drag: stops the nearest handle at the other handle", async () => {
      host.control.setValue([60, 61]);
      await fixture.whenStable();

      // Pressing near the start handle grabs it; dragging past the end handle stops at it.
      pointer("pointerdown", 100);
      expect(host.control.value).toEqual([50, 61]);
      pointer("pointermove", 180);
      expect(host.control.value).toEqual([61, 61]);
      pointer("pointerup", 180);
    });

    it("press on two handles at the maximum, then a move to the left: moves the start handle", async () => {
      host.control.setValue([100, 100]);
      await fixture.whenStable();

      pointer("pointerdown", 200, handles()[1]);
      expect(host.control.value).toEqual([100, 100]);

      pointer("pointermove", 120);
      expect(host.control.value).toEqual([60, 100]);
      pointer("pointerup", 120);
    });

    it("press on the track left of two handles at the same value: moves the start handle there", async () => {
      host.control.setValue([60, 60]);
      await fixture.whenStable();

      pointer("pointerdown", 40);

      expect(host.control.value).toEqual([20, 60]);
      pointer("pointerup", 40);
    });

    it("press on two handles at the same value, then a move to the right: moves the end handle", async () => {
      host.control.setValue([60, 60]);
      await fixture.whenStable();

      pointer("pointerdown", 120, handles()[0]);
      pointer("pointermove", 160);

      expect(host.control.value).toEqual([60, 80]);
      pointer("pointerup", 160);
    });
  });
});
