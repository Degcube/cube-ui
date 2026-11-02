import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { CheckboxComponent } from "./checkbox.component";

@Component({
  imports: [CheckboxComponent, ReactiveFormsModule],
  template: `<cube-checkbox
      label="Accept"
      name="terms"
      [size]="size()"
      [variant]="variant()"
      [block]="block()"
      [required]="required()"
      [tabindex]="tabindex()"
      [formControl]="control"
      [indeterminate]="indeterminate()"
      [readonly]="readonly()"
      >terms</cube-checkbox
    >
    <label for="external">External</label>
    <cube-checkbox id="bare" inputId="external" ariaLabel="Bare box" [autofocus]="true" />
    <cube-checkbox id="custom" label="Custom values" trueValue="yes" falseValue="no" [formControl]="customControl" />
    <cube-checkbox id="top" label="Top" [binary]="false" value="top" [formControl]="rolesControl" />
    <cube-checkbox id="mid" label="Mid" [binary]="false" value="mid" [formControl]="rolesControl" />
    <cube-checkbox id="valueless" label="No value" [binary]="false" [formControl]="valuelessControl" />`,
})
class HostComponent {
  public readonly control = new FormControl<boolean>(false, { nonNullable: true, validators: [Validators.requiredTrue] });
  public readonly customControl = new FormControl<string>("no", { nonNullable: true });
  public readonly rolesControl = new FormControl<string[] | null>(["mid"]);
  public readonly valuelessControl = new FormControl<string[]>(["mid"], { nonNullable: true });
  public readonly indeterminate = signal(false);
  public readonly readonly = signal(false);
  public readonly required = signal(false);
  public readonly block = signal(false);
  public readonly tabindex = signal(0);
  public readonly size = signal<CubeSize>("md");
  public readonly variant = signal<CubeVariant>("outlined");
}

@Component({
  imports: [CheckboxComponent],
  template: `<cube-checkbox ariaLabel="Row" [checked]="checked()" (change)="changes = changes + 1" />`,
})
class CheckedHostComponent {
  public readonly checked = signal(false);
  public changes = 0;
}

describe("CheckboxComponent", () => {
  describe("[checked]", () => {
    it("true without a form control: shows the box as checked", async () => {
      const fixture = TestBed.createComponent(CheckedHostComponent);

      fixture.componentInstance.checked.set(true);
      await fixture.whenStable();

      expect(fixture.nativeElement.querySelector("input").checked).toBe(true);
      expect(fixture.nativeElement.querySelector("cube-checkbox").classList).toContain("cube-checkbox--checked");
    });

    it("click the parent answers with no change: keeps the bound state and reports the click", async () => {
      const fixture = TestBed.createComponent(CheckedHostComponent);

      await fixture.whenStable();

      const input: HTMLInputElement = fixture.nativeElement.querySelector("input");

      input.click();
      await fixture.whenStable();

      expect(input.checked).toBe(false);
      expect(fixture.componentInstance.changes).toBe(1);
    });
  });
});

describe("CheckboxComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let hostElement: HTMLElement;
  let input: HTMLInputElement;

  const query = (id: string): { element: HTMLElement; input: HTMLInputElement } => {
    const element: HTMLElement = fixture.nativeElement.querySelector(`#${id}`);

    return { element, input: element.querySelector("input") as HTMLInputElement };
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    hostElement = fixture.nativeElement.querySelector("cube-checkbox");
    input = hostElement.querySelector("input") as HTMLInputElement;
  });

  describe("form control", () => {
    it("by default: renders an unchecked native checkbox", () => {
      expect(input.type).toBe("checkbox");
      expect(input.checked).toBe(false);
      expect(hostElement.classList).not.toContain("cube-checkbox--checked");
    });

    it("value set from outside: shows the checked state", async () => {
      host.control.setValue(true);
      await fixture.whenStable();

      expect(input.checked).toBe(true);
      expect(hostElement.classList).toContain("cube-checkbox--checked");
      expect(hostElement.querySelector(".cube-checkbox__icon")).not.toBeNull();
    });

    it("touched and invalid: marks the host invalid", async () => {
      expect(hostElement.classList).not.toContain("cube-checkbox--invalid");

      input.dispatchEvent(new Event("blur"));
      await fixture.whenStable();

      expect(host.control.touched).toBe(true);
      expect(hostElement.classList).toContain("cube-checkbox--invalid");
      expect(input.getAttribute("aria-invalid")).toBe("true");
    });

    it("disabled: shows the disabled state", async () => {
      host.control.disable();
      await fixture.whenStable();

      expect(input.disabled).toBe(true);
      expect(hostElement.classList).toContain("cube-checkbox--disabled");
    });
  });

  describe("click", () => {
    it("on the input: turns the control on as a dirty change", async () => {
      // Space arrives as a native click.
      input.click();
      await fixture.whenStable();
      expect(host.control.value).toBe(true);
      expect(host.control.dirty).toBe(true);
    });

    it("on the label: toggles the control", async () => {
      host.control.setValue(true);
      await fixture.whenStable();

      const label: HTMLLabelElement = hostElement.querySelector(".cube-checkbox__label") as HTMLLabelElement;

      label.click();
      await fixture.whenStable();
      expect(host.control.value).toBe(false);
    });

    it("readonly: keeps the value", async () => {
      host.readonly.set(true);
      await fixture.whenStable();

      input.click();
      await fixture.whenStable();

      expect(input.checked).toBe(false);
      expect(host.control.value).toBe(false);
    });
  });

  describe("focus", () => {
    it("by default: marks the host focused", async () => {
      input.dispatchEvent(new Event("focus"));
      await fixture.whenStable();
      expect(hostElement.classList).toContain("cube-checkbox--focus");
    });
  });

  describe("blur", () => {
    it("after focus: removes the focus marker", async () => {
      input.dispatchEvent(new Event("focus"));
      await fixture.whenStable();

      input.dispatchEvent(new Event("blur"));
      await fixture.whenStable();

      expect(hostElement.classList).not.toContain("cube-checkbox--focus");
    });
  });

  describe("[label]", () => {
    it("with projected content: renders both in a label linked to the native input", () => {
      const label: HTMLLabelElement = hostElement.querySelector(".cube-checkbox__label") as HTMLLabelElement;

      expect(label.textContent).toBe("Acceptterms");
      expect(label.getAttribute("for")).toBe(input.id);
    });
  });

  describe("[inputId]", () => {
    it("by default: generates an id", () => {
      expect(input.id).toMatch(/^cube-checkbox-\d+$/);
    });

    it("set: replaces the generated id, so external labels can link to it", () => {
      const bare = query("bare");

      expect(bare.input.id).toBe("external");
    });
  });

  describe("[ariaLabel]", () => {
    it("by default: sets no aria-label", () => {
      expect(input.getAttribute("aria-label")).toBeNull();
    });

    it("set: labels the native input", () => {
      const bare = query("bare");

      expect(bare.input.getAttribute("aria-label")).toBe("Bare box");
    });
  });

  describe("[autofocus]", () => {
    it("true: focuses the native input on render", () => {
      const bare = query("bare");

      expect(document.activeElement).toBe(bare.input);
    });
  });

  describe("[name]", () => {
    it("set: lands on the native input", () => {
      expect(input.name).toBe("terms");
    });
  });

  describe("[size]", () => {
    it("by default: adds no size class", () => {
      expect(hostElement.classList).not.toContain("cube-checkbox--sm");
      expect(hostElement.classList).not.toContain("cube-checkbox--lg");
    });

    it("changed: replaces the size class", async () => {
      host.size.set("sm");
      await fixture.whenStable();
      expect(hostElement.classList).toContain("cube-checkbox--sm");

      host.size.set("lg");
      await fixture.whenStable();
      expect(hostElement.classList).toContain("cube-checkbox--lg");
      expect(hostElement.classList).not.toContain("cube-checkbox--sm");
    });
  });

  describe("[variant]", () => {
    it("filled: adds the variant class", async () => {
      host.variant.set("filled");
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-checkbox--variant-filled");
    });
  });

  describe("[block]", () => {
    it("set: adds the block class", async () => {
      host.block.set(true);
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-checkbox--block");
    });
  });

  describe("[required]", () => {
    it("set: marks the native input required", async () => {
      expect(input.required).toBe(false);

      host.required.set(true);
      await fixture.whenStable();

      expect(input.required).toBe(true);
    });
  });

  describe("[tabindex]", () => {
    it("changed: lands on the native input", async () => {
      expect(input.tabIndex).toBe(0);

      host.tabindex.set(-1);
      await fixture.whenStable();

      expect(input.tabIndex).toBe(-1);
    });
  });

  describe("[trueValue], [falseValue]", () => {
    it("trueValue from the form: checks the box", async () => {
      const custom = query("custom");

      expect(custom.input.checked).toBe(false);

      host.customControl.setValue("yes");
      await fixture.whenStable();
      expect(custom.input.checked).toBe(true);
      expect(custom.element.classList).toContain("cube-checkbox--checked");
    });

    it("click: writes the matching value back", async () => {
      const custom = query("custom");

      host.customControl.setValue("yes");
      await fixture.whenStable();

      custom.input.click();
      await fixture.whenStable();
      expect(host.customControl.value).toBe("no");
      expect(custom.input.checked).toBe(false);

      custom.input.click();
      await fixture.whenStable();
      expect(host.customControl.value).toBe("yes");
    });
  });

  describe("[binary]", () => {
    it("false: checks the box whose value is in the array", () => {
      const top = query("top");
      const mid = query("mid");

      expect(top.input.checked).toBe(false);
      expect(mid.input.checked).toBe(true);
    });

    it("false, click on an unchecked box: adds its value", async () => {
      const top = query("top");
      const mid = query("mid");

      top.input.click();
      await fixture.whenStable();
      expect(host.rolesControl.value).toEqual(["mid", "top"]);
      expect(top.input.checked).toBe(true);
      expect(mid.input.checked).toBe(true);
    });

    it("false, click on a checked box: removes its value", async () => {
      const top = query("top");
      const mid = query("mid");

      top.input.click();
      await fixture.whenStable();

      mid.input.click();
      await fixture.whenStable();
      expect(host.rolesControl.value).toEqual(["top"]);
      expect(mid.input.checked).toBe(false);
    });

    it("false, click on a box without a value: keeps the array and the box unchecked", async () => {
      const valueless = query("valueless");

      valueless.input.click();
      await fixture.whenStable();

      expect(host.valuelessControl.value).toEqual(["mid"]);
      expect(valueless.input.checked).toBe(false);
    });

    it("false, null form value: counts as nothing selected", async () => {
      const top = query("top");

      top.input.click();
      await fixture.whenStable();

      // A null form value counts as "nothing selected".
      host.rolesControl.reset();
      await fixture.whenStable();
      expect(host.rolesControl.value).toBeNull();
      expect(top.input.checked).toBe(false);
      top.input.click();
      await fixture.whenStable();
      expect(host.rolesControl.value).toEqual(["top"]);
    });
  });

  describe("[indeterminate]", () => {
    beforeEach(async () => {
      host.indeterminate.set(true);
      await fixture.whenStable();
    });

    it("set: shows the indeterminate state", () => {
      expect(input.indeterminate).toBe(true);
      expect(hostElement.classList).toContain("cube-checkbox--indeterminate");
    });

    it("click: leaves the indeterminate state for checked", async () => {
      input.click();
      await fixture.whenStable();

      expect(input.indeterminate).toBe(false);
      expect(hostElement.classList).not.toContain("cube-checkbox--indeterminate");
      expect(host.control.value).toBe(true);
    });
  });

  describe("[readonly]", () => {
    it("set: exposes aria-readonly", async () => {
      host.readonly.set(true);
      await fixture.whenStable();

      expect(input.getAttribute("aria-readonly")).toBe("true");
    });
  });
});
