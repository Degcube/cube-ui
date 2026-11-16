import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { CubeIconName } from "../../helpers/icons";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { InputTextComponent } from "./input-text.component";
import { InputTextIconPosition, InputTextInputMode, InputTextType } from "./input-text.types";

@Component({
  imports: [InputTextComponent, ReactiveFormsModule],
  template: `
    <cube-input-text
      label="Name"
      placeholder="Your name"
      name="name"
      [type]="type()"
      [size]="size()"
      [variant]="variant()"
      [readonly]="readonly()"
      [maxlength]="maxlength()"
      [inputmode]="inputmode()"
      [autocomplete]="autocomplete()"
      [block]="block()"
      [formControl]="control" />
    <label for="external">External</label>
    <cube-input-text
      id="bare"
      inputId="external"
      ariaLabel="Bare field"
      ariaLabelledBy="hint"
      ariaDescribedBy="help error"
      [required]="true"
      [autofocus]="true"
      [invalid]="forcedInvalid()" />
    <cube-input-text id="disabled-input" [disabled]="true" />
    <cube-input-text id="with-icon" label="Search" [icon]="icon()" [iconPosition]="iconPosition()" [size]="size()" />
  `,
})
class HostComponent {
  public readonly control = new FormControl<string>("", { nonNullable: true, validators: [Validators.required] });
  public readonly type = signal<InputTextType>("text");
  public readonly size = signal<CubeSize>("md");
  public readonly variant = signal<CubeVariant>("outlined");
  public readonly readonly = signal<boolean>(false);
  public readonly maxlength = signal<number | null>(null);
  public readonly inputmode = signal<InputTextInputMode>("");
  public readonly autocomplete = signal<string>("off");
  public readonly block = signal<boolean>(false);
  public readonly forcedInvalid = signal<boolean>(false);
  public readonly icon = signal<CubeIconName | null>("search");
  public readonly iconPosition = signal<InputTextIconPosition>("left");
}

describe("InputTextComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let hostElement: HTMLElement;
  let input: HTMLInputElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    hostElement = fixture.nativeElement.querySelector("cube-input-text");
    input = hostElement.querySelector("input") as HTMLInputElement;
  });

  describe("form control", () => {
    it("by default: links the label to the native input inside the control wrapper", () => {
      const label: HTMLLabelElement = hostElement.querySelector("label") as HTMLLabelElement;

      expect(hostElement.classList).toContain("cube-input-text");
      expect(label.classList).toContain("cube-input-text__label");
      expect(label.textContent).toContain("Name");
      expect(label.getAttribute("for")).toBe(input.id);
      expect(input.id).toMatch(/^cube-input-text-\d+$/);
      expect(hostElement.querySelector(":scope > .cube-input-text__control > input.cube-input-text__field")).toBe(input);
      expect(input.placeholder).toBe("Your name");
      expect(input.name).toBe("name");
      expect(input.type).toBe("text");
      expect(input.getAttribute("autocomplete")).toBe("off");
    });

    it("value set from outside: shows it in the input of a filled host", async () => {
      expect(hostElement.classList).not.toContain("cube-input-text--filled");

      host.control.setValue("Cube");
      await fixture.whenStable();

      expect(input.value).toBe("Cube");
      expect(hostElement.classList).toContain("cube-input-text--filled");
    });

    it("value emptied from outside: empties the input without the filled mark", async () => {
      host.control.setValue("Cube");
      await fixture.whenStable();

      host.control.setValue("");
      await fixture.whenStable();
      expect(input.value).toBe("");
      expect(hostElement.classList).not.toContain("cube-input-text--filled");
    });

    it("touched and invalid: marks the host invalid", async () => {
      expect(hostElement.classList).not.toContain("cube-input-text--invalid");
      expect(input.getAttribute("aria-invalid")).toBeNull();

      input.dispatchEvent(new Event("blur"));
      await fixture.whenStable();

      expect(host.control.touched).toBe(true);
      expect(hostElement.classList).toContain("cube-input-text--invalid");
      expect(input.getAttribute("aria-invalid")).toBe("true");
    });

    it("valid again: removes the invalid mark", async () => {
      input.dispatchEvent(new Event("blur"));
      await fixture.whenStable();

      host.control.setValue("valid now");
      await fixture.whenStable();
      expect(hostElement.classList).not.toContain("cube-input-text--invalid");
    });

    it("disabled: disables the input", async () => {
      host.control.disable();
      await fixture.whenStable();

      expect(input.disabled).toBe(true);
      expect(hostElement.classList).toContain("cube-input-text--disabled");
    });
  });

  describe("[label]", () => {
    it("empty: omits the label element", () => {
      const bare: HTMLElement = fixture.nativeElement.querySelector("#bare");

      expect(bare.querySelector("label")).toBeNull();
    });
  });

  describe("[icon]", () => {
    let iconHost: HTMLElement;

    const icon = (): HTMLElement | null => iconHost.querySelector(":scope > .cube-input-text__control > cube-icon.cube-input-text__icon");

    beforeEach(() => {
      iconHost = fixture.nativeElement.querySelector("#with-icon");
    });

    it("set: renders a decorative icon inside the control, next to the label", () => {
      expect(iconHost.querySelector(":scope > .cube-input-text__label")).not.toBeNull();
      expect(icon()?.getAttribute("aria-hidden")).toBe("true");
      expect(iconHost.classList).toContain("cube-input-text--icon-left");
      expect(iconHost.classList).not.toContain("cube-input-text--icon-right");
    });

    it("null: removes the icon with its position modifier", async () => {
      host.iconPosition.set("right");
      await fixture.whenStable();

      host.icon.set(null);
      await fixture.whenStable();
      expect(icon()).toBeNull();
      expect(iconHost.classList).not.toContain("cube-input-text--icon-right");
    });
  });

  describe("[iconPosition]", () => {
    it("right: swaps the position modifier", async () => {
      const iconHost: HTMLElement = fixture.nativeElement.querySelector("#with-icon");

      host.iconPosition.set("right");
      await fixture.whenStable();
      expect(iconHost.classList).toContain("cube-input-text--icon-right");
      expect(iconHost.classList).not.toContain("cube-input-text--icon-left");
    });
  });

  describe("[size]", () => {
    it("changed: swaps the size modifier", async () => {
      expect(hostElement.classList).not.toContain("cube-input-text--sm");

      host.size.set("sm");
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-input-text--sm");

      host.size.set("lg");
      await fixture.whenStable();
      expect(hostElement.classList).toContain("cube-input-text--lg");
      expect(hostElement.classList).not.toContain("cube-input-text--sm");
    });

    it("lg with an icon: sets the size modifier", async () => {
      const iconHost: HTMLElement = fixture.nativeElement.querySelector("#with-icon");

      host.size.set("lg");
      await fixture.whenStable();
      expect(iconHost.classList).toContain("cube-input-text--lg");
    });
  });

  describe("[variant]", () => {
    it("filled: sets the variant modifier", async () => {
      expect(hostElement.classList).not.toContain("cube-input-text--variant-filled");

      host.variant.set("filled");
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-input-text--variant-filled");
    });
  });

  describe("[block]", () => {
    it("true: sets the block modifier", async () => {
      host.block.set(true);
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-input-text--block");
    });
  });

  describe("[invalid]", () => {
    it("true: marks the host invalid", async () => {
      const bare: HTMLElement = fixture.nativeElement.querySelector("#bare");

      expect(bare.classList).not.toContain("cube-input-text--invalid");

      host.forcedInvalid.set(true);
      await fixture.whenStable();

      expect(bare.classList).toContain("cube-input-text--invalid");
      expect(bare.querySelector("input")?.getAttribute("aria-invalid")).toBe("true");
    });
  });

  describe("[disabled]", () => {
    it("true: disables the input", () => {
      const disabled: HTMLElement = fixture.nativeElement.querySelector("#disabled-input");

      expect(disabled.classList).toContain("cube-input-text--disabled");
      expect(disabled.querySelector("input")?.disabled).toBe(true);
    });
  });

  describe("[type]", () => {
    it("email: forwards it to the input", async () => {
      host.type.set("email");
      await fixture.whenStable();

      expect(input.type).toBe("email");
    });
  });

  describe("[readonly]", () => {
    it("true: makes the input read-only", async () => {
      expect(input.readOnly).toBe(false);
      expect(hostElement.classList).not.toContain("cube-input-text--readonly");

      host.readonly.set(true);
      await fixture.whenStable();

      expect(input.readOnly).toBe(true);
      expect(hostElement.classList).toContain("cube-input-text--readonly");
    });
  });

  describe("[maxlength]", () => {
    it("set: forwards the limit to the input", async () => {
      expect(input.getAttribute("maxlength")).toBeNull();

      host.maxlength.set(10);
      await fixture.whenStable();

      expect(input.getAttribute("maxlength")).toBe("10");
    });
  });

  describe("[inputmode]", () => {
    it("email: forwards it to the input", async () => {
      expect(input.getAttribute("inputmode")).toBeNull();

      host.inputmode.set("email");
      await fixture.whenStable();

      expect(input.getAttribute("inputmode")).toBe("email");
    });
  });

  describe("[autocomplete]", () => {
    it("email: forwards it to the input", async () => {
      host.autocomplete.set("email");
      await fixture.whenStable();

      expect(input.getAttribute("autocomplete")).toBe("email");
    });
  });

  describe("[inputId]", () => {
    it("set: replaces the generated id", () => {
      const bare: HTMLInputElement = fixture.nativeElement.querySelector("#bare input");

      expect(bare.id).toBe("external");
    });
  });

  describe("[ariaLabel]", () => {
    it("set: names only its own field", () => {
      const bare: HTMLInputElement = fixture.nativeElement.querySelector("#bare input");

      expect(bare.getAttribute("aria-label")).toBe("Bare field");
      expect(input.getAttribute("aria-label")).toBeNull();
    });
  });

  describe("[ariaDescribedBy]", () => {
    it("set: links the descriptions to its own field only", () => {
      const bare: HTMLInputElement = fixture.nativeElement.querySelector("#bare input");

      expect(bare.getAttribute("aria-describedby")).toBe("help error");
      expect(input.hasAttribute("aria-describedby")).toBe(false);
    });
  });

  describe("[required]", () => {
    it("true: marks its own native field required", () => {
      const bare: HTMLInputElement = fixture.nativeElement.querySelector("#bare input");

      expect(bare.required).toBe(true);
      expect(input.required).toBe(false);
    });
  });

  describe("[ariaLabelledBy]", () => {
    it("set: links only its own field", () => {
      const bare: HTMLInputElement = fixture.nativeElement.querySelector("#bare input");

      expect(bare.getAttribute("aria-labelledby")).toBe("hint");
      expect(input.getAttribute("aria-labelledby")).toBeNull();
    });
  });

  describe("[autofocus]", () => {
    it("true: focuses the field", () => {
      const bare: HTMLInputElement = fixture.nativeElement.querySelector("#bare input");

      expect(document.activeElement).toBe(bare);
    });
  });

  describe("input", () => {
    beforeEach(async () => {
      input.value = "typed";
      input.dispatchEvent(new Event("input"));
      await fixture.whenStable();
    });

    it("typed text: updates the control as dirty on a filled host", () => {
      expect(host.control.value).toBe("typed");
      expect(host.control.dirty).toBe(true);
      expect(hostElement.classList).toContain("cube-input-text--filled");
    });
  });
});
