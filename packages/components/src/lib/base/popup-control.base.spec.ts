import { Component, ElementRef, signal, viewChild } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { FormControl, ReactiveFormsModule } from "@angular/forms";
import { OverlayPanelDirective } from "../directives/overlay-panel/overlay-panel.directive";
import { OverlayController } from "../helpers/overlay";
import { PopupControlBase } from "./popup-control.base";

@Component({
  selector: "cube-test-popup",
  imports: [OverlayPanelDirective],
  template: `
    <button #anchor type="button">anchor</button>
    @if (overlay.open()) {
      <div #panel class="panel" cubeOverlayPanel [style]="overlay.panelStyle()">panel</div>
    }
  `,
})
class TestPopupComponent extends PopupControlBase<string | null> {
  public readonly log: string[] = [];
  public readonly anchor = viewChild.required<ElementRef<HTMLButtonElement>>("anchor");

  constructor() {
    super(null);
    this.openedChange.subscribe((opened) => this.log.push(`opened:${opened}`));
  }

  public override show(): void {
    this.openPanel(this.anchor().nativeElement);
  }

  public open(): void {
    this.show();
  }

  public key(event: KeyboardEvent, focusAfterEscape?: HTMLElement): void {
    this.closeOnKey(event, focusAfterEscape);
  }

  protected override onPanelRendered(): void {
    this.log.push("rendered");
  }

  protected override onPanelClosed(): void {
    this.log.push("closed");
  }
}

@Component({
  imports: [TestPopupComponent, ReactiveFormsModule],
  template: `<cube-test-popup [disabled]="disabled()" [formControl]="control" (openedChange)="opened.set([...opened(), $event])" />`,
})
class HostComponent {
  public readonly control = new FormControl<string | null>(null);
  public readonly opened = signal<boolean[]>([]);
  public readonly disabled = signal<boolean>(false);
}

describe("PopupControlBase", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let popup: TestPopupComponent;
  let update: jest.SpyInstance;

  const panel = (): HTMLElement | null => fixture.nativeElement.querySelector(".panel");

  beforeEach(async () => {
    update = jest.spyOn(OverlayController.prototype, "update");
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    popup = fixture.debugElement.query(By.directive(TestPopupComponent)).componentInstance;
  });

  afterEach(() => update.mockRestore());

  describe("open()", () => {
    it("by default: measures the rendered panel", async () => {
      popup.open();
      await fixture.whenStable();

      expect(panel()).not.toBeNull();
      expect(update).toHaveBeenCalledWith(panel());
    });

    it("panel already open: focuses the anchor only once and re-measures without emitting again", async () => {
      const focus = jest.spyOn(popup.anchor().nativeElement, "focus");

      popup.open();
      await fixture.whenStable();
      popup.open();
      await fixture.whenStable();

      expect(focus).toHaveBeenCalledTimes(1);
      expect(popup.log).toEqual(["opened:true", "rendered", "rendered"]);
      expect(host.opened()).toEqual([true]);
    });
  });

  describe("toggle()", () => {
    it("closed: opens the panel through show()", async () => {
      const show = jest.spyOn(popup, "show");

      popup.toggle();
      await fixture.whenStable();

      expect(show).toHaveBeenCalledTimes(1);
      expect(panel()).not.toBeNull();
    });

    it("open: closes the panel", async () => {
      popup.open();
      await fixture.whenStable();

      popup.toggle();
      await fixture.whenStable();

      expect(panel()).toBeNull();
      expect(host.opened()).toEqual([true, false]);
    });
  });

  describe("(openedChange)", () => {
    it("open and close: runs the rendered hook after opening and the closed hook before emitting", async () => {
      popup.open();
      await fixture.whenStable();
      popup.close();

      expect(popup.log).toEqual(["opened:true", "rendered", "closed", "opened:false"]);
    });
  });

  describe("[disabled]", () => {
    it("true while open: closes the panel and emits (openedChange)", async () => {
      popup.open();
      await fixture.whenStable();

      host.disabled.set(true);
      await fixture.whenStable();

      expect(panel()).toBeNull();
      expect(host.opened()).toEqual([true, false]);
    });
  });

  describe("form control", () => {
    it("disabled while open: closes the panel", async () => {
      popup.open();
      await fixture.whenStable();

      host.control.disable();
      await fixture.whenStable();

      expect(panel()).toBeNull();
      expect(host.opened()).toEqual([true, false]);
    });
  });

  describe("pointerdown", () => {
    beforeEach(async () => {
      popup.open();
      await fixture.whenStable();
    });

    it("outside the host: closes the panel", async () => {
      document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      await fixture.whenStable();

      expect(panel()).toBeNull();
      expect(host.opened()).toEqual([true, false]);
    });

    it("inside the host: keeps the panel open", async () => {
      panel()!.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      popup.anchor().nativeElement.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      await fixture.whenStable();

      expect(panel()).not.toBeNull();
      expect(host.opened()).toEqual([true]);
    });
  });

  describe("keydown", () => {
    it("Escape with a focus target: moves the focus there and closes the panel", async () => {
      const target = popup.anchor().nativeElement;
      const focus = jest.spyOn(target, "focus");

      popup.open();
      await fixture.whenStable();
      focus.mockClear();

      popup.key(new KeyboardEvent("keydown", { key: "Escape", cancelable: true }), target);
      expect(focus).toHaveBeenCalledTimes(1);
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });

    it("Escape without a focus target: closes the panel without moving the focus and cancels the default action", async () => {
      const focus = jest.spyOn(popup.anchor().nativeElement, "focus");

      popup.open();
      await fixture.whenStable();
      focus.mockClear();

      const escape = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });

      popup.key(escape);
      expect(escape.defaultPrevented).toBe(true);
      await fixture.whenStable();
      expect(panel()).toBeNull();
      expect(focus).not.toHaveBeenCalled();
    });

    it("Escape while closed: keeps the default action", () => {
      const escape = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });

      popup.key(escape);
      expect(escape.defaultPrevented).toBe(false);
    });

    it("Tab while open: closes the panel without cancelling the default action", async () => {
      popup.open();
      await fixture.whenStable();
      const tab = new KeyboardEvent("keydown", { key: "Tab", cancelable: true });

      popup.key(tab, popup.anchor().nativeElement);
      await fixture.whenStable();

      expect(tab.defaultPrevented).toBe(false);
      expect(panel()).toBeNull();
    });
  });
});
