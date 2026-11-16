import { HttpClient, provideHttpClient, withInterceptors } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { ErrorHandler } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { firstValueFrom } from "rxjs";
import { provideCubeDiagnostics } from "../helpers/provide-diagnostics";
import { DiagnosticsOptions } from "../interfaces/logging";
import { ToastEvent } from "../interfaces/toast-message";
import { diagnosticsInterceptor } from "./diagnostics.interceptor";
import { CORRELATION_ID_FACTORY, LOG_CLOCK } from "./diagnostics.tokens";
import { MemoryLogSink } from "./memory-log-sink.service";
import { NotificationService } from "./notification.service";
import { TextsService } from "./texts.service";

describe("CubeErrorHandler", () => {
  let time = 0;

  const setup = (options: DiagnosticsOptions = {}) => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([diagnosticsInterceptor])),
        provideHttpClientTesting(),
        provideCubeDiagnostics({ sinks: [MemoryLogSink], minLevel: "debug", ...options }),
        { provide: CORRELATION_ID_FACTORY, useValue: () => "generated-id" },
        { provide: LOG_CLOCK, useValue: () => time },
      ],
    });

    const toasts: ToastEvent[] = [];

    TestBed.inject(NotificationService).messages$.subscribe((event) => toasts.push(event));

    return { handler: TestBed.inject(ErrorHandler), memory: TestBed.inject(MemoryLogSink), toasts };
  };

  afterEach(() => jest.restoreAllMocks());

  describe("handleError()", () => {
    it("no errorToast: logs the error with id and path and shows no toast", () => {
      const { handler, memory, toasts } = setup();

      handler.handleError(new Error("Boom"));

      expect(memory.entries()[0]).toMatchObject({
        level: "error",
        scope: "error-handler",
        message: "Unhandled error",
        error: { name: "Error", message: "Boom" },
        context: { errorId: "generated-id", path: "/" },
      });

      expect(toasts).toEqual([]);
    });

    it("errorToast: shows the error id with the toast options", () => {
      const { handler, toasts } = setup({ errorToast: { summary: "Something went wrong", key: "errors", sticky: true } });

      handler.handleError(new Error("Boom"));

      expect(toasts[0]).toMatchObject({
        type: "add",
        message: { severity: "error", summary: "Something went wrong", detail: "Error ID: generated-id", key: "errors", sticky: true },
      });
    });

    it("errorToast with German in use: words the error id in German", () => {
      const { handler, toasts } = setup({ errorToast: { summary: "Fehler" } });

      TestBed.inject(TextsService).use("de");
      handler.handleError(new Error("Boom"));

      expect(toasts[0]).toMatchObject({ message: { detail: "Fehler-ID: generated-id" } });
    });

    it("errorToast with a detail function: lets the app word the toast", () => {
      const { handler, toasts } = setup({ errorToast: { summary: "Fehler", detail: (id) => `Fehler-ID: ${id}` } });

      handler.handleError(new Error("Boom"));

      expect(toasts[0]).toMatchObject({ message: { detail: "Fehler-ID: generated-id" } });
    });

    it("errorToast, errors in quick succession: logs each one but shows one toast until two seconds have passed", () => {
      const { handler, memory, toasts } = setup({ errorToast: { summary: "Oops" } });

      time = 10_000;
      handler.handleError(new Error("First"));
      time = 11_999;
      handler.handleError(new Error("Second"));

      expect(toasts).toHaveLength(1);
      expect(memory.entries()).toHaveLength(2);

      time = 12_000;
      handler.handleError(new Error("Third"));

      expect(toasts).toHaveLength(2);
    });

    it("failed request: uses its correlation id, so client and server log share one id", async () => {
      const { handler, memory } = setup();
      // An id of its own: with the factory's id, a handler that ignores the request would pass as well.
      const headers = { "X-Correlation-ID": "from-request" };
      const result = firstValueFrom(TestBed.inject(HttpClient).get("/api/users", { headers }));
      const request = TestBed.inject(HttpTestingController).expectOne("/api/users");
      const sentId = request.request.headers.get("X-Correlation-ID");

      request.flush(null, { status: 500, statusText: "Server Error" });

      handler.handleError(await result.catch((failure: unknown) => failure));

      expect(sentId).toBe("from-request");
      expect(memory.entries().at(-1)).toMatchObject({ context: { errorId: sentId }, error: { status: 500 } });
    });

    it("handling that fails: reports it on the console instead of throwing", () => {
      const consoleError = jest.spyOn(console, "error").mockImplementation();
      const { handler } = setup({
        errorToast: {
          summary: "Oops",
          detail: () => {
            throw new Error("Toast failed");
          },
        },
      });
      const original = new Error("Boom");

      expect(() => handler.handleError(original)).not.toThrow();

      expect(consoleError).toHaveBeenCalledWith("Error handling failed", expect.any(Error), original);
    });
  });
});
