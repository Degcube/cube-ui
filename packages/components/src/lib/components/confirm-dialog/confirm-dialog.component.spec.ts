import { ApplicationRef, Component, TemplateRef, ViewContainerRef, inject, signal, viewChild } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { CUBE_ICONS } from "../../helpers/icons";
import { ConfirmService } from "../../services/confirm.service";
import { DialogService } from "../../services/dialog.service";
import { DialogComponent } from "../dialog/dialog.component";

@Component({
  template: `<ng-template #content><strong class="custom">Custom body</strong></ng-template>`,
})
class HostComponent {
  public readonly confirm = inject(ConfirmService);
  public readonly viewContainerRef = inject(ViewContainerRef);

  public readonly content = viewChild.required<TemplateRef<unknown>>("content");
}

@Component({ selector: "cube-test-dialog-content", template: "" })
class DialogContentComponent {
  public readonly viewContainerRef = inject(ViewContainerRef);
}

@Component({
  imports: [DialogComponent, DialogContentComponent],
  template: `<cube-dialog [open]="true"><cube-test-dialog-content /></cube-dialog>`,
})
class DialogHostComponent {
  public readonly content = viewChild.required(DialogContentComponent);
}

@Component({
  imports: [DialogContentComponent],
  template: `@if (show()) {
    <cube-test-dialog-content />
  }`,
})
class ToggledContainerComponent {
  public readonly show = signal(true);
  public readonly content = viewChild(DialogContentComponent);
}

describe("ConfirmDialogComponent (through ConfirmService)", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const dialogs = (): HTMLDialogElement[] => Array.from(document.querySelectorAll<HTMLDialogElement>(".cube-dialog__dialog"));
  const dialog = (): HTMLDialogElement => {
    const all = dialogs();

    expect(all.length).toBeGreaterThan(0);

    return all[all.length - 1];
  };
  const buttons = (): HTMLButtonElement[] => Array.from(dialog().querySelectorAll<HTMLButtonElement>(".cube-dialog__footer button"));
  const labels = (): string[] => buttons().map((button) => button.textContent?.trim() ?? "");
  const click = (label: string): void => {
    const button = buttons().find((candidate) => candidate.textContent?.trim() === label);

    expect(button).toBeDefined();
    button!.click();
  };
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

  afterEach(async () => {
    host.confirm.dismissAll();
    await settle();
    jest.useRealTimers();
    expect(dialogs()).toHaveLength(0);
  });

  describe("confirm()", () => {
    it("by default: renders a labelled modal alertdialog in the body", async () => {
      void host.confirm.confirm({ header: "Delete?", message: "Gone for good." });

      await settle(0);

      const element = dialog();

      expect(element.closest(".cube-confirm-dialog")?.parentElement).toBe(document.body);
      expect(element.getAttribute("role")).toBe("alertdialog");
      expect(element.hasAttribute("open")).toBe(true);
      expect(element.querySelector(".cube-confirm-dialog__header")?.textContent).toBe("Delete?");
      expect(element.querySelector(".cube-confirm-dialog__message")?.textContent).toBe("Gone for good.");
      expect(element.getAttribute("aria-labelledby")).toBe(element.querySelector(".cube-confirm-dialog__header")?.id);
      expect(element.getAttribute("aria-describedby")).toBe(element.querySelector(".cube-confirm-dialog__message")?.id);
      expect(labels()).toEqual(["No", "Yes"]);
      expect(element.querySelector(".cube-dialog__close")).toBeNull();
    });

    it("by default: focuses the accept button", async () => {
      void host.confirm.confirm({ message: "Save?" });
      await settle(0);
      expect(document.activeElement?.textContent?.trim()).toBe("Yes");
    });

    it("by default: appends the dialog to the body", async () => {
      void host.confirm.confirm({ message: "Body" });
      await settle(0);
      expect(document.body.lastElementChild?.classList.contains("cube-confirm-dialog")).toBe(true);
    });

    it("severity danger: styles the accept button and the dialog as dangerous with the focus on the reject button", async () => {
      void host.confirm.confirm({ message: "Delete?", severity: "danger", accept: "Delete" });
      await settle(0);
      expect(document.activeElement?.textContent?.trim()).toBe("No");
      expect(buttons()[1].classList.contains("cube-button--danger")).toBe(true);
      expect(dialog().closest(".cube-confirm-dialog")?.classList.contains("cube-confirm-dialog--danger")).toBe(true);
    });

    it("severity danger with an autofocus accept button: focuses the accept button", async () => {
      void host.confirm.confirm({ message: "Delete?", severity: "danger", accept: { label: "Delete", autofocus: true } });
      await settle(0);
      expect(document.activeElement?.textContent?.trim()).toBe("Delete");
    });

    it("severity warn: shows the alert triangle", async () => {
      void host.confirm.confirm({ message: "x", severity: "warn" });

      await settle(0);

      const iconPaths = Array.from(dialog().querySelectorAll(".cube-confirm-dialog__icon path")).map((path) => path.getAttribute("d"));

      expect(iconPaths).toEqual(CUBE_ICONS["alert-triangle"]);
    });

    it("icon null: renders no icon", async () => {
      void host.confirm.confirm({ message: "no icon", icon: null });
      await settle(0);
      expect(dialog().querySelector(".cube-confirm-dialog__icon")).toBeNull();
    });

    it("width: sets the dialog width", async () => {
      void host.confirm.confirm({ message: "x", width: "40rem" });

      await settle(0);

      expect(dialog().style.getPropertyValue("--cube-dialog-width")).toBe("40rem");
    });

    it("button configs: applies label, variant, outline and icon", async () => {
      void host.confirm.confirm({
        message: "x",
        accept: { label: "Go", icon: "check", outlined: true, variant: "info" },
        reject: { label: "Stop", icon: "x" },
      });

      await settle(0);

      expect(labels()).toEqual(["Stop", "Go"]);
      expect(buttons()[1].classList.contains("cube-button--info")).toBe(true);
      expect(buttons()[1].classList.contains("cube-button--outlined")).toBe(true);
      expect(buttons()[1].querySelector(".cube-button__icon")).not.toBeNull();
    });

    it("content template: renders it as the described message", async () => {
      void host.confirm.confirm({ header: "Files", content: host.content() });
      await settle(0);
      expect(dialog().querySelector(".cube-confirm-dialog__message .custom")?.textContent).toBe("Custom body");
      expect(dialog().getAttribute("aria-describedby")).toBe(dialog().querySelector(".cube-confirm-dialog__message")?.id);
    });

    it("dialog already open: adds a second one", async () => {
      void host.confirm.confirm({ message: "one" });
      void host.confirm.confirm({ message: "two" });

      await settle(0);

      expect(dialogs()).toHaveLength(2);
    });

    it("viewContainerRef: creates the dialog there", async () => {
      // The host's view container inserts right after the host element instead of at the end of the body.
      void host.confirm.confirm({ message: "Scoped", viewContainerRef: host.viewContainerRef });
      await settle(0);
      const element: HTMLElement = fixture.nativeElement;

      expect(element.nextElementSibling?.classList.contains("cube-confirm-dialog")).toBe(true);
      expect(dialogs()).toHaveLength(1);
    });

    it("viewContainerRef inside another dialog: shows working buttons", async () => {
      const outer = TestBed.createComponent(DialogHostComponent);

      await settle(0);

      const promise = host.confirm.confirm({ message: "Nested", viewContainerRef: outer.componentInstance.content().viewContainerRef });

      await settle(0);
      expect(labels()).toEqual(["No", "Yes"]);

      click("Yes");
      await settle();
      await expect(promise).resolves.toBe(true);
      outer.destroy();
      (outer.nativeElement as HTMLElement).remove();
    });

    it("owner of the viewContainerRef destroyed: cleans up with the dismiss value", async () => {
      const appRef = TestBed.inject(ApplicationRef);
      const owner = TestBed.createComponent(ToggledContainerComponent);

      await settle(0);
      const views = appRef.viewCount;
      const promise = host.confirm.confirm({ message: "Scoped", viewContainerRef: owner.componentInstance.content()!.viewContainerRef });

      await settle(0);
      expect(dialogs()).toHaveLength(1);

      owner.componentInstance.show.set(false);
      await settle();

      await expect(promise).resolves.toBe(false);
      expect(dialogs()).toHaveLength(0);
      expect(appRef.viewCount).toBe(views);
      owner.destroy();
      (owner.nativeElement as HTMLElement).remove();
    });
  });

  describe("alert()", () => {
    it("by default: shows one focused OK button", async () => {
      void host.confirm.alert({ header: "Saved", message: "Done." });

      await settle(0);
      expect(labels()).toEqual(["OK"]);
      expect(document.activeElement?.textContent?.trim()).toBe("OK");
    });

    it("OK button: resolves with undefined", async () => {
      const promise = host.confirm.alert({ header: "Saved", message: "Done." });

      await settle(0);
      click("OK");
      await settle();
      await expect(promise).resolves.toBeUndefined();
    });
  });

  describe("choose()", () => {
    const options = {
      message: "Save changes?",
      choices: [
        { label: "Save", value: "save" as const, variant: "primary" as const },
        { label: "Discard", value: "discard" as const },
        { label: "Cancel", value: "cancel" as const, autofocus: true },
      ],
    };

    it("choices: renders them with variant and autofocus", async () => {
      void host.confirm.choose(options);

      await settle(0);
      expect(labels()).toEqual(["Save", "Discard", "Cancel"]);
      expect(document.activeElement?.textContent?.trim()).toBe("Cancel");
      expect(buttons()[0].classList.contains("cube-button--primary")).toBe(true);
    });

    it("pressed choice: resolves with its value", async () => {
      const first = host.confirm.choose(options);

      await settle(0);
      click("Discard");
      await settle();
      await expect(first).resolves.toBe("discard");
    });

    it("dismissed: resolves with null", async () => {
      const second = host.confirm.choose(options);

      await settle(0);
      host.confirm.dismissAll();
      await settle();
      await expect(second).resolves.toBeNull();
    });
  });

  describe("configure()", () => {
    it("closeLabel: labels the close button", async () => {
      host.confirm.configure({ closeLabel: "Schließen" });
      void host.confirm.confirm({ message: "x", closable: true });

      await settle(0);
      const close = dialog().querySelector<HTMLButtonElement>(".cube-dialog__close");

      expect(close?.getAttribute("aria-label")).toBe("Schließen");
    });

    it("acceptLabel and rejectLabel: replaces the built-in labels", async () => {
      host.confirm.configure({ acceptLabel: "Ja", rejectLabel: "Nein" });
      void host.confirm.confirm({ message: "one" });

      await settle(0);

      expect(labels()).toEqual(["Nein", "Ja"]);
    });

    it("position: applies to dialogs without a position of their own", async () => {
      host.confirm.configure({ position: "top" });
      void host.confirm.confirm({ message: "one" });
      void host.confirm.confirm({ message: "two", position: "center" });

      await settle(0);

      expect(dialogs()[0].closest(".cube-dialog")?.classList.contains("cube-dialog--top")).toBe(true);
      expect(dialogs()[1].closest(".cube-dialog")?.classList.contains("cube-dialog--center")).toBe(true);
    });
  });

  describe("click", () => {
    const press = (target: Element): void => {
      target.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    };

    it("accept button: closes with true", async () => {
      const first = host.confirm.confirm({ header: "Delete?", message: "Gone for good." });

      await settle(0);

      click("Yes");
      await settle();
      await expect(first).resolves.toBe(true);
      expect(dialogs()).toHaveLength(0);
    });

    it("accept button of a closing dialog: runs no action", async () => {
      const action = jest.fn();
      const dismissed = host.confirm.confirm({ message: "Second", accept: { label: "Save", action } });

      await settle(0);
      dialog().dispatchEvent(new Event("cancel", { cancelable: true }));
      click("Save");
      await settle();
      expect(action).not.toHaveBeenCalled();
      await expect(dismissed).resolves.toBe(false);
    });

    it("accept button with a throwing action: closes with the rejection", async () => {
      const promise = host.confirm.confirm({ message: "Boom", accept: { action: () => Promise.reject(new Error("failed")) } });
      // Attach the handler before the rejection happens, otherwise it counts as unhandled.
      const rejection = expect(promise).rejects.toThrow("failed");

      await settle(0);
      click("Yes");
      await settle();
      await rejection;
      expect(dialogs()).toHaveLength(0);
    });

    it("reject button: closes with false", async () => {
      const second = host.confirm.confirm({ message: "Again?" });

      await settle(0);
      click("No");
      await settle();
      await expect(second).resolves.toBe(false);
    });

    it("close button: closes with false", async () => {
      const promise = host.confirm.confirm({ message: "x", closable: true });

      await settle(0);
      const close = dialog().querySelector<HTMLButtonElement>(".cube-dialog__close");

      close!.click();
      await settle();
      await expect(promise).resolves.toBe(false);
    });

    it("backdrop by default: keeps the dialog open", async () => {
      void host.confirm.confirm({ message: "Backdrop off" });
      await settle(0);
      press(dialog());
      await settle();
      expect(dialogs()).toHaveLength(1);
    });

    it("backdrop with closeOnBackdropClick: closes with false", async () => {
      const promise = host.confirm.confirm({ message: "Backdrop on", closeOnBackdropClick: true });

      await settle(0);
      press(dialog());
      await settle();
      await expect(promise).resolves.toBe(false);
    });
  });

  describe("accept.action", () => {
    let finish: (() => void) | null = null;
    let action: jest.Mock;
    let promise: Promise<boolean>;

    beforeEach(async () => {
      action = jest.fn(() => new Promise<void>((resolve) => (finish = resolve)));
      promise = host.confirm.confirm({ message: "Async", accept: { label: "Save", action } });

      await settle(0);

      click("Save");
      await settle(0);
    });

    // dismissAll() in the outer afterEach leaves a dialog with a running action open.
    afterEach(() => {
      finish!();
    });

    it("running: runs once and shows a spinner", () => {
      expect(action).toHaveBeenCalledTimes(1);
      expect(buttons()[1].classList.contains("cube-button--loading")).toBe(true);
      expect(buttons()[0].disabled).toBe(true);
    });

    it("running: keeps the dialog open", async () => {
      // Escape and a second press are ignored while pending.
      dialog().dispatchEvent(new Event("cancel", { cancelable: true }));
      click("Save");
      await settle();
      expect(dialogs()).toHaveLength(1);
      expect(action).toHaveBeenCalledTimes(1);
    });

    it("finished: closes with true", async () => {
      finish!();
      await settle();
      await expect(promise).resolves.toBe(true);
      expect(dialogs()).toHaveLength(0);
    });
  });

  describe("Escape", () => {
    it("cancel event: closes with false instead of the engine", async () => {
      const promise = host.confirm.confirm({ message: "Esc?" });

      await settle(0);
      const cancel = new Event("cancel", { cancelable: true });

      dialog().dispatchEvent(cancel);
      expect(cancel.defaultPrevented).toBe(true);
      await settle();
      await expect(promise).resolves.toBe(false);
    });

    it("key press the engine does not turn into a cancel event: closes with false", async () => {
      const promise = host.confirm.confirm({ message: "Key" });

      await settle(0);
      const keydown = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });

      buttons()[1].dispatchEvent(keydown);
      expect(keydown.defaultPrevented).toBe(true);
      await settle();
      await expect(promise).resolves.toBe(false);
    });

    it("closeOnEscape false: keeps the dialog open", async () => {
      void host.confirm.confirm({ message: "No esc", closeOnEscape: false });
      await settle(0);
      dialog().dispatchEvent(new Event("cancel", { cancelable: true }));
      dialog().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await settle();
      expect(dialogs()).toHaveLength(1);
    });
  });

  describe("close", () => {
    it("forced by the engine: closes with false", async () => {
      const promise = host.confirm.confirm({ message: "Forced" });

      await settle(0);
      dialog().removeAttribute("open");
      dialog().dispatchEvent(new Event("close"));
      await settle();
      await expect(promise).resolves.toBe(false);
      expect(dialogs()).toHaveLength(0);
    });
  });

  describe("dismissAll()", () => {
    it("several dialogs: closes each with false", async () => {
      const first = host.confirm.confirm({ message: "one" });
      const second = host.confirm.confirm({ message: "two" });

      await settle(0);

      host.confirm.dismissAll();
      await settle();
      await expect(first).resolves.toBe(false);
      await expect(second).resolves.toBe(false);
    });

    it("dialog opened in the same tick: closes with false", async () => {
      const promise = host.confirm.confirm({ message: "Gone at once" });

      host.confirm.dismissAll();
      await settle();

      await expect(promise).resolves.toBe(false);
      expect(dialogs()).toHaveLength(0);
    });

    it("dialog already answered: keeps the answer", async () => {
      const accepted = host.confirm.confirm({ message: "First" });

      await settle(0);
      click("Yes");
      host.confirm.dismissAll();
      await settle();
      await expect(accepted).resolves.toBe(true);
    });

    it("running button action: leaves the dialog open until it ends", async () => {
      let finish: (() => void) | null = null;
      const promise = host.confirm.confirm({ message: "Async", accept: { label: "Save", action: () => new Promise<void>((resolve) => (finish = resolve)) } });

      await settle(0);
      click("Save");
      await settle(0);

      host.confirm.dismissAll();
      await settle();
      expect(dialogs()).toHaveLength(1);

      finish!();
      await settle();
      await expect(promise).resolves.toBe(true);
    });
  });

  describe("DialogService.closeAll()", () => {
    it("running button action beside an idle dialog: closes only the idle dialog", async () => {
      let finish: (() => void) | null = null;
      const running = host.confirm.confirm({ message: "Async", accept: { label: "Save", action: () => new Promise<void>((resolve) => (finish = resolve)) } });

      await settle(0);
      click("Save");
      await settle(0);
      const idle = host.confirm.confirm({ message: "Idle" });

      await settle(0);

      TestBed.inject(DialogService).closeAll();
      await settle();
      await expect(idle).resolves.toBe(false);
      expect(dialogs()).toHaveLength(1);

      finish!();
      await settle();
      await expect(running).resolves.toBe(true);
    });
  });
});
