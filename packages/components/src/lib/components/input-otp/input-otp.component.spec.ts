import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { By } from "@angular/platform-browser";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { InputOtpComponent } from "./input-otp.component";

@Component({
  imports: [InputOtpComponent, ReactiveFormsModule],
  template: `<cube-input-otp
      label="Code"
      [length]="length()"
      [integerOnly]="integerOnly()"
      [mask]="mask()"
      [readonly]="readonly()"
      [size]="size()"
      [variant]="variant()"
      [block]="block()"
      [tabindex]="tabindex()"
      [formControl]="control"
      (complete)="completed.push($event)" />
    <label for="external">External</label>
    <cube-input-otp id="bare" inputId="external" ariaLabel="Verification code" [length]="3" [autofocus]="true" />`,
})
class HostComponent {
  public readonly control = new FormControl<string>("", { nonNullable: true, validators: [Validators.required, Validators.minLength(4)] });
  public readonly length = signal<number>(4);
  public readonly integerOnly = signal<boolean>(false);
  public readonly mask = signal<boolean>(false);
  public readonly readonly = signal<boolean>(false);
  public readonly size = signal<CubeSize>("md");
  public readonly variant = signal<CubeVariant>("outlined");
  public readonly block = signal<boolean>(false);
  public readonly tabindex = signal<number>(0);
  public readonly completed: string[] = [];
}

describe("InputOtpComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let hostElement: HTMLElement;

  const slots = (): HTMLInputElement[] => Array.from(hostElement.querySelectorAll(".cube-input-otp__slot"));
  const values = (): string[] => slots().map((slot) => slot.value);
  const press = (index: number, key: string): boolean => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });

    slots()[index].dispatchEvent(event);

    return event.defaultPrevented;
  };
  const paste = (index: number, text: string): void => {
    const event = new Event("paste", { bubbles: true, cancelable: true });

    Object.defineProperty(event, "clipboardData", { value: { getData: (): string => text } });
    slots()[index].dispatchEvent(event);
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    hostElement = fixture.nativeElement.querySelector("cube-input-otp");
  });

  describe("form control", () => {
    it("by default: renders a labelled group with one box per character", () => {
      const group: HTMLElement = hostElement.querySelector(".cube-input-otp__slots") as HTMLElement;
      const label: HTMLElement = hostElement.querySelector(".cube-input-otp__label") as HTMLElement;

      expect(slots().length).toBe(4);
      expect(group.getAttribute("role")).toBe("group");
      expect(group.getAttribute("aria-labelledby")).toBe(label.id);
      expect(group.getAttribute("aria-label")).toBeNull();
      expect(slots()[0].id).toMatch(/^cube-input-otp-\d+$/);
      expect(slots()[1].id).toBe(`${slots()[0].id}-1`);
      expect(slots()[0].getAttribute("aria-label")).toBe("Character 1 of 4");
      expect(slots()[0].getAttribute("autocomplete")).toBe("one-time-code");
      expect(slots()[0].type).toBe("text");
      expect(slots()[0].tabIndex).toBe(0);
    });

    it("value set from outside: distributes it over the boxes", async () => {
      host.control.setValue("12");
      await fixture.whenStable();
      expect(values()).toEqual(["1", "2", "", ""]);
      expect(slots()[0].classList).toContain("cube-input-otp__slot--filled");
      expect(slots()[2].classList).not.toContain("cube-input-otp__slot--filled");
    });

    it("reset: empties the boxes", async () => {
      host.control.setValue("12");
      await fixture.whenStable();

      host.control.reset();
      await fixture.whenStable();
      expect(values()).toEqual(["", "", "", ""]);
    });

    it("same value written back while a box is empty: keeps the gap", async () => {
      host.control.setValue("1234");
      await fixture.whenStable();
      press(1, "Delete");
      await fixture.whenStable();

      host.control.setValue("134");
      await fixture.whenStable();
      expect(values()).toEqual(["1", "", "3", "4"]);
    });

    it("disabled: disables every box", async () => {
      host.control.disable();
      await fixture.whenStable();

      expect(slots().every((slot) => slot.disabled)).toBe(true);
      expect(hostElement.classList).toContain("cube-input-otp--disabled");
    });
  });

  describe("[length]", () => {
    beforeEach(async () => {
      host.control.setValue("1234");
      await fixture.whenStable();
    });

    it("raised on a complete code: emits (complete) once the new box is filled", async () => {
      host.length.set(5);
      await fixture.whenStable();

      press(4, "5");
      await fixture.whenStable();

      expect(values()).toEqual(["1", "2", "3", "4", "5"]);
      expect(host.completed).toEqual(["12345"]);
    });

    it("lowered below the form value: edits only the remaining boxes", async () => {
      host.length.set(3);
      await fixture.whenStable();

      press(2, "9");
      await fixture.whenStable();

      expect(values()).toEqual(["1", "2", "9"]);
      expect(host.control.value).toBe("129");
    });

    it("changed on a code with a gap: spreads the value over the new boxes", async () => {
      press(1, "Delete");
      await fixture.whenStable();

      host.length.set(5);
      await fixture.whenStable();

      expect(values()).toEqual(["1", "3", "4", "", ""]);
    });
  });

  describe("value", () => {
    it("set directly: distributes it over the boxes", async () => {
      const otp = fixture.debugElement.query(By.directive(InputOtpComponent)).componentInstance as InputOtpComponent;

      otp.value.set("12");
      await fixture.whenStable();

      expect(values()).toEqual(["1", "2", "", ""]);
    });
  });

  describe("[inputId]", () => {
    it("set: numbers the boxes from it", () => {
      const bare: HTMLElement = fixture.nativeElement.querySelector("#bare");
      const boxes = Array.from(bare.querySelectorAll<HTMLInputElement>(".cube-input-otp__slot"));

      expect(boxes.map((box) => box.id)).toEqual(["external", "external-1", "external-2"]);
    });
  });

  describe("[ariaLabel]", () => {
    it("no visible label: names the group", () => {
      const bare: HTMLElement = fixture.nativeElement.querySelector("#bare");

      expect(bare.querySelector(".cube-input-otp__slots")?.getAttribute("aria-label")).toBe("Verification code");
    });
  });

  describe("[autofocus]", () => {
    it("true: focuses the first box", () => {
      const bare: HTMLElement = fixture.nativeElement.querySelector("#bare");
      const boxes = Array.from(bare.querySelectorAll<HTMLInputElement>(".cube-input-otp__slot"));

      expect(document.activeElement).toBe(boxes[0]);
    });
  });

  describe("[size]", () => {
    it("changed: swaps the size modifier", async () => {
      expect(hostElement.classList).not.toContain("cube-input-otp--sm");

      host.size.set("sm");
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-input-otp--sm");

      host.size.set("lg");
      await fixture.whenStable();
      expect(hostElement.classList).toContain("cube-input-otp--lg");
      expect(hostElement.classList).not.toContain("cube-input-otp--sm");
    });
  });

  describe("[variant]", () => {
    it("filled: sets the variant modifier", async () => {
      expect(hostElement.classList).not.toContain("cube-input-otp--variant-filled");

      host.variant.set("filled");
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-input-otp--variant-filled");
    });
  });

  describe("[block]", () => {
    it("true: sets the block modifier", async () => {
      host.block.set(true);
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-input-otp--block");
    });
  });

  describe("[tabindex]", () => {
    it("set: applies to every box", async () => {
      host.tabindex.set(-1);
      await fixture.whenStable();

      expect(slots().every((slot) => slot.tabIndex === -1)).toBe(true);
    });
  });

  describe("[integerOnly]", () => {
    beforeEach(async () => {
      host.integerOnly.set(true);
      await fixture.whenStable();
    });

    it("true: asks for the numeric keyboard", () => {
      expect(slots()[0].getAttribute("inputmode")).toBe("numeric");
    });

    it("true: swallows a typed letter", async () => {
      expect(press(0, "a")).toBe(true);
      await fixture.whenStable();
      expect(host.control.value).toBe("");
    });

    it("true: keeps only the digits of pasted text", async () => {
      press(0, "5");
      paste(1, "x7y");
      await fixture.whenStable();
      expect(values()).toEqual(["5", "7", "", ""]);
      expect(host.control.value).toBe("57");
    });
  });

  describe("[mask]", () => {
    it("true: hides the characters", async () => {
      host.mask.set(true);
      await fixture.whenStable();

      expect(slots().every((slot) => slot.type === "password")).toBe(true);
    });
  });

  describe("[readonly]", () => {
    beforeEach(async () => {
      host.readonly.set(true);
      host.control.setValue("12");
      await fixture.whenStable();
    });

    it("true: makes every box read-only", () => {
      expect(slots().every((slot) => slot.readOnly)).toBe(true);
    });

    it("true: moves the focus with the arrow, Home and End keys", () => {
      slots()[0].focus();
      press(0, "ArrowRight");
      expect(document.activeElement).toBe(slots()[1]);

      press(1, "End");
      expect(document.activeElement).toBe(slots()[3]);

      press(3, "ArrowLeft");
      expect(document.activeElement).toBe(slots()[2]);

      press(2, "Home");
      expect(document.activeElement).toBe(slots()[0]);
    });

    it("true: ignores typing, paste and autofill", async () => {
      expect(press(0, "9")).toBe(false);
      expect(press(0, "Backspace")).toBe(false);
      paste(0, "9876");
      slots()[2].value = "5";
      slots()[2].dispatchEvent(new Event("input"));
      await fixture.whenStable();

      expect(values()).toEqual(["1", "2", "", ""]);
      expect(host.control.value).toBe("12");
    });
  });

  describe("(complete)", () => {
    it("code becoming complete: emits only on that transition", async () => {
      for (const [index, key] of ["1", "2", "3", "4"].entries())
        press(index, key);

      await fixture.whenStable();
      expect(host.control.value).toBe("1234");
      expect(host.completed).toEqual(["1234"]);

      // Replacing a character while the code stays complete does not emit again ...
      press(3, "5");
      await fixture.whenStable();
      expect(host.control.value).toBe("1235");
      expect(host.completed).toEqual(["1234"]);

      // ... but emptying a box and filling it again does.
      press(1, "Delete");
      press(1, "9");
      await fixture.whenStable();
      expect(host.control.value).toBe("1935");
      expect(host.completed).toEqual(["1234", "1935"]);
    });

    it("value written by the form: waits for the next completion", async () => {
      host.control.setValue("1234");
      await fixture.whenStable();
      expect(host.completed).toEqual([]);

      press(0, "Backspace");
      press(0, "8");
      await fixture.whenStable();
      expect(host.completed).toEqual(["8234"]);
    });
  });

  describe("keydown", () => {
    it("character: fills the box, moving the focus to the next one", async () => {
      slots()[0].focus();
      expect(press(0, "7")).toBe(true);
      await fixture.whenStable();

      expect(values()).toEqual(["7", "", "", ""]);
      expect(host.control.value).toBe("7");
      expect(document.activeElement).toBe(slots()[1]);
    });

    it("Backspace on a filled box: clears it, keeping the focus", async () => {
      host.control.setValue("12");
      await fixture.whenStable();

      slots()[1].focus();
      press(1, "Backspace");
      await fixture.whenStable();
      expect(values()).toEqual(["1", "", "", ""]);
      expect(host.control.value).toBe("1");
      expect(document.activeElement).toBe(slots()[1]);
    });

    it("Backspace on an empty box: clears the previous box, moving the focus there", async () => {
      host.control.setValue("1");
      await fixture.whenStable();

      slots()[1].focus();
      press(1, "Backspace");
      await fixture.whenStable();
      expect(values()).toEqual(["", "", "", ""]);
      expect(host.control.value).toBe("");
      expect(document.activeElement).toBe(slots()[0]);
    });

    it("Delete: clears the focused box, keeping the focus", async () => {
      host.control.setValue("1234");
      await fixture.whenStable();

      slots()[1].focus();
      expect(press(1, "Delete")).toBe(true);
      await fixture.whenStable();
      expect(values()).toEqual(["1", "", "3", "4"]);
      expect(host.control.value).toBe("134");
      expect(document.activeElement).toBe(slots()[1]);
    });

    it("arrow, Home and End keys: moves the focus", () => {
      slots()[0].focus();
      press(0, "ArrowRight");
      expect(document.activeElement).toBe(slots()[1]);

      press(1, "End");
      expect(document.activeElement).toBe(slots()[3]);

      press(3, "ArrowLeft");
      expect(document.activeElement).toBe(slots()[2]);

      press(2, "Home");
      expect(document.activeElement).toBe(slots()[0]);
    });
  });

  describe("paste", () => {
    it("full code: fills every box, ignoring whitespace", async () => {
      slots()[2].focus();
      paste(2, " 98 76 ");
      await fixture.whenStable();

      expect(values()).toEqual(["9", "8", "7", "6"]);
      expect(host.control.value).toBe("9876");
      expect(host.completed).toEqual(["9876"]);
      expect(document.activeElement).toBe(slots()[3]);
    });

    it("fragment: continues from the focused box", async () => {
      slots()[1].focus();
      paste(1, "42");
      await fixture.whenStable();

      expect(values()).toEqual(["", "4", "2", ""]);
      expect(host.control.value).toBe("42");
      expect(host.completed).toEqual([]);
    });
  });

  describe("input", () => {
    it("box emptied without a key press, as a cut does: clears the box in the value", async () => {
      host.control.setValue("1234");
      await fixture.whenStable();

      slots()[1].value = "";
      slots()[1].dispatchEvent(new Event("input"));
      await fixture.whenStable();

      expect(values()).toEqual(["1", "", "3", "4"]);
      expect(host.control.value).toBe("134");
    });

    it("autofilled text: distributes it over the boxes", async () => {
      slots()[0].value = "1234";
      slots()[0].dispatchEvent(new Event("input"));
      await fixture.whenStable();

      expect(values()).toEqual(["1", "2", "3", "4"]);
      expect(host.control.value).toBe("1234");
    });
  });

  describe("focusout", () => {
    it("to another box: keeps the control untouched", async () => {
      slots()[0].focus();
      slots()[0].dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: slots()[1] }));
      await fixture.whenStable();
      expect(host.control.touched).toBe(false);
    });

    it("out of the group: marks the host invalid", async () => {
      slots()[0].focus();
      slots()[0].dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: null }));
      await fixture.whenStable();
      expect(host.control.touched).toBe(true);
      expect(hostElement.classList).toContain("cube-input-otp--invalid");
      expect(slots()[0].getAttribute("aria-invalid")).toBe("true");
    });
  });
});
