import { Component } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { RadioButtonComponent } from "./radio-button.component";

@Component({
  imports: [RadioButtonComponent, ReactiveFormsModule],
  template: `
    <cube-radio-button name="role" label="Top" value="top" [formControl]="control" />
    <cube-radio-button name="role" label="Mid" value="mid" [formControl]="control" />
    <cube-radio-button name="role" label="Bot" value="bot" [formControl]="control" [disabled]="true" />
    <cube-radio-button name="other" label="Readonly" value="ro" [readonly]="true" [formControl]="other" />
  `,
})
class HostComponent {
  public readonly control = new FormControl<string | null>(null, { validators: [Validators.required] });
  public readonly other = new FormControl<string | null>(null);
}

describe("RadioButtonComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const hosts = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll("cube-radio-button[name=role]"));
  const inputs = (): HTMLInputElement[] => Array.from(fixture.nativeElement.querySelectorAll("cube-radio-button[name=role] input"));

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe("[name]", () => {
    it("by default: renders native radios sharing the name", () => {
      expect(inputs().map((input) => input.type)).toEqual(["radio", "radio", "radio"]);
      expect(inputs().map((input) => input.name)).toEqual(["role", "role", "role"]);
    });
  });

  describe("[label]", () => {
    it("by default: renders the text in a label linked by id", () => {
      const labels: HTMLLabelElement[] = Array.from(fixture.nativeElement.querySelectorAll("cube-radio-button[name=role] .cube-radio-button__label"));

      expect(labels.map((label) => label.textContent)).toEqual(["Top", "Mid", "Bot"]);
      expect(labels[1].getAttribute("for")).toBe(inputs()[1].id);
    });
  });

  describe("[disabled]", () => {
    it("set: marks the host disabled", () => {
      expect(hosts()[2].classList).toContain("cube-radio-button--disabled");
    });

    it("set: ignores a click", async () => {
      inputs()[2].click();
      await fixture.whenStable();
      expect(host.control.value).toBeNull();
    });
  });

  describe("[readonly]", () => {
    let input: HTMLInputElement;

    beforeEach(() => {
      input = fixture.nativeElement.querySelector("cube-radio-button[name=other] input");
    });

    it("set: stays focusable while announced via aria-disabled", () => {
      expect(input.disabled).toBe(false);
      expect(input.getAttribute("aria-disabled")).toBe("true");
      expect(input.hasAttribute("aria-readonly")).toBe(false);
    });

    it("set: ignores a click", async () => {
      input.click();
      await fixture.whenStable();
      expect(host.other.value).toBeNull();
      expect(input.checked).toBe(false);
    });
  });

  describe("form control", () => {
    it("value set from outside: checks the matching radio", async () => {
      expect(inputs().map((input) => input.checked)).toEqual([false, false, false]);

      host.control.setValue("mid");
      await fixture.whenStable();

      expect(inputs().map((input) => input.checked)).toEqual([false, true, false]);
      expect(hosts()[1].classList).toContain("cube-radio-button--checked");
      expect(hosts()[0].classList).not.toContain("cube-radio-button--checked");
    });

    it("disabled: disables every radio", async () => {
      host.control.disable();
      await fixture.whenStable();
      expect(inputs().map((input) => input.disabled)).toEqual([true, true, true]);
    });

    it("touched and invalid: marks every radio invalid", async () => {
      expect(hosts()[0].classList).not.toContain("cube-radio-button--invalid");

      inputs()[0].dispatchEvent(new Event("blur"));
      await fixture.whenStable();

      expect(host.control.touched).toBe(true);
      expect(hosts().map((el) => el.classList.contains("cube-radio-button--invalid"))).toEqual([true, true, true]);
      expect(inputs()[1].getAttribute("aria-invalid")).toBe("true");
    });
  });

  describe("click", () => {
    it("no selection: writes the value to the dirty control", async () => {
      inputs()[0].click();
      await fixture.whenStable();
      expect(host.control.value).toBe("top");
      expect(host.control.dirty).toBe(true);
      expect(hosts().map((el) => el.classList.contains("cube-radio-button--checked"))).toEqual([true, false, false]);
    });

    it("sibling selected: moves the selection", async () => {
      inputs()[0].click();
      await fixture.whenStable();

      inputs()[1].click();
      await fixture.whenStable();
      expect(host.control.value).toBe("mid");
      expect(inputs().map((input) => input.checked)).toEqual([false, true, false]);
      expect(hosts().map((el) => el.classList.contains("cube-radio-button--checked"))).toEqual([false, true, false]);
    });

    it("listener that writes the old value back: leaves the radio unchecked", async () => {
      host.control.valueChanges.subscribe((value) => {
        if (value === "mid")
          host.control.setValue(null, { emitEvent: false });
      });

      inputs()[1].click();
      await fixture.whenStable();

      expect(host.control.value).toBeNull();
      expect(inputs()[1].checked).toBe(false);
    });

    it("radio selected earlier: selects it again", async () => {
      inputs()[0].click();
      await fixture.whenStable();

      inputs()[1].click();
      await fixture.whenStable();

      // Selecting the first one again must work (its stale state used to swallow the click).
      inputs()[0].click();
      await fixture.whenStable();
      expect(host.control.value).toBe("top");
      expect(hosts().map((el) => el.classList.contains("cube-radio-button--checked"))).toEqual([true, false, false]);
    });
  });

  describe("focus", () => {
    it("by default: marks the host focused", async () => {
      inputs()[0].dispatchEvent(new Event("focus"));
      await fixture.whenStable();
      expect(hosts()[0].classList).toContain("cube-radio-button--focus");
    });
  });

  describe("blur", () => {
    it("focused radio: removes the focus mark", async () => {
      inputs()[0].dispatchEvent(new Event("focus"));
      await fixture.whenStable();

      inputs()[0].dispatchEvent(new Event("blur"));
      await fixture.whenStable();
      expect(hosts()[0].classList).not.toContain("cube-radio-button--focus");
    });
  });
});
