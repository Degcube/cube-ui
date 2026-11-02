import { Injectable, computed } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideCubeDiagnostics } from "../helpers/provide-diagnostics";
import { ILogger, LogSink } from "../interfaces/logging";
import { LOG_CLOCK } from "./diagnostics.tokens";
import { LoggerService } from "./logger.service";
import { MemoryLogSink } from "./memory-log-sink.service";

@Injectable()
class FailingSink implements LogSink {
  public write(): void {
    throw new Error("Sink down");
  }
}

describe("LoggerService", () => {
  const setup = (options: Parameters<typeof provideCubeDiagnostics>[0] = { sinks: [MemoryLogSink], minLevel: "debug" }) => {
    TestBed.configureTestingModule({ providers: [provideCubeDiagnostics(options), { provide: LOG_CLOCK, useValue: () => 0 }] });
    const service = TestBed.inject(LoggerService);

    return { service, logger: service.scoped("app"), memory: TestBed.inject(MemoryLogSink) };
  };

  afterEach(() => jest.restoreAllMocks());

  describe("scoped()", () => {
    it("by default: writes structured entries with timestamp, level and scope", () => {
      const { logger, memory } = setup();

      logger.info("Saved", { id: 7 });

      expect(memory.entries()).toEqual([{ timestamp: "1970-01-01T00:00:00.000Z", level: "info", scope: "app", message: "Saved", context: { id: 7 } }]);
    });

    it("different scopes: keeps the logger types apart", () => {
      const { service } = setup();
      const scoped: ILogger<"checkout"> = service.scoped("checkout");
      // @ts-expect-error loggers of different scopes are different types
      const other: ILogger<"payment"> = scoped;

      expect(other.scope).toBe("checkout");
    });

    it("every logger method: writes an entry of its level with the scope and its details", () => {
      const { service, memory } = setup();
      const scoped: ILogger<"checkout"> = service.scoped("checkout");

      scoped.debug("a");
      scoped.info("b");
      scoped.warn("c");
      scoped.error("d", new Error("Boom"), { orderId: 1 });
      scoped.log("warn", "e", { context: { id: 1 } });

      expect(memory.entries().map((entry) => entry.level)).toEqual(["debug", "info", "warn", "error", "warn"]);
      expect(memory.entries().map((entry) => entry.scope)).toEqual(["checkout", "checkout", "checkout", "checkout", "checkout"]);
      expect(memory.entries()[3]).toMatchObject({ error: { message: "Boom" }, context: { orderId: 1 } });
      expect(memory.entries()[4]).toMatchObject({ message: "e", context: { id: 1 } });
    });

    it("entry below the minimum level: discards it", () => {
      const { logger, memory } = setup({ sinks: [MemoryLogSink], minLevel: "warn" });

      logger.info("hidden");
      logger.warn("shown");

      expect(memory.entries().map((entry) => entry.message)).toEqual(["shown"]);
    });

    it("sensitive context: redacts it before it reaches a sink", () => {
      const { logger, memory } = setup();

      logger.info("Login", { user: "ann", password: "hunter2" });

      expect(memory.entries()[0].context).toEqual({ user: "ann", password: "[redacted]" });
    });

    it("configured redact keys: replaces the default keys", () => {
      const { logger, memory } = setup({ sinks: [MemoryLogSink], minLevel: "debug", redactKeys: ["iban"] });

      logger.info("Payment", { iban: "DE00", password: "kept" });

      expect(memory.entries()[0].context).toEqual({ iban: "[redacted]", password: "kept" });
    });

    it("failing sink: does not throw at the caller, keeps serving the other sinks and reports the failure on the console", () => {
      const consoleError = jest.spyOn(console, "error").mockImplementation();
      const { logger, memory } = setup({ sinks: [FailingSink, MemoryLogSink], minLevel: "debug" });

      expect(() => logger.info("Still works")).not.toThrow();

      expect(memory.entries()).toHaveLength(1);
      expect(consoleError).toHaveBeenCalledWith("Log sink failed", expect.any(Error));
    });

    it("inside a computed signal: writes the entry", () => {
      const { logger, memory } = setup();
      const value = computed(() => {
        logger.warn("Computed ran");

        return 1;
      });

      expect(value()).toBe(1);
      expect(memory.entries()).toHaveLength(1);
    });

    it("no sink configured: falls back to the console", () => {
      const consoleInfo = jest.spyOn(console, "info").mockImplementation();

      TestBed.inject(LoggerService).scoped("app").info("Hello");

      expect(consoleInfo).toHaveBeenCalledWith(expect.stringContaining("INFO  [app] Hello"));
    });
  });
});
