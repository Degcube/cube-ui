import { Component, signal, viewChild } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { OverlayController } from "../../helpers/overlay";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { PASSWORD_STRONG_REGEX, PasswordComponent } from "./password.component";

@Component({
  imports: [PasswordComponent, ReactiveFormsModule],
  template: `<cube-password
    label="Password"
    placeholder="Secret"
    [toggleMask]="true"
    [clearable]="clearable()"
    [feedback]="feedback()"
    [inline]="inline()"
    [readonly]="readonly()"
    [size]="size()"
    [variant]="variant()"
    [inputId]="inputId()"
    [ariaLabel]="ariaLabel()"
    [ariaDescribedBy]="describedBy()"
    [strongRegex]="strongRegex()"
    weakLabel="Too easy"
    [formControl]="control" />`,
})
class HostComponent {
  public readonly control = new FormControl<string>("", { nonNullable: true, validators: [Validators.required] });
  public readonly feedback = signal<boolean>(true);
  public readonly inline = signal<boolean>(false);
  public readonly clearable = signal<boolean>(false);
  public readonly readonly = signal<boolean>(false);
  public readonly size = signal<CubeSize>("md");
  public readonly variant = signal<CubeVariant>("outlined");
  public readonly inputId = signal<string>("");
  public readonly ariaLabel = signal<string>("");
  public readonly describedBy = signal<string>("");
  public readonly strongRegex = signal<RegExp>(PASSWORD_STRONG_REGEX);
  public readonly password = viewChild.required(PasswordComponent);
}

describe("PasswordComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let input: HTMLInputElement;

  const panel = (): HTMLElement | null => fixture.nativeElement.querySelector(".cube-password__panel");
  const type = async (value: string): Promise<void> => {
    input.value = value;
    input.dispatchEvent(new Event("input"));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    input = fixture.nativeElement.querySelector("input");
  });

  describe("form control", () => {
    it("by default: renders a masked input with a linked label", () => {
      const label: HTMLLabelElement = fixture.nativeElement.querySelector("label");

      expect(label.getAttribute("for")).toBe(input.id);
      expect(input.type).toBe("password");
      expect(input.placeholder).toBe("Secret");
    });

    it("value set from outside: shows it in the input", async () => {
      host.control.setValue("hunter2");
      await fixture.whenStable();
      expect(input.value).toBe("hunter2");
    });

    it("touched and invalid: marks the host invalid", async () => {
      const hostElement: HTMLElement = fixture.nativeElement.querySelector("cube-password");

      input.dispatchEvent(new Event("blur"));
      await fixture.whenStable();

      expect(host.control.touched).toBe(true);
      expect(hostElement.classList).toContain("cube-password--invalid");
      expect(input.getAttribute("aria-invalid")).toBe("true");
    });

    it("disabled: locks the input with its mask toggle", async () => {
      host.control.disable();
      await fixture.whenStable();

      expect(input.disabled).toBe(true);
      expect((fixture.nativeElement.querySelector(".cube-password__toggle") as HTMLButtonElement).disabled).toBe(true);
      expect(fixture.nativeElement.querySelector("cube-password").classList).toContain("cube-password--disabled");
    });

    it("disabled while open: closes the meter without touching the control", async () => {
      input.dispatchEvent(new Event("focus"));
      await fixture.whenStable();
      expect(panel()).not.toBeNull();

      host.control.disable();
      await fixture.whenStable();
      expect(panel()).toBeNull();
      expect(host.control.touched).toBe(false);
    });
  });

  describe("[size]", () => {
    it("sm: sets the size modifier", async () => {
      const hostElement: HTMLElement = fixture.nativeElement.querySelector("cube-password");

      host.size.set("sm");
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-password--sm");
    });
  });

  describe("[variant]", () => {
    it("filled: sets the variant modifier", async () => {
      const hostElement: HTMLElement = fixture.nativeElement.querySelector("cube-password");

      host.variant.set("filled");
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-password--variant-filled");
    });
  });

  describe("[inputId]", () => {
    it("by default: generates an id", () => {
      expect(input.id).toMatch(/^cube-password-\d+$/);
    });

    it("set: uses it for the input and its label", async () => {
      host.inputId.set("pw-field");
      await fixture.whenStable();

      expect(input.id).toBe("pw-field");
      expect(fixture.nativeElement.querySelector("label").getAttribute("for")).toBe("pw-field");
    });
  });

  describe("[ariaLabel]", () => {
    it("set: names the input", async () => {
      host.ariaLabel.set("Secret phrase");
      await fixture.whenStable();

      expect(input.getAttribute("aria-label")).toBe("Secret phrase");
    });
  });

  describe("[ariaDescribedBy]", () => {
    it("set with the inline strength meter: lists the meter first, then the given ids", async () => {
      host.inline.set(true);
      host.describedBy.set("policy");
      await fixture.whenStable();

      const [meter, given] = (input.getAttribute("aria-describedby") ?? "").split(" ");

      expect(document.getElementById(meter)).not.toBeNull();
      expect(given).toBe("policy");
    });
  });

  describe("[toggleMask]", () => {
    it("toggle clicked: unmasks the input", async () => {
      const toggle: HTMLButtonElement = fixture.nativeElement.querySelector(".cube-password__toggle");

      expect(toggle.getAttribute("aria-pressed")).toBe("false");

      toggle.click();
      await fixture.whenStable();

      expect(input.type).toBe("text");
      expect(toggle.getAttribute("aria-pressed")).toBe("true");
      expect(fixture.nativeElement.querySelector("cube-password").classList).toContain("cube-password--unmasked");
    });
  });

  describe("[inline]", () => {
    it("true: renders the meter inline", async () => {
      host.inline.set(true);
      await fixture.whenStable();
      expect(panel()?.classList).toContain("cube-password__panel--inline");
    });
  });

  describe("[feedback]", () => {
    it("false: hides the inline meter", async () => {
      host.inline.set(true);
      await fixture.whenStable();

      host.feedback.set(false);
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });
  });

  describe("[readonly]", () => {
    beforeEach(async () => {
      host.readonly.set(true);
      await fixture.whenStable();
    });

    it("true: makes the input read-only", () => {
      expect(input.readOnly).toBe(true);
    });

    it("true: keeps the meter closed on focus", async () => {
      input.dispatchEvent(new Event("focus"));
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });
  });

  describe("[clearable]", () => {
    beforeEach(async () => {
      host.clearable.set(true);
      await fixture.whenStable();
    });

    it("empty control: hides the clear button", () => {
      expect(fixture.nativeElement.querySelector(".cube-password__clear")).toBeNull();
    });

    it("control with a value: shows the clear button", async () => {
      host.control.setValue("hunter2");
      await fixture.whenStable();
      const clearButton: HTMLButtonElement = fixture.nativeElement.querySelector(".cube-password__clear");

      expect(clearButton).not.toBeNull();
    });
  });

  describe("strength()", () => {
    it("typed text: rates it with the default regexes", async () => {
      const component = host.password();

      expect(component.strength()).toBe("");

      await type("abc");
      expect(component.strength()).toBe("weak");

      await type("abcDEF");
      expect(component.strength()).toBe("medium");

      await type("abcDEF12");
      expect(component.strength()).toBe("strong");
    });

    it.each([
      ["aB1cd", "weak"],
      ["abcdefgh", "weak"],
      ["abcde1", "medium"],
      ["ABCDE1", "medium"],
      ["aBcdefgh", "medium"],
      ["aBcdef1", "medium"],
      ["aBcdefg1", "strong"],
    ] as const)("%s, by length and by its mix of lower case, upper case and digits: is %s", async (text, expected) => {
      await type(text);

      expect(host.password().strength()).toBe(expected);
    });

    it.each([
      ["äöüßxy", "weak"],
      ["äÖüßxy", "medium"],
      ["пароль٣٤", "medium"],
      ["Пароль٣٤", "strong"],
    ] as const)("%s, letters and digits outside ASCII: is %s", async (text, expected) => {
      await type(text);

      expect(host.password().strength()).toBe(expected);
    });
  });

  describe("[strongRegex]", () => {
    it.each(["g", "y"])("regex with the %s flag: rates every value from its start", async (flag) => {
      const component = host.password();

      host.strongRegex.set(new RegExp("[a-z][0-9]", flag));
      await fixture.whenStable();

      await type("a1");
      expect(component.strength()).toBe("strong");

      await type("b2");
      expect(component.strength()).toBe("strong");
    });
  });

  describe("focus", () => {
    it("by default: measures the rendered meter", async () => {
      const update = jest.spyOn(OverlayController.prototype, "update");

      input.dispatchEvent(new Event("focus"));
      await fixture.whenStable();

      expect(update).toHaveBeenCalledWith(panel());
      update.mockRestore();
    });

    it("by default: opens the meter in an overlay", async () => {
      expect(panel()).toBeNull();

      input.dispatchEvent(new Event("focus"));
      await fixture.whenStable();
      expect(panel()).not.toBeNull();
      expect(panel()?.classList).toContain("cube-password__panel--overlay");
      expect(panel()?.textContent).toContain("Enter a password");
    });
  });

  describe("input", () => {
    it("typed text: updates the control", async () => {
      await type("typed");
      expect(host.control.value).toBe("typed");
    });

    it("typed text with an open meter: shows its strength", async () => {
      input.dispatchEvent(new Event("focus"));
      await fixture.whenStable();

      await type("abc");
      expect(panel()?.textContent).toContain("Too easy");
      expect(panel()?.querySelectorAll(".cube-password__meter-segment--filled").length).toBe(1);
    });
  });

  describe("blur", () => {
    it("open meter: closes it", async () => {
      input.dispatchEvent(new Event("focus"));
      await fixture.whenStable();

      input.dispatchEvent(new Event("blur"));
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });
  });

  describe("keydown", () => {
    it("Escape on an open meter: closes it while cancelling the default action", async () => {
      input.dispatchEvent(new Event("focus"));
      await fixture.whenStable();
      expect(panel()).not.toBeNull();

      const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });

      input.dispatchEvent(event);
      await fixture.whenStable();
      expect(event.defaultPrevented).toBe(true);
      expect(panel()).toBeNull();
      expect(fixture.nativeElement.querySelector("cube-password").classList).not.toContain("cube-password--open");
    });
  });

  describe("click", () => {
    beforeEach(async () => {
      host.clearable.set(true);
      host.control.setValue("hunter2");
      await fixture.whenStable();
      const clearButton: HTMLButtonElement = fixture.nativeElement.querySelector(".cube-password__clear");

      clearButton.click();
      await fixture.whenStable();
    });

    it("clear button: clears the value and moves the focus to the input", () => {
      expect(host.control.value).toBe("");
      expect(input.value).toBe("");
      expect(fixture.nativeElement.querySelector(".cube-password__clear")).toBeNull();
      expect(document.activeElement).toBe(input);
    });
  });
});
