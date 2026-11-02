import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { DialogFooterTemplateDirective, DialogHeaderTemplateDirective } from "./dialog-templates.directive";
import { DialogComponent } from "./dialog.component";

@Component({
  imports: [DialogComponent, DialogHeaderTemplateDirective, DialogFooterTemplateDirective],
  template: `
    <cube-dialog
      [(open)]="open"
      [header]="header()"
      [closable]="closable()"
      [closeOnEscape]="closeOnEscape()"
      [closeOnBackdropClick]="closeOnBackdropClick()"
      [busy]="busy()"
      [position]="position()"
      [width]="width()"
      [modal]="modal()"
      (closed)="closedCount = closedCount + 1">
      <p class="body-text">Body</p>
      <input class="field" />
      @if (useHeaderTemplate()) {
        <ng-template cubeDialogHeader let-close="close"><span class="custom-header">Custom</span></ng-template>
      }
      <ng-template cubeDialogFooter let-close="close"><button class="footer-close" type="button" (click)="close()">Done</button></ng-template>
    </cube-dialog>
  `,
})
class HostComponent {
  public readonly open = signal(false);
  public readonly header = signal<string | null>("Title");
  public readonly closable = signal(true);
  public readonly closeOnEscape = signal(true);
  public readonly closeOnBackdropClick = signal(false);
  public readonly busy = signal(false);
  public readonly position = signal<"center" | "top">("center");
  public readonly width = signal<string | null>(null);
  public readonly modal = signal(true);
  public readonly useHeaderTemplate = signal(false);
  public closedCount = 0;
}

describe("DialogComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const dialog = (): HTMLDialogElement => fixture.nativeElement.querySelector(".cube-dialog__dialog");
  const wrapper = (): HTMLElement => fixture.nativeElement.querySelector(".cube-dialog");
  // Change detection is scheduled through (faked) timers: advance them (plus a tick) so the view renders. The default
  // covers the leave animation fallback timer as well.
  const settle = async (ms = 250): Promise<void> => {
    await jest.advanceTimersByTimeAsync(ms);
    await jest.advanceTimersByTimeAsync(20);
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe("[(open)]", () => {
    it("by default: stays closed", () => {
      expect(dialog().hasAttribute("open")).toBe(false);
    });

    it("true: shows a labelled dialog with body, footer and close button, focused on the first field", async () => {
      host.open.set(true);
      await settle(0);

      expect(dialog().hasAttribute("open")).toBe(true);
      expect(dialog().getAttribute("role")).toBe("dialog");
      expect(dialog().getAttribute("aria-labelledby")).toBe(dialog().querySelector(".cube-dialog__title")?.id);
      expect(dialog().querySelector(".cube-dialog__title")?.textContent).toBe("Title");
      expect(dialog().querySelector(".cube-dialog__body .body-text")?.textContent).toBe("Body");
      expect(dialog().querySelector(".cube-dialog__footer .footer-close")).not.toBeNull();
      expect(dialog().querySelector(".cube-dialog__close")?.getAttribute("aria-label")).toBe("Close");
      expect(wrapper().classList.contains("cube-dialog--modal")).toBe(true);
      expect(wrapper().classList.contains("cube-dialog--closable")).toBe(true);
      expect(document.activeElement?.classList.contains("field")).toBe(true);
    });

    it("true after a finished close: shows the dialog again", async () => {
      host.open.set(true);
      await settle(0);
      dialog().querySelector<HTMLButtonElement>(".footer-close")!.click();
      await settle();

      host.open.set(true);
      await settle(0);
      expect(dialog().hasAttribute("open")).toBe(true);
      expect(wrapper().classList.contains("cube-dialog--leaving")).toBe(false);
    });

    it("true during the leave animation: keeps the dialog shown", async () => {
      host.open.set(true);
      await settle(0);
      host.open.set(false);
      await settle(0);
      expect(wrapper().classList.contains("cube-dialog--leaving")).toBe(true);

      host.open.set(true);
      await settle();
      expect(dialog().hasAttribute("open")).toBe(true);
      expect(wrapper().classList.contains("cube-dialog--leaving")).toBe(false);
      expect(host.closedCount).toBe(0);
    });
  });

  describe("[busy]", () => {
    it("true: disables the close button", async () => {
      host.open.set(true);
      await settle(0);
      host.busy.set(true);
      await settle(0);
      expect(dialog().querySelector<HTMLButtonElement>(".cube-dialog__close")?.disabled).toBe(true);
    });
  });

  describe("[position]", () => {
    it("top: moves the dialog to the top", async () => {
      host.position.set("top");
      host.open.set(true);
      await settle(0);

      expect(wrapper().classList.contains("cube-dialog--top")).toBe(true);
    });
  });

  describe("[width]", () => {
    it("value: sets the dialog width", async () => {
      host.width.set("50rem");
      host.open.set(true);
      await settle(0);

      expect(dialog().style.getPropertyValue("--cube-dialog-width")).toBe("50rem");
    });
  });

  describe("[modal]", () => {
    it("false: renders a modeless dialog", async () => {
      host.modal.set(false);
      host.open.set(true);
      await settle(0);

      expect(wrapper().classList.contains("cube-dialog--modal")).toBe(false);
    });
  });

  describe("cubeDialogHeader", () => {
    it("template: replaces the title as the label of the dialog", async () => {
      host.useHeaderTemplate.set(true);
      host.open.set(true);
      await settle(0);

      expect(dialog().querySelector(".cube-dialog__header .custom-header")?.textContent).toBe("Custom");
      expect(dialog().querySelector(".cube-dialog__title")).toBeNull();
      expect(dialog().getAttribute("aria-labelledby")).toBe(dialog().querySelector(".cube-dialog__header")?.id);
    });
  });

  describe("click", () => {
    const press = (target: Element): void => {
      target.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    };

    beforeEach(async () => {
      host.open.set(true);
      await settle(0);
    });

    it("close button: starts the leave animation with open already false", async () => {
      dialog().querySelector<HTMLButtonElement>(".cube-dialog__close")!.click();
      await settle(0);
      expect(host.open()).toBe(false);
      expect(wrapper().classList.contains("cube-dialog--leaving")).toBe(true);
      expect(dialog().hasAttribute("open")).toBe(true);
      expect(host.closedCount).toBe(0);
    });

    it("close callback of the footer template: closes the dialog", async () => {
      dialog().querySelector<HTMLButtonElement>(".footer-close")!.click();
      await settle();
      expect(host.open()).toBe(false);
      expect(host.closedCount).toBe(1);
    });

    it("close callback of the footer template while busy: closes the dialog", async () => {
      host.busy.set(true);
      await settle(0);

      dialog().querySelector<HTMLButtonElement>(".footer-close")!.click();
      await settle();
      expect(host.open()).toBe(false);
      expect(host.closedCount).toBe(1);
    });

    it("backdrop by default: keeps the dialog open", async () => {
      press(dialog());
      await settle();
      expect(host.open()).toBe(true);
    });

    it("backdrop with a press that started on the panel: keeps the dialog open", async () => {
      host.closeOnBackdropClick.set(true);
      await settle(0);
      dialog()
        .querySelector(".cube-dialog__panel")!
        .dispatchEvent(new Event("pointerdown", { bubbles: true }));

      dialog().dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await settle();
      expect(host.open()).toBe(true);
    });

    it("backdrop with closeOnBackdropClick: closes the dialog", async () => {
      host.closeOnBackdropClick.set(true);
      await settle(0);

      press(dialog());
      await settle();
      expect(host.open()).toBe(false);
    });
  });

  describe("Escape", () => {
    beforeEach(async () => {
      host.open.set(true);
      await settle(0);
    });

    it("cancel event: closes the dialog instead of the engine", async () => {
      const cancel = new Event("cancel", { cancelable: true });

      dialog().dispatchEvent(cancel);
      expect(cancel.defaultPrevented).toBe(true);
      await settle();
      expect(host.open()).toBe(false);
      expect(host.closedCount).toBe(1);
    });

    it("key press: closes the dialog", async () => {
      dialog().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await settle();
      expect(host.open()).toBe(false);
    });

    it("closeOnEscape false: keeps the dialog open", async () => {
      host.closeOnEscape.set(false);
      await settle(0);
      dialog().dispatchEvent(new Event("cancel", { cancelable: true }));
      dialog().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await settle();
      expect(host.open()).toBe(true);
    });

    it("busy: keeps the dialog open", async () => {
      host.busy.set(true);
      await settle(0);
      dialog().dispatchEvent(new Event("cancel", { cancelable: true }));
      dialog().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await settle();
      expect(host.open()).toBe(true);
    });

    it("handled by a popup inside: keeps the dialog open", async () => {
      dialog().addEventListener("keydown", (event) => event.preventDefault(), { capture: true, once: true });

      dialog().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      await settle();

      expect(host.open()).toBe(true);
    });
  });

  describe("close", () => {
    it("sent by the engine before open turned false: closes with one (closed)", async () => {
      host.open.set(true);
      await settle(0);
      dialog().removeAttribute("open");
      dialog().dispatchEvent(new Event("close"));
      await settle();

      expect(host.open()).toBe(false);
      expect(host.closedCount).toBe(1);
    });

    it("sent by the engine after open turned false: emits no second (closed)", async () => {
      host.modal.set(false);
      await settle(0);
      expect(host.closedCount).toBe(0);

      host.open.set(true);
      await settle(0);
      dialog().removeAttribute("open");
      host.open.set(false);
      await settle();
      expect(host.closedCount).toBe(1);

      dialog().dispatchEvent(new Event("close"));
      await settle();
      expect(host.closedCount).toBe(1);
    });
  });

  describe("(closed)", () => {
    beforeEach(async () => {
      host.open.set(true);
      await settle(0);
      dialog().querySelector<HTMLButtonElement>(".cube-dialog__close")!.click();
      await settle(0);
      await settle();
    });

    it("leave animation over: closes the element with one emit", () => {
      expect(dialog().hasAttribute("open")).toBe(false);
      expect(wrapper().classList.contains("cube-dialog--leaving")).toBe(false);
      expect(host.closedCount).toBe(1);
    });

    it("animationend after the close: emits no second time", () => {
      // A late animationend must not emit again.
      dialog().querySelector(".cube-dialog__panel")!.dispatchEvent(new Event("animationend"));
      expect(host.closedCount).toBe(1);
    });
  });
});
