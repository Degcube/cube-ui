import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { OverlayPanelDirective } from "./overlay-panel.directive";

@Component({
  imports: [OverlayPanelDirective],
  template: `
    @if (open()) {
      <div class="panel" [cubeOverlayPanel]="enabled()">panel</div>
    }
  `,
})
class HostComponent {
  public readonly open = signal(true);
  public readonly enabled = signal(true);
}

describe("OverlayPanelDirective", () => {
  const shown: HTMLElement[] = [];
  const hidden: HTMLElement[] = [];
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let openState = false;

  const panel = (): HTMLElement | null => fixture.nativeElement.querySelector(".panel");

  beforeAll(() => {
    // jsdom has no Popover API: emulate showPopover/hidePopover/:popover-open on the prototype.
    Object.defineProperty(HTMLElement.prototype, "showPopover", {
      configurable: true,
      value: function (this: HTMLElement): void {
        openState = true;
        shown.push(this);
      },
    });

    Object.defineProperty(HTMLElement.prototype, "hidePopover", {
      configurable: true,
      value: function (this: HTMLElement): void {
        openState = false;
        hidden.push(this);
      },
    });

    const matches = HTMLElement.prototype.matches;

    Object.defineProperty(HTMLElement.prototype, "matches", {
      configurable: true,
      value: function (this: HTMLElement, selector: string): boolean {
        return selector === ":popover-open" ? openState : matches.call(this, selector);
      },
    });
  });

  beforeEach(async () => {
    shown.length = 0;
    hidden.length = 0;
    openState = false;
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe("[cubeOverlayPanel]", () => {
    it("enabled: shows the element as a manual popover after rendering", () => {
      expect(panel()?.getAttribute("popover")).toBe("manual");
      expect(panel()?.classList).toContain("cube-overlay-panel");
      expect(shown).toEqual([panel()]);
    });

    it("disabled: stays in normal flow", async () => {
      host.open.set(false);
      host.enabled.set(false);
      await fixture.whenStable();
      shown.length = 0;
      host.open.set(true);
      await fixture.whenStable();

      expect(panel()?.hasAttribute("popover")).toBe(false);
      expect(panel()?.classList).not.toContain("cube-overlay-panel");
      expect(shown).toEqual([]);
    });
  });

  describe("raise()", () => {
    const directive = (): OverlayPanelDirective => fixture.debugElement.query(By.directive(OverlayPanelDirective)).injector.get(OverlayPanelDirective);

    it("open popover: hides it and shows it again", () => {
      shown.length = 0;

      directive().raise();

      expect(hidden).toEqual([panel()]);
      expect(shown).toEqual([panel()]);
    });

    it("popover closed by a move in the document: shows it again", () => {
      shown.length = 0;
      openState = false;

      directive().raise();

      expect(hidden).toEqual([]);
      expect(shown).toEqual([panel()]);
    });

    it("disabled: leaves the element in normal flow", async () => {
      host.enabled.set(false);
      await fixture.whenStable();
      shown.length = 0;
      hidden.length = 0;

      directive().raise();

      expect(shown).toEqual([]);
      expect(hidden).toEqual([]);
    });
  });

  describe("ngOnDestroy()", () => {
    it("element still connected: hides the open popover", () => {
      const element = panel();
      const directive = fixture.debugElement.query(By.directive(OverlayPanelDirective)).injector.get(OverlayPanelDirective);

      directive.ngOnDestroy();
      expect(hidden).toEqual([element]);
    });

    it("element removed by the view: leaves the popover alone", async () => {
      // Angular detaches the DOM before ngOnDestroy runs; browsers hide removed popovers themselves, so nothing else must happen.
      host.open.set(false);
      await fixture.whenStable();
      expect(panel()).toBeNull();
      expect(hidden).toEqual([]);
    });
  });
});
