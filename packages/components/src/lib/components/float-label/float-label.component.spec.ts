import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule } from "@angular/forms";
import { InputTextComponent } from "../input-text/input-text.component";
import { FloatLabelComponent } from "./float-label.component";
import { FloatLabelVariant } from "./float-label.types";

@Component({
  imports: [FloatLabelComponent, InputTextComponent, ReactiveFormsModule],
  template: `
    <cube-float-label id="text" [variant]="variant()" [block]="block()">
      <cube-input-text inputId="name" [formControl]="control" />
      <label for="name">Name</label>
    </cube-float-label>
  `,
})
class HostComponent {
  public readonly control = new FormControl<string>("", { nonNullable: true });
  public readonly variant = signal<FloatLabelVariant>("over");
  public readonly block = signal<boolean>(false);
}

describe("FloatLabelComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let wrapper: HTMLElement;
  let field: HTMLElement;
  let input: HTMLInputElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    wrapper = fixture.nativeElement.querySelector("#text");
    field = wrapper.querySelector(":scope > cube-input-text.cube-input-text") as HTMLElement;
    input = field.querySelector("input") as HTMLInputElement;
  });

  describe("content projection", () => {
    it("field and label: keeps both as direct children linked to each other", () => {
      const label = wrapper.querySelector(":scope > label") as HTMLLabelElement;

      expect(label.textContent).toBe("Name");
      expect(label.getAttribute("for")).toBe(input.id);
      expect(field.querySelector(".cube-input-text__field")).toBe(input);
    });
  });

  describe("[variant]", () => {
    it("by default: applies the over variant class", () => {
      expect(wrapper.classList).toContain("cube-float-label");
      expect(wrapper.classList).toContain("cube-float-label--over");
    });

    it("in: replaces the variant class", async () => {
      host.variant.set("in");
      await fixture.whenStable();

      expect(wrapper.classList).toContain("cube-float-label--in");
      expect(wrapper.classList).not.toContain("cube-float-label--over");
    });
  });

  describe("[block]", () => {
    it("set: adds the block class", async () => {
      host.block.set(true);
      await fixture.whenStable();

      expect(wrapper.classList).toContain("cube-float-label--block");
    });
  });
});
