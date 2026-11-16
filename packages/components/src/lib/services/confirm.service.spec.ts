import { TestBed } from "@angular/core/testing";
import { ConfirmService } from "./confirm.service";
import { TextsService } from "./texts.service";

describe("ConfirmService", () => {
  let service: ConfirmService;

  const dialogs = (): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>(".cube-confirm-dialog"));
  const labels = (): string[] =>
    Array.from(document.querySelectorAll<HTMLElement>(".cube-dialog__footer button")).map((button) => button.textContent?.trim() ?? "");

  // Change detection is scheduled through (faked) timers: advance them (plus a tick) so the view renders.
  const settle = async (ms = 250): Promise<void> => {
    await jest.advanceTimersByTimeAsync(ms);
    await jest.advanceTimersByTimeAsync(20);
  };

  beforeEach(() => {
    service = TestBed.inject(ConfirmService);
    jest.useFakeTimers();
  });

  afterEach(async () => {
    service.dismissAll();
    await settle();
    jest.useRealTimers();
    expect(dialogs()).toHaveLength(0);
  });

  describe("confirm()", () => {
    it("no host element in a template: opens a dialog in the body", async () => {
      void service.confirm({ message: "Standalone" });

      await settle(0);

      expect(dialogs()).toHaveLength(1);
      expect(dialogs()[0].parentElement).toBe(document.body);
      expect(labels()).toEqual(["No", "Yes"]);
    });

    it("message without a header: names the dialog by the message and does not describe it by the same text", async () => {
      void service.confirm({ message: "Delete the file?" });

      await settle(0);

      const dialog = document.querySelector(".cube-confirm-dialog .cube-dialog__dialog");

      expect(dialog?.getAttribute("aria-labelledby")).toBe(document.querySelector(".cube-confirm-dialog__message")?.id);
      expect(dialog?.hasAttribute("aria-describedby")).toBe(false);
    });

    it("header and message: names the dialog by the header and describes it by the message", async () => {
      void service.confirm({ header: "Delete", message: "Delete the file?" });

      await settle(0);

      const dialog = document.querySelector(".cube-confirm-dialog .cube-dialog__dialog");

      expect(dialog?.getAttribute("aria-labelledby")).toBe(document.querySelector(".cube-confirm-dialog__header")?.id);
      expect(dialog?.getAttribute("aria-describedby")).toBe(document.querySelector(".cube-confirm-dialog__message")?.id);
    });

    it("German in use: labels the buttons in German", async () => {
      TestBed.inject(TextsService).use("de");
      void service.confirm({ message: "Wirklich?" });

      await settle(0);

      expect(labels()).toEqual(["Nein", "Ja"]);
    });

    it("plain label and full button config: accepts both", async () => {
      void service.confirm({ message: "x", accept: "Delete", reject: { label: "Keep", variant: "ghost" } });
      await settle(0);

      expect(labels()).toEqual(["Keep", "Delete"]);
      expect(document.querySelector(".cube-dialog__footer button")?.classList.contains("cube-button--ghost")).toBe(true);
    });

    it("action that throws something other than an Error: rejects with that same value", async () => {
      const failure = { status: 503, correlationId: "abc-123" };
      const promise = service.confirm({
        message: "Save?",
        accept: {
          action: (): never => {
            throw failure;
          },
        },
      });
      const rejection = expect(promise).rejects.toBe(failure);

      await settle(0);

      document.querySelector<HTMLButtonElement>(".cube-dialog__footer button:last-child")?.click();
      await settle();
      await rejection;
    });
  });

  describe("configure()", () => {
    it("label configured, then another language in use: keeps the configured label", async () => {
      service.configure({ acceptLabel: "Delete" });
      TestBed.inject(TextsService).use("de");
      void service.confirm({ message: "Wirklich?" });
      await settle(0);

      expect(labels()).toEqual(["Nein", "Delete"]);
    });

    it("several calls: merges the defaults", async () => {
      service.configure({ okLabel: "Verstanden", closable: true });
      service.configure({ closeOnEscape: false });
      void service.alert({ message: "Hi" });
      await settle(0);

      expect(labels()).toEqual(["Verstanden"]);
      expect(document.querySelector(".cube-dialog__close")).not.toBeNull();
    });

    it("undefined values: restores the built-ins", async () => {
      service.configure({ okLabel: "Verstanden", closable: true });
      service.configure({ closeOnEscape: false });
      service.configure({ okLabel: undefined, closable: undefined, closeOnEscape: undefined });
      void service.alert({ message: "Hi" });
      await settle(0);
      expect(labels()).toEqual(["OK"]);
      expect(document.querySelector(".cube-dialog__close")).toBeNull();
    });
  });

  describe("dismissAll()", () => {
    it("open dialog: closes it with false", async () => {
      const promise = service.confirm({ message: "Standalone" });

      await settle(0);

      service.dismissAll();
      await settle();
      await expect(promise).resolves.toBe(false);
      expect(dialogs()).toHaveLength(0);
    });
  });
});
