import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule } from "@angular/forms";
import { RadioButtonComponent } from "../radio-button/radio-button.component";
import { RadioGroupComponent } from "./radio-group.component";
import { RadioGroupOrientation } from "./radio-group.types";

@Component({
  imports: [RadioGroupComponent, RadioButtonComponent, ReactiveFormsModule],
  template: `<cube-radio-group [label]="label()" [orientation]="orientation()" name="role" [disabled]="disabled()">
      <cube-radio-button label="Top" value="top" [formControl]="control" />
      <cube-radio-button label="Mid" value="mid" [formControl]="control" />
      <cube-radio-button name="own" label="Own name" value="own" [formControl]="control" />
    </cube-radio-group>
    <cube-radio-group id="unnamed" ariaLabel="Lane">
      <cube-radio-button label="Left" value="left" [formControl]="lane" />
      <cube-radio-button label="Right" value="right" [formControl]="lane" />
    </cube-radio-group>
    <cube-radio-group id="unnamed-too" ariaLabel="Side">
      <cube-radio-button label="Blue" value="blue" [formControl]="side" />
    </cube-radio-group>`,
})
class HostComponent {
  public readonly label = signal("Role");
  public readonly orientation = signal<RadioGroupOrientation>("horizontal");
  public readonly disabled = signal(false);
  public readonly control = new FormControl<string | null>(null);
  public readonly lane = new FormControl<string | null>(null);
  public readonly side = new FormControl<string | null>(null);
}

describe("RadioGroupComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let group: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    group = fixture.nativeElement.querySelector("cube-radio-group");
  });

  describe("[label]", () => {
    it("by default: exposes radiogroup semantics labelled by the visible label", () => {
      const label: HTMLElement = group.querySelector(".cube-radio-group__label")!;

      expect(group.getAttribute("role")).toBe("radiogroup");
      expect(label.textContent).toBe("Role");
      expect(group.getAttribute("aria-labelledby")).toBe(label.id);
      expect(group.querySelectorAll("cube-radio-button")).toHaveLength(3);
    });

    it("empty: drops the label element and its reference", async () => {
      host.label.set("");
      await fixture.whenStable();

      expect(group.querySelector(".cube-radio-group__label")).toBeNull();
      expect(group.getAttribute("aria-labelledby")).toBeNull();
    });
  });

  describe("[name]", () => {
    it("by default: forwards it to radio buttons without one", () => {
      const inputs: HTMLInputElement[] = Array.from(group.querySelectorAll("input[type=radio]"));

      expect(inputs.map((input) => input.name)).toEqual(["role", "role", "own"]);
    });

    it("empty: gives its radio buttons a generated name of their own, so they form one native group", () => {
      const names = (id: string): string[] =>
        Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>(`#${id} input`)).map((radio) => radio.name);
      const [left, right] = names("unnamed");

      expect(left).not.toBe("");
      expect(right).toBe(left);
      expect(names("unnamed-too")[0]).not.toBe(left);
    });
  });

  describe("[disabled]", () => {
    it("set: disables every radio button inside", async () => {
      const inputs: HTMLInputElement[] = Array.from(group.querySelectorAll("input[type=radio]"));

      expect(inputs.every((input) => !input.disabled)).toBe(true);

      host.disabled.set(true);
      await fixture.whenStable();

      expect(group.getAttribute("aria-disabled")).toBe("true");
      expect(inputs.every((input) => input.disabled)).toBe(true);
      expect(Array.from(group.querySelectorAll("cube-radio-button")).every((radio) => radio.classList.contains("cube-radio-button--disabled"))).toBe(true);
    });

    it("set: ignores a click on a radio button", async () => {
      const inputs: HTMLInputElement[] = Array.from(group.querySelectorAll("input[type=radio]"));

      host.disabled.set(true);
      await fixture.whenStable();

      inputs[0].click();
      await fixture.whenStable();
      expect(host.control.value).toBeNull();
    });
  });

  describe("[orientation]", () => {
    it("vertical: adds the vertical modifier", async () => {
      expect(group.classList).not.toContain("cube-radio-group--vertical");

      host.orientation.set("vertical");
      await fixture.whenStable();

      expect(group.classList).toContain("cube-radio-group--vertical");
    });
  });
});
