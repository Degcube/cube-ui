import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { ButtonComponent } from "../button/button.component";
import { IconComponent } from "../icon/icon.component";
import { InputGroupAddonComponent } from "../input-group-addon/input-group-addon.component";
import { InputTextComponent } from "../input-text/input-text.component";
import { InputGroupComponent } from "./input-group.component";

@Component({
  imports: [InputGroupComponent, InputGroupAddonComponent, InputTextComponent, ButtonComponent, IconComponent],
  template: `
    <cube-input-group id="group" [block]="block()">
      <cube-input-group-addon><cube-icon name="user" /></cube-input-group-addon>
      <cube-input-text placeholder="Username" />
      <cube-input-group-addon>@</cube-input-group-addon>
      <cube-input-text placeholder="Domain" />
      <button cubeButton variant="primary">Go</button>
    </cube-input-group>
  `,
})
class HostComponent {
  public readonly block = signal<boolean>(false);
}

describe("InputGroupComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let group: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    group = fixture.nativeElement.querySelector("#group");
  });

  describe("content projection", () => {
    it("by default: exposes the host as a group", () => {
      expect(group.classList).toContain("cube-input-group");
      expect(group.getAttribute("role")).toBe("group");
    });

    it("mixed children: keeps them in order as direct children of the group", () => {
      const children = Array.from(group.children).map((child) => child.tagName.toLowerCase());

      expect(children).toEqual(["cube-input-group-addon", "cube-input-text", "cube-input-group-addon", "cube-input-text", "button"]);
      expect(group.querySelectorAll(":scope > .cube-input-group-addon").length).toBe(2);
      expect(group.querySelectorAll(":scope > .cube-input-text > .cube-input-text__control > .cube-input-text__field").length).toBe(2);
      expect(group.querySelector(":scope > button.cube-button")).not.toBeNull();
    });
  });

  describe("[block]", () => {
    it("set: adds the block modifier", async () => {
      expect(group.classList).not.toContain("cube-input-group--block");

      host.block.set(true);
      await fixture.whenStable();

      expect(group.classList).toContain("cube-input-group--block");
    });
  });
});
