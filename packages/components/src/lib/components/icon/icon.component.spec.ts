import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { CUBE_ICONS, CubeIconName } from "../../helpers/icons";
import { IconComponent } from "./icon.component";

const PATH_DATA = /^[MmZzLlHhVvCcSsQqTtAa0-9\s,.-]+$/;

@Component({
  imports: [IconComponent],
  template: `
    @for (name of names(); track name) {
      <cube-icon [name]="name" [size]="size()" [label]="label()" [spin]="spin()" />
    }
  `,
})
class HostComponent {
  public readonly names = signal<CubeIconName[]>(["check"]);
  public readonly size = signal<string | null>(null);
  public readonly label = signal("");
  public readonly spin = signal(false);
}

describe("IconComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const icons = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll("cube-icon"));

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe("[name]", () => {
    it("every icon of the set: renders well-formed path data", async () => {
      const names = Object.keys(CUBE_ICONS) as CubeIconName[];

      host.names.set(names);
      await fixture.whenStable();

      expect(icons()).toHaveLength(names.length);
      icons().forEach((icon, index) => {
        const paths = Array.from(icon.querySelectorAll("path"));

        expect(paths.length).toBe(CUBE_ICONS[names[index]].length);
        paths.forEach((path) => {
          const d = path.getAttribute("d") ?? "";

          expect(d).toMatch(PATH_DATA);
          expect(d).toMatch(/^[Mm]/);
        });
      });
    });
  });

  describe("[label]", () => {
    it("by default: hides the icon from assistive technology", () => {
      const icon = icons()[0];

      expect(icon.getAttribute("aria-hidden")).toBe("true");
      expect(icon.getAttribute("role")).toBeNull();
    });

    it("set: exposes the icon as a labelled image", async () => {
      const icon = icons()[0];

      host.label.set("Done");
      await fixture.whenStable();

      expect(icon.getAttribute("aria-hidden")).toBeNull();
      expect(icon.getAttribute("role")).toBe("img");
      expect(icon.getAttribute("aria-label")).toBe("Done");
    });
  });

  describe("[size]", () => {
    it("set: becomes the font size", async () => {
      host.size.set("2rem");
      await fixture.whenStable();

      const icon = icons()[0];

      expect(icon.style.fontSize).toBe("2rem");
    });
  });

  describe("[spin]", () => {
    it("set: adds the spin class", async () => {
      host.spin.set(true);
      await fixture.whenStable();

      const icon = icons()[0];

      expect(icon.classList).toContain("cube-icon--spin");
    });
  });
});
