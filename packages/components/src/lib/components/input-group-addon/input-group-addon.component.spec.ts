import { Component } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { IconComponent } from "../icon/icon.component";
import { InputGroupAddonComponent } from "./input-group-addon.component";

@Component({
  imports: [InputGroupAddonComponent, IconComponent],
  template: `
    <cube-input-group-addon id="icon"><cube-icon name="user" /></cube-input-group-addon>
    <cube-input-group-addon id="text">https://</cube-input-group-addon>
  `,
})
class HostComponent {}

describe("InputGroupAddonComponent", () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
  });

  describe("content projection", () => {
    it("icon: renders it inside the addon", () => {
      const icon: HTMLElement = fixture.nativeElement.querySelector("#icon");

      expect(icon.classList).toContain("cube-input-group-addon");
      expect(icon.querySelector(".cube-icon svg")).not.toBeNull();
    });

    it("text: renders it inside the addon", () => {
      const text: HTMLElement = fixture.nativeElement.querySelector("#text");

      expect(text.textContent).toBe("https://");
    });
  });
});
