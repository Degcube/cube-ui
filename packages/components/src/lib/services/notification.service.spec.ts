import { TestBed } from "@angular/core/testing";
import { ToastEvent } from "../interfaces/toast-message";
import { NotificationService } from "./notification.service";

describe("NotificationService", () => {
  let service: NotificationService;
  let events: ToastEvent[];

  beforeEach(() => {
    service = TestBed.inject(NotificationService);
    events = [];
    service.messages$.subscribe((event) => events.push(event));
  });

  describe("show()", () => {
    it("no id: emits an add event with the generated id it returns", () => {
      const id = service.show({ severity: "info", summary: "Hello" });

      expect(id).toMatch(/^cube-toast-\d+$/);
      expect(events).toEqual([{ type: "add", message: { severity: "info", summary: "Hello", id } }]);
    });

    it("caller-provided id: keeps it", () => {
      expect(service.show({ id: "mine", summary: "x" })).toBe("mine");
      expect(events[0]).toEqual({ type: "add", message: { id: "mine", summary: "x" } });
    });

    it("repeated calls: generates unique ids", () => {
      expect(service.show({})).not.toBe(service.show({}));
    });
  });

  describe("success(), info(), warn(), error()", () => {
    it("detail and options: merges them into a message of that severity", () => {
      service.success("Saved");
      service.info("Note", "Details");
      service.warn("Careful", undefined, { sticky: true });
      service.error("Failed", "Boom", { key: "errors", life: 10 });

      const messages = events.map((event) => (event.type === "add" ? event.message : null));

      expect(messages[0]).toMatchObject({ severity: "success", summary: "Saved" });
      expect(messages[1]).toMatchObject({ severity: "info", summary: "Note", detail: "Details" });
      expect(messages[2]).toMatchObject({ severity: "warn", summary: "Careful", sticky: true });
      expect(messages[3]).toMatchObject({ severity: "error", summary: "Failed", detail: "Boom", key: "errors", life: 10 });
    });
  });

  describe("showAll()", () => {
    it("several messages: returns an id and emits an add event for each", () => {
      const ids = service.showAll([{ summary: "a" }, { summary: "b" }]);

      expect(ids).toHaveLength(2);
      expect(events.map((event) => event.type)).toEqual(["add", "add"]);
    });
  });

  describe("configure()", () => {
    it("life defaults: applies them to messages without their own life", () => {
      service.configure({ life: 6000, lifeBySeverity: { error: 10_000 } });
      service.info("Note");
      service.error("Failed");
      service.show({ summary: "plain" });
      service.success("Quick", undefined, { life: 500 });

      const lives = events.map((event) => (event.type === "add" ? event.message.life : null));

      expect(lives).toEqual([6000, 10_000, 6000, 500]);
    });

    it("undefined life: restores the unset default", () => {
      service.configure({ life: 6000, lifeBySeverity: { error: 10_000 } });

      service.configure({ life: undefined });
      service.info("Later");
      expect(events.at(-1)).toEqual({ type: "add", message: expect.not.objectContaining({ life: expect.anything() }) });
    });
  });

  describe("dismiss(), clear()", () => {
    it("id or key: emits the matching events", () => {
      service.dismiss("abc");
      service.clear();
      service.clear("side");

      expect(events).toEqual([{ type: "dismiss", id: "abc" }, { type: "clear" }, { type: "clear", key: "side" }]);
    });
  });
});
