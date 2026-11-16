import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { InputMaskComponent } from "./input-mask.component";

@Component({
  imports: [InputMaskComponent, ReactiveFormsModule],
  template: `<cube-input-mask
      label="Phone"
      name="phone"
      placeholder="(555) 555-5555"
      [mask]="mask()"
      [slotChar]="slotChar()"
      [characterPattern]="characterPattern()"
      [unmask]="unmask()"
      [autoClear]="autoClear()"
      [keepBuffer]="keepBuffer()"
      [clearable]="clearable()"
      [readonly]="readonly()"
      [size]="size()"
      [variant]="variant()"
      [formControl]="control"
      (complete)="completed.push($event)" />
    <label for="external">External</label>
    <cube-input-mask id="bare" mask="999" inputId="external" ariaLabel="Bare mask" ariaDescribedBy="help" [required]="true" [autofocus]="true" />`,
})
class HostComponent {
  public readonly control = new FormControl<string>("", { nonNullable: true, validators: [Validators.required] });
  public readonly mask = signal<string>("(999) 999-9999");
  public readonly slotChar = signal<string>("_");
  public readonly characterPattern = signal<RegExp>(/[A-Za-z]/);
  public readonly unmask = signal<boolean>(false);
  public readonly autoClear = signal<boolean>(true);
  public readonly keepBuffer = signal<boolean>(false);
  public readonly clearable = signal<boolean>(false);
  public readonly readonly = signal<boolean>(false);
  public readonly size = signal<CubeSize>("md");
  public readonly variant = signal<CubeVariant>("outlined");
  public readonly completed: string[] = [];
}

describe("InputMaskComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let field: HTMLInputElement;

  const press = (key: string): boolean => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });

    field.dispatchEvent(event);

    return event.defaultPrevented;
  };
  const typeText = async (text: string): Promise<void> => {
    for (const char of text)
      press(char);

    await fixture.whenStable();
  };
  const focus = async (): Promise<void> => {
    field.focus();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await fixture.whenStable();
  };
  const blur = async (): Promise<void> => {
    field.blur();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    field = fixture.nativeElement.querySelector("cube-input-mask input");
  });

  describe("form control", () => {
    it("by default: links the label to a field that stays empty until focused", () => {
      const label: HTMLLabelElement = fixture.nativeElement.querySelector("label");

      expect(label.getAttribute("for")).toBe(field.id);
      expect(field.id).toMatch(/^cube-input-mask-\d+$/);
      expect(field.name).toBe("phone");
      expect(field.classList).toContain("cube-input-mask__field");
      expect(field.value).toBe("");
      expect(field.placeholder).toBe("(555) 555-5555");
    });

    it("value set from outside: formats masked, raw and empty text", async () => {
      host.control.setValue("(555) 123-4567");
      await fixture.whenStable();
      expect(field.value).toBe("(555) 123-4567");

      host.control.setValue("5551234567");
      await fixture.whenStable();
      expect(field.value).toBe("(555) 123-4567");

      host.control.setValue("");
      await fixture.whenStable();
      expect(field.value).toBe("");
    });

    it("value set from outside: marks the host filled", async () => {
      const hostElement: HTMLElement = fixture.nativeElement.querySelector("cube-input-mask");

      expect(hostElement.classList).not.toContain("cube-input-mask--filled");

      host.control.setValue("5555555555");
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-input-mask--filled");
    });

    it("touched and invalid: marks the host invalid", async () => {
      const hostElement: HTMLElement = fixture.nativeElement.querySelector("cube-input-mask");

      await focus();
      await blur();

      expect(host.control.touched).toBe(true);
      expect(hostElement.classList).toContain("cube-input-mask--invalid");
      expect(field.getAttribute("aria-invalid")).toBe("true");
    });

    it("disabled: disables the field", async () => {
      host.control.disable();
      await fixture.whenStable();

      expect(field.disabled).toBe(true);
      expect(fixture.nativeElement.querySelector("cube-input-mask").classList).toContain("cube-input-mask--disabled");
    });
  });

  describe("[size]", () => {
    it("lg: sets the size modifier", async () => {
      const hostElement: HTMLElement = fixture.nativeElement.querySelector("cube-input-mask");

      host.size.set("lg");
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-input-mask--lg");
    });
  });

  describe("[variant]", () => {
    it("filled: sets the variant modifier", async () => {
      const hostElement: HTMLElement = fixture.nativeElement.querySelector("cube-input-mask");

      expect(hostElement.classList).not.toContain("cube-input-mask--variant-filled");

      host.variant.set("filled");
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-input-mask--variant-filled");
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
      expect(field.hasAttribute("aria-describedby")).toBe(false);
      expect(field.required).toBe(false);
    });
  });

  describe("[ariaLabel]", () => {
    it("set: names only its own field", () => {
      const bare: HTMLInputElement = fixture.nativeElement.querySelector("#bare input");

      expect(bare.getAttribute("aria-label")).toBe("Bare mask");
      expect(field.getAttribute("aria-label")).toBeNull();
    });
  });

  describe("[autofocus]", () => {
    it("true: focuses the field", () => {
      const bare: HTMLInputElement = fixture.nativeElement.querySelector("#bare input");

      expect(document.activeElement).toBe(bare);
    });
  });

  describe("[mask]", () => {
    it("optional positions after ?: completes the value without them", async () => {
      host.mask.set("99?9");
      await focus();
      await typeText("12");
      expect(host.completed).toEqual(["12"]);
      expect(host.control.value).toBe("12");

      await blur();
      expect(field.value).toBe("12");
      expect(host.control.value).toBe("12");
    });
  });

  describe("[slotChar]", () => {
    it("as long as the mask: uses one character per position", async () => {
      host.mask.set("99/99/9999");
      host.slotChar.set("mm/dd/yyyy");
      await fixture.whenStable();
      await focus();
      expect(field.value).toBe("mm/dd/yyyy");

      await typeText("1203");
      expect(field.value).toBe("12/03/yyyy");
      expect(host.control.value).toBe("12/03/yyyy");
    });
  });

  describe("[characterPattern]", () => {
    beforeEach(() => {
      host.mask.set("aa-99");
    });

    it("by default: limits the a mask character to ASCII letters", async () => {
      await focus();
      // Characters that do not fit the current slot are dropped: only "b" lands in a letter slot.
      await typeText("ä1b2");
      expect(field.value).toBe("b_-__");
    });

    it.each(["g", "y"])("pattern with the %s flag: judges every character on its own", async (flag) => {
      host.characterPattern.set(new RegExp("[A-Za-z]", flag));
      host.control.setValue("ab-12");
      await fixture.whenStable();

      expect(field.value).toBe("ab-12");
    });

    it("custom pattern: decides what the a mask character accepts", async () => {
      host.characterPattern.set(/[a-zäöü]/);
      await focus();
      await typeText("ä1b2");
      expect(field.value).toBe("äb-2_");
    });
  });

  describe("[keepBuffer]", () => {
    it("true: keeps the incomplete buffer on blur", async () => {
      host.keepBuffer.set(true);
      await focus();
      await typeText("555");
      await blur();
      expect(field.value).toBe("(555) ___-____");
      expect(host.control.value).toBe("(555) ___-____");
    });
  });

  describe("[autoClear]", () => {
    it("by default: clears an incomplete value on blur", async () => {
      await focus();
      await typeText("555");
      await blur();
      expect(field.value).toBe("");
      expect(host.control.value).toBe("");
    });

    it("false: keeps an incomplete value on blur", async () => {
      host.autoClear.set(false);
      await focus();
      await typeText("555");
      await blur();
      expect(field.value).toBe("(555) ___-____");
      expect(host.control.value).toBe("(555) ___-____");
    });
  });

  describe("[unmask]", () => {
    it("true: stores only the typed characters", async () => {
      host.unmask.set(true);
      await focus();
      await typeText("5551234567");

      expect(field.value).toBe("(555) 123-4567");
      expect(host.control.value).toBe("5551234567");
    });

    it("true with a value that starts like a mask literal: puts every character in a slot", async () => {
      host.unmask.set(true);
      host.mask.set("+4 999");
      host.control.setValue("492");
      await fixture.whenStable();

      expect(field.value).toBe("+4 492");
    });
  });

  describe("[readonly]", () => {
    beforeEach(async () => {
      host.readonly.set(true);
      host.control.setValue("555");
      await fixture.whenStable();
    });

    it("true: marks the control touched on blur without changing the value", async () => {
      expect(field.value).toBe("(555) ___-____");

      await focus();
      await blur();
      expect(field.value).toBe("(555) ___-____");
      expect(host.control.value).toBe("555");
      expect(host.control.touched).toBe(true);
    });
  });

  describe("[clearable]", () => {
    beforeEach(async () => {
      host.clearable.set(true);
      await fixture.whenStable();
    });

    it("empty control: hides the clear button", () => {
      expect(fixture.nativeElement.querySelector(".cube-input-mask__clear")).toBeNull();
    });

    it("control with a value: shows the clear button", async () => {
      await focus();
      await typeText("5551234567");
      const clearButton: HTMLButtonElement = fixture.nativeElement.querySelector(".cube-input-mask__clear");

      expect(clearButton).not.toBeNull();
    });

    it("disabled control: hides the clear button", async () => {
      const clearButton = (): HTMLButtonElement | null => fixture.nativeElement.querySelector(".cube-input-mask__clear");

      host.control.setValue("5551234567");
      await fixture.whenStable();
      expect(clearButton()).not.toBeNull();

      host.control.disable();
      await fixture.whenStable();

      expect(clearButton()).toBeNull();
    });
  });

  describe("(complete)", () => {
    it("mask filled: emits the value on every completion", async () => {
      await focus();
      await typeText("5551234567");

      expect(field.value).toBe("(555) 123-4567");
      expect(host.control.value).toBe("(555) 123-4567");
      expect(host.completed).toEqual(["(555) 123-4567"]);

      press("Backspace");
      await typeText("7");
      expect(host.completed).toEqual(["(555) 123-4567", "(555) 123-4567"]);
    });
  });

  describe("focus", () => {
    it("empty field: shows the mask with the caret on the first slot", async () => {
      await focus();

      expect(field.value).toBe("(___) ___-____");
      expect(field.selectionStart).toBe(1);
      expect(host.control.value).toBe("");
    });
  });

  describe("keydown", () => {
    it("typed text: fills the slots, skips literals and drops what does not fit", async () => {
      await focus();
      await typeText("55a51");

      expect(field.value).toBe("(555) 1__-____");
      expect(field.selectionStart).toBe(7);
      expect(host.control.value).toBe("(555) 1__-____");
    });

    it("Backspace: clears the slot before the caret", async () => {
      await focus();
      await typeText("5551");

      press("Backspace");
      await fixture.whenStable();
      expect(field.value).toBe("(555) ___-____");
      expect(field.selectionStart).toBe(6);
    });

    it("Delete: clears the slot at the caret", async () => {
      await focus();
      await typeText("555");

      field.setSelectionRange(1, 1);
      press("Delete");
      await fixture.whenStable();
      expect(field.value).toBe("(55_) ___-____");
      expect(field.selectionStart).toBe(1);
    });

    it("Escape on an unedited value: leaves the key to the browser", async () => {
      host.control.setValue("5551234567");
      await fixture.whenStable();
      await focus();
      expect(press("Escape")).toBe(false);
      expect(field.value).toBe("(555) 123-4567");
    });

    it("Escape after an edit: restores the focus-time value while cancelling the default action", async () => {
      host.control.setValue("5551234567");
      await fixture.whenStable();
      await focus();

      field.setSelectionRange(14, 14);
      press("Backspace");
      press("Backspace");
      await fixture.whenStable();
      expect(field.value).toBe("(555) 123-45__");

      expect(press("Escape")).toBe(true);
      await fixture.whenStable();
      expect(field.value).toBe("(555) 123-4567");
      expect(host.control.value).toBe("(555) 123-4567");
    });

    it("Escape on an untouched empty field: leaves the key to a surrounding dialog", async () => {
      await focus();

      expect(field.value).not.toBe("");
      expect(press("Escape")).toBe(false);
    });

    it("Enter: commits the buffer without swallowing the key", async () => {
      await focus();
      await typeText("555");
      // Typed keys commit on their own: only text that bypassed them (autofill without an input event) depends on Enter.
      field.value = "(555) 1";

      expect(press("Enter")).toBe(false);
      expect(host.control.value).toBe("(555) 1__-____");
      expect(field.value).toBe("(555) 1__-____");
    });
  });

  describe("paste", () => {
    it("text with separators: inserts its characters at the caret", async () => {
      await focus();
      const paste = new Event("paste", { bubbles: true, cancelable: true });

      Object.defineProperty(paste, "clipboardData", { value: { getData: (): string => "555-123 4567" } });
      field.dispatchEvent(paste);
      await fixture.whenStable();

      expect(paste.defaultPrevented).toBe(true);
      expect(field.value).toBe("(555) 123-4567");
      expect(host.control.value).toBe("(555) 123-4567");
    });
  });

  describe("click", () => {
    beforeEach(async () => {
      host.clearable.set(true);
      await fixture.whenStable();

      await focus();
      await typeText("5551234567");
      const clearButton: HTMLButtonElement = fixture.nativeElement.querySelector(".cube-input-mask__clear");

      clearButton.click();
      await fixture.whenStable();
    });

    it("clear button: empties the control with the caret at the start of the empty mask", () => {
      expect(host.control.value).toBe("");
      expect(fixture.nativeElement.querySelector(".cube-input-mask__clear")).toBeNull();
      expect(field.value).toBe("(___) ___-____");
      expect(field.selectionStart).toBe(1);
    });
  });
});

@Component({
  imports: [InputMaskComponent, ReactiveFormsModule],
  template: `<cube-input-mask mask="(999) 999-9999" [autofocus]="true" [formControl]="control" />`,
})
class AutofocusHostComponent {
  public readonly control = new FormControl<string>("(555) 123-4567", { nonNullable: true });
}

describe("InputMaskComponent", () => {
  describe("[autofocus]", () => {
    it("prefilled value: applies it before the field takes focus, so Escape restores it", async () => {
      await TestBed.configureTestingModule({ imports: [AutofocusHostComponent] }).compileComponents();
      const fixture = TestBed.createComponent(AutofocusHostComponent);

      await fixture.whenStable();
      await new Promise((resolve) => setTimeout(resolve, 20));
      const field: HTMLInputElement = fixture.nativeElement.querySelector("input");

      const press = async (key: string): Promise<void> => {
        field.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
        await fixture.whenStable();
      };

      expect(document.activeElement).toBe(field);

      await press("Backspace");
      expect(fixture.componentInstance.control.value).toBe("");

      await press("Escape");
      expect(field.value).toBe("(555) 123-4567");
      expect(fixture.componentInstance.control.value).toBe("(555) 123-4567");
    });
  });
});
