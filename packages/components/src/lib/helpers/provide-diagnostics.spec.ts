import { ErrorHandler } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { Router, provideRouter, withNavigationErrorHandler } from "@angular/router";
import { LOG_SINKS } from "../services/diagnostics.tokens";
import { CubeErrorHandler } from "../services/error-handler.service";
import { MemoryLogSink } from "../services/memory-log-sink.service";
import { ConsoleLogSink } from "../services/console-log-sink.service";
import { logNavigationError, provideCubeDiagnostics } from "./provide-diagnostics";

describe("provideCubeDiagnostics()", () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideCubeDiagnostics()] });
  });

  it("by default: registers the console sink", () => {
    const sinks = TestBed.inject(LOG_SINKS);

    expect(sinks).toHaveLength(1);
    expect(sinks[0]).toBeInstanceOf(ConsoleLogSink);
  });

  it("by default: registers the error handler", () => {
    expect(TestBed.inject(ErrorHandler)).toBeInstanceOf(CubeErrorHandler);
  });
});

describe("logNavigationError()", () => {
  it("failed navigation: logs it without the query string", async () => {
    TestBed.configureTestingModule({
      providers: [
        provideCubeDiagnostics({ sinks: [MemoryLogSink], minLevel: "debug" }),
        provideRouter([{ path: "broken", loadComponent: () => Promise.reject(new Error("Chunk failed")) }], withNavigationErrorHandler(logNavigationError)),
      ],
    });

    await TestBed.inject(Router)
      .navigateByUrl("/broken?token=abc")
      .catch(() => undefined);

    expect(TestBed.inject(MemoryLogSink).entries()[0]).toMatchObject({
      level: "error",
      scope: "router",
      message: "Navigation failed",
      error: { message: "Chunk failed" },
      context: { url: "/broken" },
    });
  });
});
