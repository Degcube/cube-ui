import { HttpClient, HttpErrorResponse, HttpEventType, HttpHeaders, HttpInterceptorFn, provideHttpClient, withInterceptors } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { firstValueFrom, throwError } from "rxjs";
import { provideCubeDiagnostics } from "../helpers/provide-diagnostics";
import { correlationIdOf, diagnosticsInterceptor } from "./diagnostics.interceptor";
import { CORRELATION_ID_FACTORY, LOG_CLOCK } from "./diagnostics.tokens";
import { MemoryLogSink } from "./memory-log-sink.service";

describe("diagnosticsInterceptor", () => {
  const HEADER = "X-Correlation-ID";
  let http: HttpClient;
  let backend: HttpTestingController;
  let memory: MemoryLogSink;
  let time: number;
  let ids: number;
  let thrown: unknown;

  const failing: HttpInterceptorFn = (request, next) => (request.url === "/api/broken" ? throwError(() => thrown) : next(request));

  const lastEntry = () => memory.entries().at(-1);

  beforeEach(() => {
    time = 1000;
    ids = 0;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([diagnosticsInterceptor, failing])),
        provideHttpClientTesting(),
        provideCubeDiagnostics({ sinks: [MemoryLogSink], minLevel: "debug", slowRequestMs: 500, correlationOrigins: ["https://partner.example.com"] }),
        { provide: LOG_CLOCK, useValue: () => time },
        { provide: CORRELATION_ID_FACTORY, useValue: () => `id-${++ids}` },
      ],
    });

    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    memory = TestBed.inject(MemoryLogSink);
  });

  afterEach(() => backend.verify());

  describe("request", () => {
    it.each(["/api/users", "https://partner.example.com/data"])("%s: adds the correlation id for same-origin and allowed foreign origins", (url) => {
      http.get(url).subscribe();

      const request = backend.expectOne(url);

      expect(request.request.headers.get(HEADER)).toBe("id-1");
      request.flush([]);
    });

    it("other origin: does not send the id but still logs it", () => {
      http.get("https://other.example.com/data").subscribe();

      const request = backend.expectOne("https://other.example.com/data");

      expect(request.request.headers.has(HEADER)).toBe(false);
      request.flush([]);
      expect(lastEntry()?.context).toMatchObject({ correlationId: "id-1" });
    });

    it("id set by the caller: keeps it", () => {
      http.get("/api/users", { headers: new HttpHeaders({ [HEADER]: "from-caller" }) }).subscribe();

      const request = backend.expectOne("/api/users");

      expect(request.request.headers.get(HEADER)).toBe("from-caller");
      request.flush([]);
      expect(lastEntry()?.context).toMatchObject({ correlationId: "from-caller" });
    });
  });

  describe("response", () => {
    it("success: logs debug with the duration, without the query string", () => {
      http.get("/api/users?token=abc").subscribe();
      time += 120;

      backend.expectOne("/api/users?token=abc").flush([]);

      expect(lastEntry()).toMatchObject({
        level: "debug",
        scope: "http",
        message: "Request succeeded",
        context: { correlationId: "id-1", method: "GET", url: "/api/users", status: 200, durationMs: 120 },
      });
    });

    it("slow request: logs a warning", () => {
      http.get("/api/users").subscribe();
      time += 500;

      backend.expectOne("/api/users").flush([]);

      expect(lastEntry()).toMatchObject({ level: "warn", message: "Slow request", context: { durationMs: 500 } });
    });

    it("progress event: logs nothing", () => {
      http.get("/api/users", { reportProgress: true, observe: "events" }).subscribe();

      const request = backend.expectOne("/api/users");

      request.event({ type: HttpEventType.DownloadProgress, loaded: 1 });

      expect(memory.entries()).toEqual([]);
      request.flush([]);
    });
  });

  describe("error response", () => {
    it("client error: logs a warning and passes it on unchanged", async () => {
      const result = firstValueFrom(http.get("/api/users/7"));

      backend.expectOne("/api/users/7").flush(null, { status: 404, statusText: "Not Found" });

      const error = await result.catch((failure: unknown) => failure);

      expect(lastEntry()).toMatchObject({ level: "warn", message: "Request failed", context: { status: 404 }, error: { status: 404 } });
      expect(error).toBeInstanceOf(HttpErrorResponse);
    });

    it("server error: logs an error", () => {
      http.get("/api/users").subscribe({ error: () => undefined });
      backend.expectOne("/api/users").flush(null, { status: 500, statusText: "Server Error" });
      expect(lastEntry()?.level).toBe("error");
    });

    it("network error: logs an error with status 0", () => {
      http.get("/api/offline").subscribe({ error: () => undefined });
      backend.expectOne("/api/offline").error(new ProgressEvent("error"));
      expect(lastEntry()).toMatchObject({ level: "error", context: { status: 0 } });
    });

    it("primitive thrown by a later interceptor: logs it as an error and passes it on unchanged", async () => {
      thrown = "offline";

      const error = await firstValueFrom(http.get("/api/broken")).catch((failure: unknown) => failure);

      expect(lastEntry()).toMatchObject({ level: "error", message: "Request failed", context: { status: 0 }, error: { message: "offline" } });
      expect(error).toBe("offline");
    });

    it("other error thrown by a later interceptor: exposes the id of the request", async () => {
      thrown = new Error("Timeout");

      const error = await firstValueFrom(http.get("/api/broken")).catch((failure: unknown) => failure);

      expect(error).toBe(thrown);
      expect(correlationIdOf(error)).toBe("id-1");
    });

    it("two failed requests: exposes the id of each one to error handling", async () => {
      const first = firstValueFrom(http.get("/api/users"));
      const second = firstValueFrom(http.get("/api/orders"));

      backend.expectOne("/api/orders").flush(null, { status: 500, statusText: "Server Error" });
      backend.expectOne("/api/users").flush(null, { status: 500, statusText: "Server Error" });

      const firstError = await first.catch((failure: unknown) => failure);
      const secondError = await second.catch((failure: unknown) => failure);

      expect(correlationIdOf(firstError)).toBe("id-1");
      expect(correlationIdOf(secondError)).toBe("id-2");
    });
  });
});

describe("correlationIdOf()", () => {
  it("error that passed no interceptor: finds no correlation id", () => {
    expect(correlationIdOf(new Error("x"))).toBeUndefined();
    expect(correlationIdOf(new HttpErrorResponse({ status: 500 }))).toBeUndefined();
    expect(correlationIdOf("offline")).toBeUndefined();
  });
});
