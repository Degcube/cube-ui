import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { CUBE_ICONS } from "../../helpers/icons";
import { CheckIndicatorComponent } from "./check-indicator.component";

@Component({
  imports: [CheckIndicatorComponent],
  template: `<cube-check-indicator [checked]="checked()" [partial]="partial()" />`,
})
class HostComponent {
  public readonly checked = signal(false);
  public readonly partial = signal(false);
}

describe("CheckIndicatorComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    el = fixture.nativeElement.querySelector("cube-check-indicator");
  });

  describe("[checked]", () => {
    it("by default: renders a decorative indicator without an icon", () => {
      expect(el.getAttribute("aria-hidden")).toBe("true");
      expect(el.querySelector("cube-icon")).toBeNull();
    });

    it("set together with partial: wins over partial", async () => {
      fixture.componentInstance.partial.set(true);
      fixture.componentInstance.checked.set(true);
      await fixture.whenStable();
      expect(el.classList).toContain("cube-check-indicator--checked");
      expect(el.classList).not.toContain("cube-check-indicator--partial");
      expect(el.querySelector("path")?.getAttribute("d")).toBe(CUBE_ICONS.check[0]);
    });
  });

  describe("[partial]", () => {
    it("set: shows the minus icon", async () => {
      fixture.componentInstance.partial.set(true);
      await fixture.whenStable();
      expect(el.classList).toContain("cube-check-indicator--partial");
      expect(el.querySelector("path")?.getAttribute("d")).toBe(CUBE_ICONS.minus[0]);
    });
  });
});
