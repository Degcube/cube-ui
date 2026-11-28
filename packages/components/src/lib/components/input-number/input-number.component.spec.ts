import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { LocaleService } from "../../services/locale.service";
import { InputNumberComponent } from "./input-number.component";
import { InputNumberRoundingMode } from "./number-format";

@Component({
  imports: [InputNumberComponent, ReactiveFormsModule],
  template: `<cube-input-number
      label="Amount"
      name="amount"
      [locale]="locale()"
      [min]="min()"
      [max]="100"
      [step]="step()"
      [showButtons]="true"
      [clearable]="true"
      [mode]="mode()"
      [format]="format()"
      [allowEmpty]="allowEmpty()"
      [readonly]="readonly()"
      [disabled]="disabled()"
      [prefix]="prefix()"
      [suffix]="suffix()"
      [maxFractionDigits]="maxFractionDigits()"
      [roundingMode]="roundingMode()"
      [size]="size()"
      [variant]="variant()"
      [maxlength]="maxlength()"
      currency="EUR"
      [formControl]="control" />
    <label for="external">External</label>
    <cube-input-number id="bare" inputId="external" ariaLabel="Bare number" ariaDescribedBy="help" [required]="true" [autofocus]="true" />`,
})
class HostComponent {
  public readonly control = new FormControl<number | null>(null, { validators: [Validators.required] });
  public readonly min = signal<number | null>(0);
  public readonly locale = signal<string | null>("en-US");
  public readonly step = signal<number>(1);
  public readonly mode = signal<"decimal" | "currency">("decimal");
  public readonly format = signal<boolean>(true);
  public readonly allowEmpty = signal<boolean>(true);
  public readonly readonly = signal<boolean>(false);
  public readonly disabled = signal<boolean>(false);
  public readonly prefix = signal<string>("");
  public readonly suffix = signal<string>("");
  public readonly maxFractionDigits = signal<number | null>(null);
  public readonly roundingMode = signal<InputNumberRoundingMode>("round");
  public readonly size = signal<CubeSize>("md");
  public readonly variant = signal<CubeVariant>("outlined");
  public readonly maxlength = signal<number | null>(null);
}

describe("InputNumberComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let hostElement: HTMLElement;
  let input: HTMLInputElement;

  const type = (text: string): void => {
    input.value = text;
    input.dispatchEvent(new Event("input"));
  };
  const keydown = (key: string): boolean => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });

    input.dispatchEvent(event);

    return event.defaultPrevented;
  };
  const blur = async (): Promise<void> => {
    input.dispatchEvent(new Event("blur"));
    await fixture.whenStable();
  };
  const button = (kind: "increment" | "decrement"): HTMLButtonElement => hostElement.querySelector(`.cube-input-number__button--${kind}`) as HTMLButtonElement;
  const clearButton = (): HTMLButtonElement | null => hostElement.querySelector(".cube-input-number__clear");

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    hostElement = fixture.nativeElement.querySelector("cube-input-number");
    input = hostElement.querySelector("input") as HTMLInputElement;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe("form control", () => {
    it("by default: renders a labelled spinbutton with its range", () => {
      const label: HTMLLabelElement = hostElement.querySelector("label") as HTMLLabelElement;

      expect(label.getAttribute("for")).toBe(input.id);
      expect(input.id).toMatch(/^cube-input-number-\d+$/);
      expect(input.name).toBe("amount");
      expect(input.classList).toContain("cube-input-number__field");
      expect(input.getAttribute("role")).toBe("spinbutton");
      expect(input.getAttribute("aria-valuemin")).toBe("0");
      expect(input.getAttribute("aria-valuemax")).toBe("100");
      expect(input.getAttribute("aria-valuenow")).toBeNull();
    });

    it("value set from outside: shows it formatted", async () => {
      host.control.setValue(1234.5);
      await fixture.whenStable();
      expect(input.value).toBe("1,234.5");
      expect(input.getAttribute("aria-valuenow")).toBe("1234.5");
    });

    it("disabled: locks the field with its spin buttons", async () => {
      host.control.disable();
      await fixture.whenStable();

      expect(input.disabled).toBe(true);
      expect(hostElement.classList).toContain("cube-input-number--disabled");
      expect(button("increment").disabled).toBe(true);
      expect(button("decrement").disabled).toBe(true);
    });

    it("disabled: ignores the arrow keys", async () => {
      host.control.disable();
      await fixture.whenStable();

      keydown("ArrowUp");
      expect(host.control.value).toBeNull();
    });

    it("value written while the field has the focus: shows it, and leaving the field does not count as an edit", async () => {
      input.dispatchEvent(new Event("focus"));
      type("12");
      await fixture.whenStable();

      host.control.reset();
      await fixture.whenStable();

      expect(input.value).toBe("");

      host.control.setValue(-7);
      await fixture.whenStable();
      input.dispatchEvent(new Event("blur"));
      await fixture.whenStable();

      expect(host.control.value).toBe(-7);
    });
  });

  describe("[inputId]", () => {
    it("set: replaces the generated id", () => {
      const bare: HTMLInputElement = fixture.nativeElement.querySelector("#bare input");

      expect(bare.id).toBe("external");
    });
  });

  describe("[ariaDescribedBy], [required]", () => {
    it("set: reach the native field", () => {
      const bare: HTMLInputElement = fixture.nativeElement.querySelector("#bare input");

      expect(bare.getAttribute("aria-describedby")).toBe("help");
      expect(bare.required).toBe(true);
      expect(input.hasAttribute("aria-describedby")).toBe(false);
      expect(input.required).toBe(false);
    });
  });

  describe("[ariaLabel]", () => {
    it("set: names only its own field", () => {
      const bare: HTMLInputElement = fixture.nativeElement.querySelector("#bare input");

      expect(bare.getAttribute("aria-label")).toBe("Bare number");
      expect(input.getAttribute("aria-label")).toBeNull();
    });
  });

  describe("[autofocus]", () => {
    it("true: focuses the field", () => {
      const bare: HTMLInputElement = fixture.nativeElement.querySelector("#bare input");

      expect(document.activeElement).toBe(bare);
    });
  });

  describe("[size]", () => {
    it("sm: sets the size modifier", async () => {
      host.size.set("sm");
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-input-number--sm");
    });
  });

  describe("[variant]", () => {
    it("filled: sets the variant modifier", async () => {
      expect(hostElement.classList).not.toContain("cube-input-number--variant-filled");

      host.variant.set("filled");
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-input-number--variant-filled");
    });
  });

  describe("[maxlength]", () => {
    it("set: forwards the limit to the field", async () => {
      host.maxlength.set(6);
      await fixture.whenStable();

      expect(input.getAttribute("maxlength")).toBe("6");
    });
  });

  describe("[locale]", () => {
    beforeEach(() => {
      host.control.setValue(1234.5);
      host.maxFractionDigits.set(1);
    });

    it("de-DE: formats with its separators", async () => {
      host.locale.set("de-DE");
      await fixture.whenStable();
      expect(input.value).toBe("1.234,5");
    });

    // de-CH groups with an apostrophe, unlike the default of any machine these tests run on in English or German.
    it("null with a locale set through LocaleService: formats with that locale", async () => {
      const swiss = new Intl.NumberFormat("de-CH", { maximumFractionDigits: 1 }).format(1234.5);

      TestBed.inject(LocaleService).use("de-CH");
      host.locale.set(null);
      await fixture.whenStable();
      expect(input.value).toBe(swiss);
      expect(swiss).not.toBe(new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(1234.5));
    });

    it("own tag with a locale set through LocaleService: keeps its own", async () => {
      TestBed.inject(LocaleService).use("de-CH");
      await fixture.whenStable();
      expect(input.value).toBe("1,234.5");
    });
  });

  describe("[mode]", () => {
    it("currency: shows the value with the currency symbol", async () => {
      host.control.setValue(1234.5);
      host.mode.set("currency");
      await fixture.whenStable();
      expect(input.value).toBe("€1,234.50");
    });
  });

  describe("[format]", () => {
    beforeEach(async () => {
      host.format.set(false);
      host.control.setValue(1234.5);
      await fixture.whenStable();
    });

    it("false: shows the plain number", () => {
      expect(input.value).toBe("1234.5");
    });

    it("false: parses typed text as a plain number", () => {
      input.dispatchEvent(new Event("focus"));
      type("12.25");
      expect(host.control.value).toBe(12.25);
    });
  });

  describe("[prefix] and [suffix]", () => {
    beforeEach(async () => {
      host.prefix.set("~");
      host.suffix.set(" kg");
      host.control.setValue(5);
      await fixture.whenStable();
    });

    it("value set from outside: shows both around the number", () => {
      expect(input.value).toBe("~5 kg");
    });

    it("typed text with both: parses the number", () => {
      input.dispatchEvent(new Event("focus"));
      type("~12 kg");
      expect(host.control.value).toBe(12);
    });
  });

  describe("[roundingMode]", () => {
    it("floor: rounds down on commit", async () => {
      host.maxFractionDigits.set(2);
      host.roundingMode.set("floor");
      await fixture.whenStable();

      input.dispatchEvent(new Event("focus"));
      type("1.019");
      await blur();
      expect(host.control.value).toBe(1.01);
      expect(input.value).toBe("1.01");
    });
  });

  describe("[allowEmpty]", () => {
    beforeEach(async () => {
      host.allowEmpty.set(false);
      await fixture.whenStable();
    });

    it("false on an empty control: shows the fallback", () => {
      expect(input.value).toBe("0");
    });

    it("false with a min of 0: falls back to the min on blur", async () => {
      host.control.setValue(5);
      await fixture.whenStable();
      input.dispatchEvent(new Event("focus"));
      type("");
      expect(host.control.value).toBeNull();

      await blur();
      expect(host.control.value).toBe(0);
      expect(input.value).toBe("0");
    });

    it("false with a negative min: falls back to the min on blur", async () => {
      // Only a negative min tells the two fallbacks apart: clamping turns 0 into any positive min anyway.
      host.min.set(-5);
      host.control.setValue(5);
      await fixture.whenStable();
      input.dispatchEvent(new Event("focus"));
      type("");
      await blur();
      expect(host.control.value).toBe(-5);
      expect(input.value).toBe("-5");
    });

    it("false without a min: falls back to 0 on blur", async () => {
      host.min.set(null);
      host.control.setValue(5);
      await fixture.whenStable();
      input.dispatchEvent(new Event("focus"));
      type("");
      await blur();
      expect(host.control.value).toBe(0);
      expect(input.value).toBe("0");
    });

    it("false with an empty control: the first step starts at the number the field shows", async () => {
      host.allowEmpty.set(false);
      host.min.set(-5);
      await fixture.whenStable();

      expect(input.value).toBe("-5");

      input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
      await fixture.whenStable();

      expect(host.control.value).toBe(-4);
    });
  });

  describe("[readonly]", () => {
    beforeEach(async () => {
      host.readonly.set(true);
      host.control.setValue(5);
      await fixture.whenStable();
    });

    it("true: makes the field and its buttons read-only", () => {
      expect(input.readOnly).toBe(true);
      expect(button("increment").disabled).toBe(true);
      expect(clearButton()).toBeNull();
    });

    it("true: leaves the arrow keys to the browser", () => {
      expect(keydown("ArrowUp")).toBe(false);
      expect(host.control.value).toBe(5);
    });

    it("true with a value above the max: keeps it on blur", async () => {
      host.control.setValue(250);
      await fixture.whenStable();
      input.dispatchEvent(new Event("focus"));
      await blur();
      expect(host.control.value).toBe(250);
      expect(input.value).toBe("250");
    });

    it("true on an empty control without allowEmpty: stays empty on blur", async () => {
      host.allowEmpty.set(false);
      host.control.setValue(null);
      await fixture.whenStable();
      expect(input.value).toBe("");

      input.dispatchEvent(new Event("focus"));
      await blur();
      expect(host.control.value).toBeNull();
      expect(input.value).toBe("");
    });
  });

  describe("[disabled]", () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    it("true during a spin button hold: ends the repeat for good", async () => {
      button("increment").dispatchEvent(new Event("pointerdown", { bubbles: true, cancelable: true }));

      host.disabled.set(true);
      await jest.advanceTimersByTimeAsync(1000);
      host.disabled.set(false);
      await jest.advanceTimersByTimeAsync(1000);

      expect(host.control.value).toBe(1);
    });
  });

  describe("[clearable]", () => {
    it("empty control: hides the clear button", () => {
      expect(clearButton()).toBeNull();
    });

    it("control with a value: shows the clear button", async () => {
      host.control.setValue(7);
      await fixture.whenStable();
      const clear = clearButton() as HTMLButtonElement;

      expect(clear).not.toBeNull();
    });
  });

  describe("input", () => {
    it("number: updates the control", () => {
      input.dispatchEvent(new Event("focus"));
      type("42");
      expect(host.control.value).toBe(42);
    });

    it("trailing garbage: keeps the last number", () => {
      input.dispatchEvent(new Event("focus"));
      type("42");
      type("42x");
      expect(host.control.value).toBe(42);
    });

    it("number above the max: keeps it unclamped", async () => {
      input.dispatchEvent(new Event("focus"));
      type("250");
      await fixture.whenStable();
      expect(host.control.value).toBe(250);
      expect(input.getAttribute("aria-valuenow")).toBe("250");
      expect(input.value).toBe("250");
    });
  });

  describe("blur", () => {
    it("by default: marks the control touched and the host invalid", async () => {
      expect(hostElement.classList).not.toContain("cube-input-number--invalid");

      await blur();

      expect(host.control.touched).toBe(true);
      expect(hostElement.classList).toContain("cube-input-number--invalid");
      expect(input.getAttribute("aria-invalid")).toBe("true");
    });

    it("number above the max: clamps it", async () => {
      input.dispatchEvent(new Event("focus"));
      type("250");
      await blur();
      expect(host.control.value).toBe(100);
      expect(input.value).toBe("100");
    });

    it("text with a stray separator: re-formats the field", async () => {
      input.dispatchEvent(new Event("focus"));
      type("1,0");
      expect(host.control.value).toBe(10);
      await blur();
      expect(input.value).toBe("10");
    });

    it("value above the max from the form, no edit: keeps it and the pristine state", async () => {
      host.control.setValue(250);
      await fixture.whenStable();
      input.dispatchEvent(new Event("focus"));
      await blur();
      expect(host.control.value).toBe(250);
      expect(host.control.dirty).toBe(false);
    });

    it("value with extra fraction digits from the form, no edit: keeps it and the pristine state", async () => {
      host.control.setValue(1.23456);
      await fixture.whenStable();
      input.dispatchEvent(new Event("focus"));
      await blur();
      expect(host.control.value).toBe(1.23456);
      expect(host.control.dirty).toBe(false);
    });

    it("value from the form changed by an arrow key: rounds the result", async () => {
      host.control.setValue(1.23456);
      host.step.set(0.00001);
      await fixture.whenStable();
      input.dispatchEvent(new Event("focus"));
      keydown("ArrowUp");
      await blur();
      expect(host.control.value).toBe(1.235);
    });

    it("text without digits: counts as cleared", async () => {
      host.control.setValue(10);
      await fixture.whenStable();
      input.dispatchEvent(new Event("focus"));
      type("");
      expect(host.control.value).toBeNull();
      await blur();
      expect(input.value).toBe("");
    });
  });

  describe("keydown", () => {
    it("Enter above the max: commits the clamped value without swallowing the key", async () => {
      host.maxFractionDigits.set(1);
      await fixture.whenStable();
      input.dispatchEvent(new Event("focus"));
      type("250.46");
      expect(host.control.value).toBe(250.46);

      expect(keydown("Enter")).toBe(false);
      await fixture.whenStable();
      expect(host.control.value).toBe(100);
      expect(input.value).toBe("100");
    });

    it("Enter with too many fraction digits: commits the rounded value without swallowing the key", async () => {
      host.maxFractionDigits.set(1);
      await fixture.whenStable();
      input.dispatchEvent(new Event("focus"));
      type("50.46");
      expect(keydown("Enter")).toBe(false);
      await fixture.whenStable();
      expect(host.control.value).toBe(50.5);
      expect(input.value).toBe("50.5");
    });

    it("arrow keys with a fractional step: steps without floating point noise", async () => {
      host.control.setValue(5);
      host.step.set(0.1);
      await fixture.whenStable();

      expect(keydown("ArrowUp")).toBe(true);
      keydown("ArrowUp");
      expect(host.control.value).toBe(5.2);

      expect(keydown("ArrowDown")).toBe(true);
      expect(host.control.value).toBe(5.1);
      await fixture.whenStable();
      expect(input.value).toBe("5.1");
    });

    it.each([1e-7, 1.5e-7])("arrow key with a step of %s: adds the step", async (step) => {
      host.control.setValue(0);
      host.step.set(step);
      await fixture.whenStable();

      keydown("ArrowUp");
      expect(host.control.value).toBe(step);
    });

    it("arrow keys at the limits: stops at min and max", async () => {
      host.control.setValue(99.5);
      await fixture.whenStable();
      keydown("ArrowUp");
      expect(host.control.value).toBe(100);
      keydown("ArrowUp");
      expect(host.control.value).toBe(100);

      host.control.setValue(0);
      await fixture.whenStable();
      keydown("ArrowDown");
      expect(host.control.value).toBe(0);
    });
  });

  describe("pointer hold", () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    it("press on a spin button: steps once without moving the focus", () => {
      const pointerDown = new Event("pointerdown", { bubbles: true, cancelable: true });

      button("increment").dispatchEvent(pointerDown);
      expect(host.control.value).toBe(1);
      expect(pointerDown.defaultPrevented).toBe(true);
    });

    it("spin button held: repeats the step", () => {
      button("increment").dispatchEvent(new Event("pointerdown", { bubbles: true, cancelable: true }));

      jest.advanceTimersByTime(400 + 50 * 3);
      expect(host.control.value).toBe(4);
    });

    it("release: stops the repeat", () => {
      const increment = button("increment");

      increment.dispatchEvent(new Event("pointerdown", { bubbles: true, cancelable: true }));
      jest.advanceTimersByTime(400 + 50 * 3);

      increment.dispatchEvent(new Event("pointerup", { bubbles: true }));
      jest.advanceTimersByTime(500);
      expect(host.control.value).toBe(4);
    });

    it("pointer leaving the button: stops the repeat", () => {
      host.control.setValue(4);

      button("decrement").dispatchEvent(new Event("pointerdown", { bubbles: true, cancelable: true }));
      button("decrement").dispatchEvent(new Event("pointerleave", { bubbles: true }));
      jest.advanceTimersByTime(1000);
      expect(host.control.value).toBe(3);
    });
  });

  describe("pointerdown", () => {
    it("with another button than the primary one: leaves the value alone", async () => {
      host.control.setValue(5);
      await fixture.whenStable();

      const press = new MouseEvent("pointerdown", { bubbles: true, cancelable: true, button: 2 });

      hostElement.querySelector(".cube-input-number__button")!.dispatchEvent(press);
      await fixture.whenStable();

      expect(host.control.value).toBe(5);
      expect(press.defaultPrevented).toBe(false);
    });

    it("clear button: keeps the focus on the field", async () => {
      host.control.setValue(7);
      await fixture.whenStable();
      const clear = clearButton() as HTMLButtonElement;
      const pointerDown = new Event("pointerdown", { bubbles: true, cancelable: true });

      clear.dispatchEvent(pointerDown);
      expect(pointerDown.defaultPrevented).toBe(true);
    });
  });

  describe("click", () => {
    beforeEach(async () => {
      host.control.setValue(7);
      await fixture.whenStable();

      (clearButton() as HTMLButtonElement).click();
      await fixture.whenStable();
    });

    it("clear button: empties the field without touching the control and moves the focus to it", () => {
      expect(host.control.value).toBeNull();
      expect(input.value).toBe("");
      expect(clearButton()).toBeNull();
      expect(host.control.touched).toBe(false);
      expect(document.activeElement).toBe(input);
    });
  });
});
