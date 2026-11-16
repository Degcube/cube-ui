import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { ToggleSwitchComponent } from "./toggle-switch.component";

@Component({
  imports: [ToggleSwitchComponent, ReactiveFormsModule],
  template: `<cube-toggle-switch label="Notifications" inputId="notify" [formControl]="control" [readonly]="readonly()" />`,
})
class HostComponent {
  public readonly control = new FormControl<boolean>(false, { nonNullable: true, validators: [Validators.requiredTrue] });
  public readonly readonly = signal(false);
}

@Component({
  imports: [ToggleSwitchComponent, ReactiveFormsModule],
  template: `<span id="status-label">Status</span>
    <cube-toggle-switch ariaLabelledBy="status-label" trueValue="on" falseValue="off" [formControl]="control" />`,
})
class CustomValueHostComponent {
  public readonly control = new FormControl<"on" | "off" | null>(null);
}

describe("ToggleSwitchComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let hostElement: HTMLElement;
  let input: HTMLInputElement;

  const keydown = (key: string): KeyboardEvent => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });

    input.dispatchEvent(event);

    return event;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    hostElement = fixture.nativeElement.querySelector("cube-toggle-switch");
    input = fixture.nativeElement.querySelector("input");
  });

  describe("form control", () => {
    it("by default: exposes switch semantics", () => {
      expect(input.getAttribute("role")).toBe("switch");
      // The native checked state is the switch state; no redundant aria-checked on a native checkbox.
      expect(input.hasAttribute("aria-checked")).toBe(false);
    });

    it("value set from outside: shows the checked state", async () => {
      host.control.setValue(true);
      await fixture.whenStable();

      expect(input.checked).toBe(true);
      expect(hostElement.classList).toContain("cube-toggle-switch--checked");
    });

    it("touched and invalid: marks the host invalid", async () => {
      input.dispatchEvent(new Event("blur"));
      await fixture.whenStable();

      expect(host.control.touched).toBe(true);
      expect(hostElement.classList).toContain("cube-toggle-switch--invalid");
      expect(input.getAttribute("aria-invalid")).toBe("true");
    });

    it("disabled: shows the disabled state", async () => {
      host.control.disable();
      await fixture.whenStable();

      expect(input.disabled).toBe(true);
      expect(hostElement.classList).toContain("cube-toggle-switch--disabled");
    });
  });

  describe("click", () => {
    it("by default: turns the control on as a dirty change", async () => {
      // Space arrives as a native click.
      input.click();
      await fixture.whenStable();
      expect(host.control.value).toBe(true);
      expect(host.control.dirty).toBe(true);
    });

    it("listener that writes the old value back: leaves the switch off", async () => {
      host.control.valueChanges.subscribe((value) => {
        if (value)
          host.control.setValue(false, { emitEvent: false });
      });

      input.click();
      await fixture.whenStable();

      expect(host.control.value).toBe(false);
      expect(input.checked).toBe(false);
    });
  });

  describe("keydown", () => {
    it("Enter: toggles the control", async () => {
      host.control.setValue(true);
      await fixture.whenStable();

      keydown("Enter");
      await fixture.whenStable();
      expect(host.control.value).toBe(false);
      expect(input.checked).toBe(false);
    });

    it("Enter: cancels the default action", async () => {
      const event = keydown("Enter");

      await fixture.whenStable();
      expect(event.defaultPrevented).toBe(true);
    });

    it("Enter on a disabled control: keeps the value", async () => {
      host.control.disable();
      await fixture.whenStable();

      keydown("Enter");
      await fixture.whenStable();
      expect(host.control.value).toBe(false);
    });
  });

  describe("focus", () => {
    it("by default: marks the host focused", async () => {
      input.dispatchEvent(new Event("focus"));
      await fixture.whenStable();
      expect(hostElement.classList).toContain("cube-toggle-switch--focus");
    });
  });

  describe("blur", () => {
    it("after focus: removes the focus marker", async () => {
      input.dispatchEvent(new Event("focus"));
      await fixture.whenStable();

      input.dispatchEvent(new Event("blur"));
      await fixture.whenStable();

      expect(hostElement.classList).not.toContain("cube-toggle-switch--focus");
    });
  });

  describe("[label]", () => {
    it("set: renders a label linked to the native input", () => {
      const label: HTMLLabelElement = fixture.nativeElement.querySelector(".cube-toggle-switch__label");

      expect(label.textContent).toBe("Notifications");
      expect(label.getAttribute("for")).toBe("notify");
    });
  });

  describe("[inputId]", () => {
    it("set: lands on the native input", () => {
      expect(input.id).toBe("notify");
    });
  });

  describe("[readonly]", () => {
    beforeEach(async () => {
      host.readonly.set(true);
      await fixture.whenStable();
    });

    it("set: exposes aria-disabled instead of aria-readonly", () => {
      expect(input.getAttribute("aria-disabled")).toBe("true");
      expect(input.hasAttribute("aria-readonly")).toBe(false);
    });

    it("set: ignores click and Enter", async () => {
      input.click();
      keydown("Enter");
      await fixture.whenStable();

      expect(host.control.value).toBe(false);
      expect(input.checked).toBe(false);
    });
  });
});

describe("ToggleSwitchComponent with custom values", () => {
  let fixture: ComponentFixture<CustomValueHostComponent>;
  let host: CustomValueHostComponent;
  let input: HTMLInputElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CustomValueHostComponent] }).compileComponents();
    fixture = TestBed.createComponent(CustomValueHostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    input = fixture.nativeElement.querySelector("input");
  });

  describe("[ariaLabelledBy]", () => {
    it("set: labels the native input with the external element", () => {
      expect(input.getAttribute("aria-labelledby")).toBe("status-label");
    });
  });

  describe("[trueValue], [falseValue]", () => {
    it("null from the form: stays off", () => {
      // null from the form means "off".
      expect(input.checked).toBe(false);
    });

    it("trueValue from the form: shows the checked state", async () => {
      host.control.setValue("on");
      await fixture.whenStable();
      expect(input.checked).toBe(true);
      expect(fixture.nativeElement.querySelector("cube-toggle-switch").classList).toContain("cube-toggle-switch--checked");
    });

    it("click: writes the matching value back", async () => {
      host.control.setValue("on");
      await fixture.whenStable();

      input.click();
      await fixture.whenStable();
      expect(host.control.value).toBe("off");

      input.click();
      await fixture.whenStable();
      expect(host.control.value).toBe("on");
    });
  });
});
