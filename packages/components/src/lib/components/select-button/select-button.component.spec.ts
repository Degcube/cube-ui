import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { SelectOption } from "../../interfaces/select-option";
import { SelectButtonComponent } from "./select-button.component";

@Component({
  imports: [SelectButtonComponent, ReactiveFormsModule],
  template: `
    <cube-select-button
      [options]="options()"
      [formControl]="control"
      [multiple]="multiple()"
      [allowEmpty]="allowEmpty()"
      [compareWith]="compareWith()"
      ariaLabel="Alignment"
      (selectionChange)="lastSelection = $event" />
  `,
})
class HostComponent {
  public readonly options = signal<SelectOption<string>[]>([
    { label: "Left", value: "left", icon: "align-left" },
    { label: "Center", value: "center", disabled: true },
    { label: "Right", value: "right" },
  ]);
  public readonly control = new FormControl<string | string[] | null>(null, { validators: [Validators.required] });
  public readonly multiple = signal(false);
  public readonly allowEmpty = signal(true);
  public readonly compareWith = signal<(a: string, b: string) => boolean>((a, b) => a === b);
  public lastSelection: string | string[] | null = null;
}

describe("SelectButtonComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let hostElement: HTMLElement;

  const buttons = (): HTMLButtonElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-select-button__option"));
  const pressed = (): string[] => buttons().map((button) => button.getAttribute("aria-pressed") ?? "");
  const keydown = (button: HTMLButtonElement, key: string): void => {
    button.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    hostElement = fixture.nativeElement.querySelector("cube-select-button");
  });

  describe("[ariaLabel]", () => {
    it("set: labels the group", () => {
      expect(hostElement.getAttribute("role")).toBe("group");
      expect(hostElement.getAttribute("aria-label")).toBe("Alignment");
    });
  });

  describe("[options]", () => {
    it("by default: renders one labelled button per option with its icon and disabled state", () => {
      expect(buttons().map((button) => button.textContent?.trim())).toEqual(["Left", "Center", "Right"]);
      expect(buttons()[1].disabled).toBe(true);
      expect(buttons()[0].querySelector(".cube-select-button__icon")).not.toBeNull();
    });

    it("replaced by new objects of the same values: keeps the focused button and the selection", async () => {
      host.control.setValue("right");
      await fixture.whenStable();

      const button = buttons()[2];

      button.focus();
      host.options.set([
        { label: "Left", value: "left" },
        { label: "Center", value: "center" },
        { label: "Rechts", value: "right" },
      ]);

      await fixture.whenStable();
      expect(buttons()[2]).toBe(button);
      expect(document.activeElement).toBe(button);
      expect(button.textContent).toContain("Rechts");
      expect(button.getAttribute("aria-pressed")).toBe("true");
    });
  });

  describe("focus", () => {
    it("on an option of 10 with 5 selected: runs no compareWith", async () => {
      let compares = 0;

      host.compareWith.set((a, b) => {
        compares++;

        return a === b;
      });

      host.multiple.set(true);
      host.options.set(Array.from({ length: 10 }, (_, i) => ({ label: `Option ${i}`, value: `v${i}` })));
      host.control.setValue(["v0", "v1", "v2", "v3", "v4"]);
      await fixture.whenStable();
      compares = 0;

      buttons()[7].focus();
      await fixture.whenStable();
      expect(buttons()[7].tabIndex).toBe(0);
      expect(compares).toBe(0);
    });
  });

  describe("form control", () => {
    it("no value: makes the first option the only tab stop", () => {
      expect(buttons().map((button) => button.tabIndex)).toEqual([0, -1, -1]);
    });

    it("value set from outside: presses the matching option as the only tab stop", async () => {
      expect(pressed()).toEqual(["false", "false", "false"]);

      host.control.setValue("right");
      await fixture.whenStable();

      expect(pressed()).toEqual(["false", "false", "true"]);
      expect(buttons()[2].classList).toContain("cube-select-button__option--selected");
      expect(buttons().map((button) => button.tabIndex)).toEqual([-1, -1, 0]);
    });

    it("touched and invalid: marks only the host invalid", async () => {
      expect(hostElement.classList).not.toContain("cube-select-button--invalid");

      buttons()[0].dispatchEvent(new Event("blur"));
      await fixture.whenStable();

      expect(host.control.touched).toBe(true);
      expect(hostElement.classList).toContain("cube-select-button--invalid");
      // role="group" does not support aria-invalid; the host class is the only invalid marker.
      expect(hostElement.hasAttribute("aria-invalid")).toBe(false);
    });

    it("disabled: shows the disabled state on every option", async () => {
      host.control.disable();
      await fixture.whenStable();

      expect(buttons().map((button) => button.disabled)).toEqual([true, true, true]);
      expect(hostElement.classList).toContain("cube-select-button--disabled");
    });
  });

  describe("click", () => {
    it("unselected option: selects it as a dirty change and emits (selectionChange)", async () => {
      buttons()[0].click();
      await fixture.whenStable();
      expect(host.control.value).toBe("left");
      expect(host.control.dirty).toBe(true);
      expect(host.lastSelection).toBe("left");
    });

    it("another option: replaces the selection", async () => {
      buttons()[0].click();
      await fixture.whenStable();

      buttons()[2].click();
      await fixture.whenStable();
      expect(host.control.value).toBe("right");
      expect(pressed()).toEqual(["false", "false", "true"]);
    });

    it("selected option: clears the selection and emits (selectionChange)", async () => {
      buttons()[2].click();
      await fixture.whenStable();

      buttons()[2].click();
      await fixture.whenStable();
      expect(host.control.value).toBeNull();
      expect(host.lastSelection).toBeNull();
    });

    it("disabled option: changes nothing", async () => {
      // click() returns early on a disabled element, so only a dispatched event reaches the guard in select().
      buttons()[1].dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await fixture.whenStable();

      expect(host.control.value).toBeNull();
      expect(host.lastSelection).toBeNull();
    });

    it("disabled control: keeps the value", async () => {
      host.control.disable();
      await fixture.whenStable();

      buttons()[0].click();
      await fixture.whenStable();
      expect(host.control.value).toBeNull();
    });
  });

  describe("[allowEmpty]", () => {
    it("false: keeps the last selection", async () => {
      host.allowEmpty.set(false);
      await fixture.whenStable();

      buttons()[0].click();
      await fixture.whenStable();
      buttons()[0].click();
      await fixture.whenStable();

      expect(host.control.value).toBe("left");
    });
  });

  describe("[multiple]", () => {
    beforeEach(async () => {
      host.multiple.set(true);
      await fixture.whenStable();
    });

    it("several options: collects their values", async () => {
      buttons()[0].click();
      buttons()[2].click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(["left", "right"]);
      expect(pressed()).toEqual(["true", "false", "true"]);
    });

    it("selected option: removes its value", async () => {
      buttons()[0].click();
      buttons()[2].click();
      await fixture.whenStable();

      buttons()[0].click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(["right"]);
    });

    it("last selected option with allowEmpty false: keeps it", async () => {
      buttons()[2].click();
      await fixture.whenStable();

      host.allowEmpty.set(false);
      await fixture.whenStable();
      buttons()[2].click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(["right"]);
    });
  });

  describe("keydown", () => {
    it("navigation key: moves focus through the enabled options, wrapping around", async () => {
      buttons()[0].focus();
      keydown(buttons()[0], "ArrowRight");
      await fixture.whenStable();
      expect(document.activeElement).toBe(buttons()[2]);
      expect(buttons().map((button) => button.tabIndex)).toEqual([-1, -1, 0]);

      keydown(buttons()[2], "ArrowRight");
      await fixture.whenStable();
      expect(document.activeElement).toBe(buttons()[0]);

      keydown(buttons()[0], "End");
      await fixture.whenStable();
      expect(document.activeElement).toBe(buttons()[2]);

      keydown(buttons()[2], "Home");
      await fixture.whenStable();
      expect(document.activeElement).toBe(buttons()[0]);

      keydown(buttons()[0], "ArrowLeft");
      await fixture.whenStable();
      expect(document.activeElement).toBe(buttons()[2]);
    });

    it("navigation key: cancels the default action", async () => {
      const event = new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true });

      buttons()[0].dispatchEvent(event);
      await fixture.whenStable();
      expect(event.defaultPrevented).toBe(true);
    });
  });

  describe("blur", () => {
    it("focus moving to another option: keeps the control untouched", async () => {
      buttons()[0].dispatchEvent(new FocusEvent("blur", { relatedTarget: buttons()[1] }));
      await fixture.whenStable();

      expect(host.control.touched).toBe(false);
    });
  });
});
