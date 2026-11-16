import { Component, inject, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { CUBE_ICONS } from "../../helpers/icons";
import { ToastMessageWithId } from "../../interfaces/toast-message";
import { ModalStack } from "../../services/modal-stack.service";
import { NotificationService } from "../../services/notification.service";
import { ToastMessageTemplateDirective } from "./toast-message-template.directive";
import { ToastComponent } from "./toast.component";
import { ToastPosition } from "./toast.types";

@Component({
  imports: [ToastComponent, ToastMessageTemplateDirective],
  template: `
    <cube-toast
      [key]="key()"
      [position]="position()"
      [life]="1000"
      [preventDuplicates]="preventDuplicates()"
      [maxVisible]="maxVisible()"
      [closeOnClick]="closeOnClick()"
      (closed)="closed.push($event)">
      @if (useTemplate()) {
        <ng-template cubeToastMessage let-message let-close="close">
          <span class="custom">{{ message.summary }}!</span>
          <button class="custom-close" type="button" (click)="close()">bye</button>
        </ng-template>
      }
    </cube-toast>
  `,
})
class HostComponent {
  public readonly notifications = inject(NotificationService);

  public readonly key = signal<string | null>(null);
  public readonly position = signal<ToastPosition>("top-right");
  public readonly preventDuplicates = signal(false);
  public readonly maxVisible = signal<number | null>(null);
  public readonly closeOnClick = signal(false);
  public readonly useTemplate = signal(false);
  public readonly closed: ToastMessageWithId[] = [];
}

describe("ToastComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const items = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-toast__item"));
  const texts = (): string[] => items().map((el) => el.querySelector(".cube-toast__summary")?.textContent?.trim() ?? "");
  // Timers are faked after the first render. Advance them (plus a tick so the scheduled change detection runs), then wait for the view.
  const settle = async (ms: number): Promise<void> => {
    jest.advanceTimersByTime(ms);
    jest.advanceTimersByTime(20);
    await fixture.whenStable();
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

  describe("show()", () => {
    it("no message yet: renders an empty overlay panel without a live role", () => {
      const container: HTMLElement = fixture.nativeElement.querySelector(".cube-toast__container");

      expect(container.getAttribute("role")).toBeNull();
      expect(container.getAttribute("aria-live")).toBeNull();
      expect(container.classList.contains("cube-overlay-panel")).toBe(true);
      expect(items()).toHaveLength(0);
    });

    it("two messages: stacks them with their detail", async () => {
      host.notifications.success("Saved", "Everything is fine");
      host.notifications.info("Note");
      await settle(0);

      expect(texts()).toEqual(["Saved", "Note"]);
      expect(items()[0].querySelector(".cube-toast__detail")?.textContent).toContain("Everything is fine");
    });

    it("error: announces an alert assertively", async () => {
      host.notifications.error("Failed");
      await settle(0);

      const [error] = items();

      expect(error.classList.contains("cube-toast__item--error")).toBe(true);
      expect(error.getAttribute("role")).toBe("alert");
      expect(error.getAttribute("aria-live")).toBe("assertive");
    });

    it("warning: announces a status politely", async () => {
      host.notifications.warn("Careful");
      await settle(0);

      const [warn] = items();

      expect(warn.classList.contains("cube-toast__item--warn")).toBe(true);
      expect(warn.getAttribute("role")).toBe("status");
      expect(warn.getAttribute("aria-live")).toBe("polite");
    });

    it("no severity: falls back to the info style", async () => {
      host.notifications.show({ summary: "Plain" });
      await settle(0);

      const [plain] = items();

      expect(plain.classList.contains("cube-toast__item--info")).toBe(true);
    });

    it("severity or own icon: shows the matching icon", async () => {
      host.notifications.error("Failed");
      host.notifications.warn("Careful");
      host.notifications.show({ summary: "Plain" });
      host.notifications.show({ summary: "Custom", icon: "x" });
      await settle(0);

      const [error, warn, plain, custom] = items();
      const iconPaths = (item: HTMLElement): (string | null)[] =>
        Array.from(item.querySelectorAll(".cube-toast__icon path")).map((path) => path.getAttribute("d"));

      expect(iconPaths(error)).toEqual(CUBE_ICONS["alert-circle"]);
      expect(iconPaths(warn)).toEqual(CUBE_ICONS["alert-circle"]);
      expect(iconPaths(plain)).toEqual(CUBE_ICONS.info);
      expect(iconPaths(custom)).toEqual(CUBE_ICONS.x);
    });

    it("closable false: renders no close button", async () => {
      host.notifications.show({ summary: "closable" });
      host.notifications.show({ summary: "no button", closable: false });
      await settle(0);

      expect(items()[1].querySelector(".cube-toast__close")).toBeNull();
    });
  });

  describe("[position]", () => {
    it("value: names the position on the host and on the stack", async () => {
      host.position.set("bottom-left");
      await settle(0);

      expect(fixture.nativeElement.querySelector("cube-toast").classList).toContain("cube-toast--bottom-left");
      expect(fixture.nativeElement.querySelector(".cube-toast__container").classList).toContain("cube-toast__container--bottom-left");
    });
  });

  describe("modal dialog", () => {
    const toastHost = (): HTMLElement => fixture.nativeElement.querySelector("cube-toast");
    const container = (): HTMLElement | null => document.querySelector(".cube-toast__container");
    let modal: HTMLDialogElement;

    beforeEach(() => {
      modal = document.createElement("dialog");
      document.body.append(modal);
    });

    afterEach(() => {
      TestBed.inject(ModalStack).remove(modal);
      modal.remove();
    });

    it("opens: moves the stack into it, with the toasts still rendered there", async () => {
      host.notifications.info("Before");
      await settle(0);

      TestBed.inject(ModalStack).add(modal);
      await settle(0);
      host.notifications.info("After");
      await settle(0);

      expect(container()?.parentElement).toBe(modal);
      expect(Array.from(modal.querySelectorAll(".cube-toast__summary")).map((summary) => summary.textContent)).toEqual(["Before", "After"]);
    });

    it("closes: moves the stack back into the host", async () => {
      TestBed.inject(ModalStack).add(modal);
      await settle(0);

      TestBed.inject(ModalStack).remove(modal);
      await settle(0);

      expect(container()?.parentElement).toBe(toastHost());
    });

    it("that contains the toast host: leaves the stack where it is", async () => {
      modal.append(fixture.nativeElement);

      TestBed.inject(ModalStack).add(modal);
      await settle(0);

      expect(container()?.parentElement).toBe(toastHost());
    });

    it("toast host destroyed while the stack is inside: removes the stack from the dialog", async () => {
      TestBed.inject(ModalStack).add(modal);
      await settle(0);

      fixture.destroy();

      expect(modal.querySelector(".cube-toast__container")).toBeNull();
    });
  });

  describe("animationend", () => {
    it("enter animation over: marks the toast, so showing the stack anew does not play it again", async () => {
      host.notifications.info("Hello");
      await settle(0);

      items()[0].dispatchEvent(new Event("animationend"));
      await settle(0);

      expect(items()[0].classList).toContain("cube-toast__item--entered");
      expect(texts()).toEqual(["Hello"]);
    });
  });

  describe("[key]", () => {
    it("messages with and without a key: shows only the matching ones", async () => {
      host.notifications.show({ summary: "default" });
      host.notifications.show({ summary: "keyed", key: "side" });
      await settle(0);
      expect(texts()).toEqual(["default"]);

      host.key.set("side");
      await settle(0);
      host.notifications.show({ summary: "keyed again", key: "side" });
      host.notifications.show({ summary: "default again" });
      await settle(0);
      expect(texts()).toEqual(["default", "keyed again"]);
    });
  });

  describe("[life]", () => {
    beforeEach(async () => {
      host.notifications.show({ summary: "default" });
      host.notifications.show({ summary: "short", life: 300 });
      host.notifications.show({ summary: "sticky", sticky: true });
      await settle(0);
    });

    it("message with its own life: leaves after that life", async () => {
      expect(texts()).toEqual(["default", "short", "sticky"]);

      await settle(300);
      expect(items()[1].classList.contains("cube-toast__item--leaving")).toBe(true);
      await settle(300);
      expect(texts()).toEqual(["default", "sticky"]);
    });

    it("message without a life: leaves after the life of the input", async () => {
      await settle(300);
      await settle(300);

      await settle(1000);
      expect(texts()).toEqual(["sticky"]);
      expect(host.closed.map((message) => message.summary)).toEqual(["short", "default"]);
    });

    it("sticky message: never leaves", async () => {
      await settle(300);
      await settle(300);
      await settle(1000);

      await settle(60_000);
      expect(texts()).toEqual(["sticky"]);
    });
  });

  describe("[preventDuplicates]", () => {
    it("true: skips identical messages", async () => {
      host.preventDuplicates.set(true);
      await settle(0);

      host.notifications.success("Saved", "ok");
      host.notifications.success("Saved", "ok");
      host.notifications.success("Saved", "different");
      await settle(0);

      expect(texts()).toEqual(["Saved", "Saved"]);
    });

    it("true, same message with and without the info severity: skips it as identical", async () => {
      host.preventDuplicates.set(true);
      await settle(0);

      host.notifications.info("Note");
      host.notifications.show({ summary: "Note" });
      await settle(0);

      expect(texts()).toEqual(["Note"]);
    });
  });

  describe("[maxVisible]", () => {
    it("exceeded: drops the oldest toast", async () => {
      host.maxVisible.set(2);
      await settle(0);

      host.notifications.show({ summary: "1", sticky: true });
      host.notifications.show({ summary: "2", sticky: true });
      host.notifications.show({ summary: "3", sticky: true });
      await settle(500);

      expect(texts()).toEqual(["2", "3"]);
    });
  });

  describe("[closeOnClick]", () => {
    it("true: closes the clicked toast", async () => {
      host.closeOnClick.set(true);
      await settle(0);
      host.notifications.show({ summary: "tap" });
      await settle(0);

      items()[0].click();
      await settle(500);

      expect(items()).toHaveLength(0);
    });
  });

  describe("cubeToastMessage", () => {
    beforeEach(async () => {
      host.useTemplate.set(true);
      await settle(0);
      host.notifications.show({ summary: "custom", sticky: true });
      await settle(0);
    });

    it("template: replaces the default content with the message", () => {
      expect(fixture.nativeElement.querySelector(".custom")?.textContent).toBe("custom!");
      expect(fixture.nativeElement.querySelector(".cube-toast__summary")).toBeNull();
    });

    it("close callback: removes the toast", async () => {
      (fixture.nativeElement.querySelector(".custom-close") as HTMLButtonElement).click();
      await settle(500);
      expect(items()).toHaveLength(0);
    });
  });

  describe("mouseenter", () => {
    it("during the life: pauses the timer", async () => {
      host.notifications.show({ summary: "hover me" });
      await settle(0);
      const item = items()[0];

      await settle(600);
      item.dispatchEvent(new Event("mouseenter"));
      await settle(5_000);
      expect(texts()).toEqual(["hover me"]);
    });
  });

  describe("mouseleave", () => {
    it("after a hover: resumes the timer with the remaining life", async () => {
      host.notifications.show({ summary: "hover me" });
      await settle(0);
      const item = items()[0];

      await settle(600);
      item.dispatchEvent(new Event("mouseenter"));
      await settle(5_000);

      item.dispatchEvent(new Event("mouseleave"));
      await settle(300);
      expect(items()[0].classList.contains("cube-toast__item--leaving")).toBe(false);
      await settle(500);
      expect(items()).toHaveLength(0);
    });

    it("with focus inside the toast: keeps the timer paused", async () => {
      host.notifications.show({ summary: "hover me" });
      await settle(0);
      const item = items()[0];

      item.dispatchEvent(new Event("focusin"));
      item.dispatchEvent(new Event("mouseenter"));
      item.dispatchEvent(new Event("mouseleave"));
      await settle(5_000);
      expect(texts()).toEqual(["hover me"]);
    });
  });

  describe("focusout", () => {
    it("while hovered: keeps the timer paused", async () => {
      host.notifications.show({ summary: "focus me" });
      await settle(0);
      const item = items()[0];

      item.dispatchEvent(new Event("mouseenter"));
      item.dispatchEvent(new Event("focusin"));
      item.dispatchEvent(new Event("focusout"));
      await settle(5_000);
      expect(texts()).toEqual(["focus me"]);
    });

    it("after a focus without a hover: resumes the timer with the remaining life", async () => {
      host.notifications.show({ summary: "focus me" });
      await settle(0);
      const item = items()[0];

      await settle(600);
      item.dispatchEvent(new Event("focusin"));
      await settle(5_000);

      item.dispatchEvent(new Event("focusout"));
      await settle(300);
      expect(items()[0].classList.contains("cube-toast__item--leaving")).toBe(false);
      await settle(500);
      expect(items()).toHaveLength(0);
    });
  });

  describe("click", () => {
    it("close button: removes the toast", async () => {
      host.notifications.show({ summary: "closable" });
      host.notifications.show({ summary: "no button", closable: false });
      await settle(0);

      (items()[0].querySelector(".cube-toast__close") as HTMLButtonElement).click();
      await settle(500);

      expect(texts()).toEqual(["no button"]);
    });
  });

  describe("(closed)", () => {
    it("close button: emits the message", async () => {
      const id = host.notifications.show({ summary: "closable" });

      await settle(0);

      (items()[0].querySelector(".cube-toast__close") as HTMLButtonElement).click();
      await settle(500);

      expect(host.closed).toEqual([expect.objectContaining({ id, summary: "closable" })]);
    });

    it("destroyed while a toast is closing: stays silent", async () => {
      const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
      const error = jest.spyOn(console, "error").mockImplementation(() => undefined);

      host.notifications.show({ summary: "closing", sticky: true });
      await settle(0);
      (items()[0].querySelector(".cube-toast__close") as HTMLButtonElement).click();
      await settle(0);
      expect(items()[0].classList.contains("cube-toast__item--leaving")).toBe(true);

      fixture.destroy();
      jest.advanceTimersByTime(1000);

      expect(host.closed).toEqual([]);
      expect(warn).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
      warn.mockRestore();
      error.mockRestore();
    });
  });

  describe("dismiss()", () => {
    it("id: removes that toast", async () => {
      const id = host.notifications.show({ summary: "one", sticky: true });

      host.notifications.show({ summary: "two", sticky: true });
      await settle(0);

      host.notifications.dismiss(id);
      await settle(500);
      expect(texts()).toEqual(["two"]);
    });

    it("id of several toasts: removes all of them", async () => {
      host.notifications.show({ id: "upload", summary: "one", sticky: true });
      host.notifications.show({ id: "upload", summary: "two", sticky: true });
      host.notifications.show({ summary: "other", sticky: true });
      await settle(0);

      host.notifications.dismiss("upload");
      await settle(500);
      expect(texts()).toEqual(["other"]);
    });
  });

  describe("sameIdMode", () => {
    it("append by default: shows the message right below the toast with its id", async () => {
      host.notifications.show({ id: "upload", summary: "started", sticky: true });
      host.notifications.show({ summary: "other", sticky: true });
      host.notifications.show({ id: "upload", summary: "finished", sticky: true });
      await settle(0);

      expect(texts()).toEqual(["started", "finished", "other"]);
    });

    it("append: lets each toast leave after its own life", async () => {
      host.notifications.show({ id: "upload", summary: "started" });
      await settle(600);
      host.notifications.show({ id: "upload", summary: "finished" });
      await settle(0);

      await settle(400);
      await settle(300);
      expect(texts()).toEqual(["finished"]);

      await settle(1000);
      expect(texts()).toEqual([]);
      expect(host.closed.map((message) => message.summary)).toEqual(["started", "finished"]);
    });

    it("append, close button of the second toast: closes only that toast", async () => {
      host.notifications.show({ id: "upload", summary: "started", sticky: true });
      host.notifications.show({ id: "upload", summary: "finished", sticky: true });
      await settle(0);

      items()[1].querySelector<HTMLButtonElement>(".cube-toast__close")?.click();
      await settle(500);
      expect(texts()).toEqual(["started"]);
    });

    it("replace: puts the message into the same toast and restarts its life", async () => {
      host.notifications.show({ id: "upload", summary: "started" });
      await settle(0);
      const item = items()[0];

      await settle(600);
      host.notifications.show({ id: "upload", summary: "finished", severity: "success", sameIdMode: "replace" });
      await settle(0);

      expect(items()).toEqual([item]);
      expect(texts()).toEqual(["finished"]);
      expect(item.classList).toContain("cube-toast__item--success");

      await settle(700);
      expect(texts()).toEqual(["finished"]);
      expect(host.closed).toEqual([]);

      await settle(600);
      expect(texts()).toEqual([]);
      expect(host.closed.map((message) => message.summary)).toEqual(["finished"]);
    });

    it("replace without a toast of that id: shows a new toast", async () => {
      host.notifications.show({ id: "upload", summary: "finished", sticky: true, sameIdMode: "replace" });
      await settle(0);

      expect(texts()).toEqual(["finished"]);
    });

    it("replace with several toasts of that id: keeps the first and closes the others", async () => {
      host.notifications.show({ id: "upload", summary: "one", sticky: true });
      host.notifications.show({ id: "upload", summary: "two", sticky: true });
      host.notifications.show({ id: "upload", summary: "three", sticky: true, sameIdMode: "replace" });
      await settle(500);

      expect(texts()).toEqual(["three"]);
    });

    it("replace on a hovered toast: keeps the timer paused", async () => {
      host.notifications.show({ id: "upload", summary: "started" });
      await settle(0);
      items()[0].dispatchEvent(new Event("mouseenter"));

      host.notifications.show({ id: "upload", summary: "finished", sameIdMode: "replace" });
      await settle(5_000);

      expect(texts()).toEqual(["finished"]);
    });

    it("replace with a sticky message: stops the timer", async () => {
      host.notifications.show({ id: "upload", summary: "started" });
      await settle(0);

      host.notifications.show({ id: "upload", summary: "finished", sticky: true, sameIdMode: "replace" });
      await settle(5_000);

      expect(texts()).toEqual(["finished"]);
    });
  });

  describe("clear()", () => {
    it("other key: keeps the toasts", async () => {
      host.notifications.show({ summary: "two", sticky: true });
      await settle(0);

      host.notifications.clear("other");
      await settle(500);
      expect(texts()).toEqual(["two"]);
    });

    it("no key: removes the toasts", async () => {
      host.notifications.show({ summary: "two", sticky: true });
      await settle(0);

      host.notifications.clear();
      await settle(500);
      expect(texts()).toEqual([]);
    });

    it("own key: removes the toasts with that key", async () => {
      host.key.set("side");
      await settle(0);
      host.notifications.show({ summary: "keyed", key: "side", sticky: true });
      await settle(0);
      expect(texts()).toEqual(["keyed"]);

      host.notifications.clear("side");
      await settle(500);
      expect(texts()).toEqual([]);
    });
  });
});
