import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { CUBE_ICONS } from "../../helpers/icons";
import { CubeSize } from "../../interfaces/cube-size";
import { ButtonIconPosition } from "../button/button.types";
import { ToggleButtonComponent } from "./toggle-button.component";

@Component({
  imports: [ToggleButtonComponent, ReactiveFormsModule],
  template: `<cube-toggle-button
    [onLabel]="onLabel()"
    [offLabel]="offLabel()"
    onIcon="check"
    offIcon="x"
    inputId="toggle"
    [ariaLabel]="ariaLabel()"
    [iconPos]="iconPos()"
    [size]="size()"
    [formControl]="control"
    [allowEmpty]="allowEmpty()"
    [readonly]="readonly()"
    [fixedWidth]="fixedWidth()" />`,
})
class HostComponent {
  public readonly control = new FormControl<boolean>(false, { nonNullable: true, validators: [Validators.requiredTrue] });
  public readonly onLabel = signal("Locked");
  public readonly offLabel = signal("Unlocked");
  public readonly ariaLabel = signal("");
  public readonly iconPos = signal<ButtonIconPosition>("left");
  public readonly size = signal<CubeSize>("md");
  public readonly allowEmpty = signal(true);
  public readonly readonly = signal(false);
  public readonly fixedWidth = signal(false);
}

describe("ToggleButtonComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let hostElement: HTMLElement;
  let button: HTMLButtonElement;

  const icon = (): HTMLElement | null => fixture.nativeElement.querySelector(".cube-button__icon");

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    hostElement = fixture.nativeElement.querySelector("cube-toggle-button");
    button = fixture.nativeElement.querySelector("button");
  });

  describe("form control", () => {
    it("off: shows the off state on a native default block button", () => {
      expect(button.getAttribute("type")).toBe("button");
      expect(button.getAttribute("aria-pressed")).toBe("false");
      expect(button.textContent).toContain("Unlocked");
      expect(icon()?.querySelector("path")?.getAttribute("d")).toBe(CUBE_ICONS.x[0]);
      expect(button.classList).toContain("cube-toggle-button__button");
      expect(button.classList).toContain("cube-button--default");
      expect(button.classList).toContain("cube-button--block");
    });

    it("on: shows the on state on a primary button", async () => {
      host.control.setValue(true);
      await fixture.whenStable();

      expect(button.classList).toContain("cube-button--primary");
      expect(button.classList).not.toContain("cube-button--default");
      expect(button.getAttribute("aria-pressed")).toBe("true");
      expect(button.textContent).toContain("Locked");
      expect(icon()?.querySelector("path")?.getAttribute("d")).toBe(CUBE_ICONS.check[0]);
      expect(hostElement.classList).toContain("cube-toggle-button--checked");
    });

    it("touched and invalid: marks the host invalid", async () => {
      expect(hostElement.classList).not.toContain("cube-toggle-button--invalid");

      button.dispatchEvent(new Event("blur"));
      await fixture.whenStable();

      expect(host.control.touched).toBe(true);
      expect(hostElement.classList).toContain("cube-toggle-button--invalid");
      expect(button.getAttribute("aria-invalid")).toBe("true");
    });

    it("disabled: shows the disabled state", async () => {
      host.control.disable();
      await fixture.whenStable();

      expect(button.disabled).toBe(true);
      expect(hostElement.classList).toContain("cube-toggle-button--disabled");
    });
  });

  describe("click", () => {
    it("repeated: toggles the value", async () => {
      // Enter and Space arrive as native clicks.
      button.click();
      await fixture.whenStable();
      expect(host.control.value).toBe(true);

      button.click();
      await fixture.whenStable();
      expect(host.control.value).toBe(false);
    });

    it("by default: marks the control dirty", async () => {
      button.click();
      await fixture.whenStable();
      expect(host.control.dirty).toBe(true);
    });

    it("readonly: keeps the value", async () => {
      host.readonly.set(true);
      await fixture.whenStable();

      button.click();
      await fixture.whenStable();
      expect(host.control.value).toBe(false);
    });

    it("disabled: keeps the value", async () => {
      host.control.disable();
      await fixture.whenStable();

      button.click();
      await fixture.whenStable();
      expect(host.control.value).toBe(false);
    });
  });

  describe("[allowEmpty]", () => {
    it("false: keeps the button on once it is on", async () => {
      host.allowEmpty.set(false);
      button.click();
      await fixture.whenStable();
      expect(host.control.value).toBe(true);

      button.click();
      await fixture.whenStable();
      expect(host.control.value).toBe(true);
    });
  });

  describe("[readonly]", () => {
    it("set: marks the button aria-disabled without disabling it", async () => {
      host.readonly.set(true);
      await fixture.whenStable();

      expect(button.getAttribute("aria-disabled")).toBe("true");
      expect(button.hasAttribute("aria-readonly")).toBe(false);
      expect(button.classList).toContain("cube-button--readonly");
      expect(button.disabled).toBe(false);
    });

    it("set before the first render: exposes aria-disabled", async () => {
      const readonlyFixture = TestBed.createComponent(HostComponent);

      readonlyFixture.componentInstance.readonly.set(true);
      await readonlyFixture.whenStable();

      expect(readonlyFixture.nativeElement.querySelector("button").getAttribute("aria-disabled")).toBe("true");
    });

    it("control enabled again: keeps aria-disabled until readonly ends", async () => {
      host.readonly.set(true);
      host.control.disable();
      await fixture.whenStable();
      expect(button.getAttribute("aria-disabled")).toBe("true");

      host.control.enable();
      await fixture.whenStable();
      expect(button.getAttribute("aria-disabled")).toBe("true");

      host.readonly.set(false);
      await fixture.whenStable();
      expect(button.hasAttribute("aria-disabled")).toBe(false);
    });
  });

  describe("[size]", () => {
    it("lg: passes the size to the button", async () => {
      host.size.set("lg");
      await fixture.whenStable();

      expect(button.classList).toContain("cube-button--lg");
    });
  });

  describe("[iconPos]", () => {
    it("right: renders the icon after the label", async () => {
      host.iconPos.set("right");
      await fixture.whenStable();

      expect(button.lastElementChild).toBe(icon());
    });
  });

  describe("[inputId]", () => {
    it("set: lands on the native button", () => {
      expect(button.id).toBe("toggle");
    });
  });

  describe("[ariaLabel]", () => {
    it("set: lands on the native button", async () => {
      host.ariaLabel.set("Lock");
      await fixture.whenStable();

      expect(button.getAttribute("aria-label")).toBe("Lock");
    });
  });

  describe("[onLabel], [offLabel]", () => {
    it("empty label of the current state: renders an icon-only button", async () => {
      expect(button.classList).not.toContain("cube-button--icon-only");

      host.onLabel.set("");
      host.offLabel.set("");
      await fixture.whenStable();
      expect(button.classList).toContain("cube-button--icon-only");

      host.offLabel.set("Unlocked");
      await fixture.whenStable();
      expect(button.classList).not.toContain("cube-button--icon-only");

      host.control.setValue(true);
      await fixture.whenStable();
      expect(button.classList).toContain("cube-button--icon-only");
    });
  });

  describe("[fixedWidth]", () => {
    it("empty label of the current state: stays out of icon-only, because the ghost labels reserve the width", async () => {
      host.onLabel.set("");
      host.control.setValue(true);
      host.fixedWidth.set(true);
      await fixture.whenStable();

      expect(button.classList).not.toContain("cube-button--icon-only");
    });

    it("set: renders hidden copies of both labels", async () => {
      const ghosts = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-toggle-button__label--ghost"));

      expect(ghosts()).toHaveLength(0);

      host.fixedWidth.set(true);
      await fixture.whenStable();

      expect(ghosts().map((ghost) => ghost.textContent)).toEqual(["Locked", "Unlocked"]);
      expect(ghosts().every((ghost) => ghost.getAttribute("aria-hidden") === "true")).toBe(true);
    });
  });
});
