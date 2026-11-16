import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { KnobComponent } from "./knob.component";

@Component({
  imports: [KnobComponent, ReactiveFormsModule],
  template: `<cube-knob
    [min]="0"
    [max]="100"
    [step]="step()"
    [readonly]="readonly()"
    [diameter]="diameter()"
    [valueTemplate]="template"
    ariaLabel="Gain"
    [formControl]="control" />`,
})
class HostComponent {
  public readonly control = new FormControl<number>(30, { nonNullable: true, validators: [Validators.max(80)] });
  public readonly diameter = signal<number>(100);
  public readonly step = signal<number>(1);
  public readonly readonly = signal<boolean>(false);
  public readonly template = (value: number): string => `${value}%`;
}

describe("KnobComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let dial: SVGSVGElement;

  const keydown = (key: string): void => {
    dial.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  };
  /** Presses a key and reports whether its default action was cancelled. */
  const pressed = (key: string): boolean => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });

    dial.dispatchEvent(event);

    return event.defaultPrevented;
  };
  const pointer = (type: string, clientX: number, clientY: number): void => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY, button: 0 });

    Object.defineProperty(event, "pointerId", { value: 1 });
    dial.dispatchEvent(event);

    // jsdom has no pointer capture: the browser fires this itself right after the release.
    if (type === "pointerup")
      dial.dispatchEvent(new Event("lostpointercapture"));
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    dial = fixture.nativeElement.querySelector(".cube-knob__dial");
    dial.getBoundingClientRect = (): DOMRect => ({ left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100, x: 0, y: 0, toJSON: () => ({}) });
    dial.setPointerCapture = jest.fn();
  });

  describe("form control", () => {
    it("by default: exposes slider semantics and draws the range arc", () => {
      const rangePath: string = fixture.nativeElement.querySelector(".cube-knob__range").getAttribute("d");

      expect(dial.getAttribute("role")).toBe("slider");
      expect(dial.getAttribute("aria-label")).toBe("Gain");
      expect(dial.getAttribute("aria-valuenow")).toBe("30");
      expect(rangePath).toBe("M 30 84.641 A 40 40 0 1 1 70 84.641");
    });

    it("value set from outside: updates the announced and the displayed value", async () => {
      host.control.setValue(80);
      await fixture.whenStable();
      expect(dial.getAttribute("aria-valuenow")).toBe("80");
      expect(fixture.nativeElement.querySelector(".cube-knob__text").textContent).toBe("80%");
    });

    it("value set from outside: grows the value arc", async () => {
      const valuePath = (): string => fixture.nativeElement.querySelector(".cube-knob__value").getAttribute("d");

      host.control.setValue(0);
      await fixture.whenStable();
      expect(valuePath()).toBe("M 30 84.641 A 40 40 0 0 1 30 84.641");

      host.control.setValue(100);
      await fixture.whenStable();
      expect(valuePath()).toBe("M 30 84.641 A 40 40 0 1 1 70 84.641");
    });

    it("touched and invalid: marks the host invalid", async () => {
      const hostElement: HTMLElement = fixture.nativeElement.querySelector("cube-knob");

      host.control.setValue(90);
      await fixture.whenStable();
      expect(hostElement.classList).not.toContain("cube-knob--invalid");

      dial.dispatchEvent(new Event("blur"));
      await fixture.whenStable();
      expect(host.control.touched).toBe(true);
      expect(hostElement.classList).toContain("cube-knob--invalid");
      expect(dial.getAttribute("aria-invalid")).toBe("true");
    });

    it("disabled: takes the dial out of the tab order", async () => {
      host.control.disable();
      await fixture.whenStable();
      expect(dial.getAttribute("tabindex")).toBe("-1");
    });
  });

  describe("[valueTemplate]", () => {
    it("set: formats the announced and the displayed value", () => {
      expect(dial.getAttribute("aria-valuetext")).toBe("30%");
      expect(fixture.nativeElement.querySelector(".cube-knob__text").textContent).toBe("30%");
    });
  });

  describe("keydown", () => {
    it("step of 1: moves by the distance of the key up to the limits", () => {
      keydown("ArrowUp");
      keydown("ArrowRight");
      expect(host.control.value).toBe(32);
      keydown("ArrowDown");
      keydown("ArrowLeft");
      expect(host.control.value).toBe(30);
      keydown("PageUp");
      expect(host.control.value).toBe(40);
      keydown("PageDown");
      expect(host.control.value).toBe(30);
      keydown("End");
      expect(host.control.value).toBe(100);
      keydown("ArrowUp");
      expect(host.control.value).toBe(100);
      keydown("Home");
      expect(host.control.value).toBe(0);
    });

    it("step of 0: falls back to a unit step", async () => {
      host.step.set(0);
      await fixture.whenStable();
      keydown("ArrowUp");
      expect(host.control.value).toBe(31);
      keydown("PageDown");
      expect(host.control.value).toBe(21);
    });

    it("max that is no multiple of the step: still reaches the max", async () => {
      host.step.set(30);
      host.control.setValue(90);
      await fixture.whenStable();

      keydown("ArrowUp");
      expect(host.control.value).toBe(100);
    });

    it("slider key: cancels the default action", () => {
      for (const key of ["ArrowRight", "ArrowUp", "ArrowLeft", "ArrowDown", "PageUp", "PageDown", "Home", "End"]) {
        expect(pressed(key)).toBe(true);
      }
    });

    it("slider key at the end of the range: cancels the default action without changing the value", async () => {
      host.control.setValue(100);
      await fixture.whenStable();

      for (const key of ["ArrowRight", "ArrowUp", "PageUp", "End"]) {
        expect(pressed(key)).toBe(true);
        expect(host.control.value).toBe(100);
      }

      host.control.setValue(0);
      await fixture.whenStable();

      for (const key of ["ArrowLeft", "ArrowDown", "PageDown", "Home"]) {
        expect(pressed(key)).toBe(true);
        expect(host.control.value).toBe(0);
      }
    });

    it("any other key: leaves it to the browser", () => {
      for (const key of ["Enter", " ", "Tab", "a"]) {
        expect(pressed(key)).toBe(false);
      }
    });

    it("readonly: leaves the key to the browser", async () => {
      host.readonly.set(true);
      await fixture.whenStable();
      expect(pressed("ArrowUp")).toBe(false);
    });

    it("disabled: ignores the key and leaves it to the browser", async () => {
      host.control.disable();
      await fixture.whenStable();
      expect(pressed("ArrowUp")).toBe(false);
      expect(host.control.value).toBe(30);
    });
  });

  describe("pointer drag", () => {
    it("control disabled during a drag: stops following the pointer", async () => {
      pointer("pointerdown", 50, 0);
      host.control.disable();
      await fixture.whenStable();

      pointer("pointermove", 100, 50);

      expect(host.control.value).toBe(50);
    });

    it("press: jumps to the pointer", () => {
      // Top centre is the middle of the 300° sweep.
      pointer("pointerdown", 50, 0);
      expect(host.control.value).toBe(50);
      expect(dial.setPointerCapture).toHaveBeenCalledWith(1);
    });

    it("move during a drag: maps the position on the sweep to the value", () => {
      pointer("pointerdown", 50, 0);

      // Far right (3 o'clock) is 80% of the sweep; far left is 20%.
      pointer("pointermove", 100, 50);
      expect(host.control.value).toBe(80);
      pointer("pointermove", 0, 50);
      expect(host.control.value).toBe(20);
    });

    it("move into the gap at the bottom: snaps to the nearer end", () => {
      pointer("pointerdown", 50, 0);

      // The gap at the bottom snaps to the nearer end.
      pointer("pointermove", 40, 100);
      expect(host.control.value).toBe(0);
      pointer("pointermove", 60, 100);
      expect(host.control.value).toBe(100);
    });

    it("release: marks the control touched", async () => {
      pointer("pointerdown", 50, 0);
      pointer("pointerup", 50, 0);
      await fixture.whenStable();
      expect(host.control.touched).toBe(true);
    });

    it("move after the release: keeps the value", async () => {
      pointer("pointerdown", 50, 0);
      pointer("pointermove", 60, 100);
      pointer("pointerup", 60, 100);
      await fixture.whenStable();

      pointer("pointermove", 50, 0);
      expect(host.control.value).toBe(100);
    });
  });

  describe("[diameter]", () => {
    it("changed: sizes the dial", async () => {
      expect(dial.getAttribute("width")).toBe("100");
      host.diameter.set(160);
      await fixture.whenStable();
      expect(dial.getAttribute("width")).toBe("160");
      expect(dial.getAttribute("height")).toBe("160");
    });
  });

  describe("[readonly]", () => {
    beforeEach(async () => {
      host.readonly.set(true);
      await fixture.whenStable();
    });

    it("set: exposes aria-readonly", () => {
      expect(dial.getAttribute("aria-readonly")).toBe("true");
    });

    it("set: ignores keyboard and pointer", () => {
      keydown("ArrowUp");
      pointer("pointerdown", 50, 0);
      expect(host.control.value).toBe(30);
    });
  });
});
