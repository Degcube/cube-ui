import { HttpErrorResponse } from "@angular/common/http";
import {
  DEFAULT_REDACT_KEYS,
  formatLogEntry,
  httpErrorLevel,
  isLevelEnabled,
  redactContext,
  resolveDiagnosticsConfig,
  sendsCorrelationId,
  serializeError,
  stripUrlQuery,
} from "./diagnostics-utils";

describe("isLevelEnabled()", () => {
  it("minimum level or above: returns true", () => {
    expect(isLevelEnabled("warn", "warn")).toBe(true);
    expect(isLevelEnabled("error", "warn")).toBe(true);
  });

  it("below the minimum level: returns false", () => {
    expect(isLevelEnabled("info", "warn")).toBe(false);
    expect(isLevelEnabled("debug", "info")).toBe(false);
  });
});

describe("resolveDiagnosticsConfig()", () => {
  it("no options: applies the defaults", () => {
    expect(resolveDiagnosticsConfig()).toEqual({
      minLevel: "debug",
      redactKeys: DEFAULT_REDACT_KEYS,
      memoryCapacity: 200,
      correlationHeader: "X-Correlation-ID",
      correlationOrigins: [],
      slowRequestMs: 3000,
      errorToast: null,
    });
  });
});

describe("stripUrlQuery()", () => {
  it("URL with query string or fragment: removes it", () => {
    expect(stripUrlQuery("/api/users?token=abc")).toBe("/api/users");
    expect(stripUrlQuery("https://example.com/a#section")).toBe("https://example.com/a");
  });

  it("URL without either: keeps it", () => {
    expect(stripUrlQuery("/api/users")).toBe("/api/users");
  });
});

describe("serializeError()", () => {
  it("Error: keeps name, message and stack", () => {
    const error = new TypeError("Boom");

    expect(serializeError(error)).toEqual({ name: "TypeError", message: "Boom", stack: error.stack });
  });

  it("cause chain: follows it up to a limit", () => {
    const chain = new Error("1", { cause: new Error("2", { cause: new Error("3", { cause: new Error("4", { cause: new Error("5") }) }) }) });
    const serialized = serializeError(chain);

    expect(serialized.cause?.cause?.cause?.message).toBe("4");
    expect(serialized.cause?.cause?.cause?.cause).toBeUndefined();
  });

  it("HTTP error: reports the status without the query string", () => {
    const error = new HttpErrorResponse({ status: 503, url: "https://example.com/api?token=abc" });

    expect(serializeError(error)).toEqual({ name: "HttpErrorResponse", message: "HTTP 503 for https://example.com/api", status: 503 });
  });

  it("HTTP error without a URL: reports the status only", () => {
    expect(serializeError(new HttpErrorResponse({ status: 0 })).message).toBe("HTTP 0");
  });

  it("thrown string: uses it as the message", () => {
    expect(serializeError("Nope")).toEqual({ name: "Error", message: "Nope" });
  });

  it("other thrown value: reports it as an unknown error", () => {
    expect(serializeError({ code: 7 })).toEqual({ name: "UnknownError", message: '{"code":7}' });
    expect(serializeError(undefined)).toEqual({ name: "UnknownError", message: "undefined" });
  });

  it("value that cannot be stringified as JSON: falls back to its string form", () => {
    expect(serializeError(BigInt(10))).toEqual({ name: "UnknownError", message: "10" });
  });

  it("thrown object with sensitive keys, as a rethrown response body: redacts them", () => {
    expect(serializeError({ code: 7, user: { password: "hunter2" } })).toEqual({
      name: "UnknownError",
      message: '{"code":7,"user":{"password":"[redacted]"}}',
    });

    expect(serializeError({ pin: "1234" }, ["pin"]).message).toBe('{"pin":"[redacted]"}');
  });

  it("sensitive thrown object as the cause of an error: redacts it there too", () => {
    const serialized = serializeError(new Error("Outer", { cause: { token: "abc" } }));

    expect(serialized.cause?.message).toBe('{"token":"[redacted]"}');
  });

  it("circular thrown object: marks the reference", () => {
    const circular: Record<string, unknown> = {};

    circular["self"] = circular;

    expect(serializeError(circular).message).toBe('{"self":"[circular]"}');
  });

  it("very large thrown value: caps the message", () => {
    const { message } = serializeError({ rows: "x".repeat(5000) });

    expect(message).toHaveLength(2003);
    expect(message.endsWith("...")).toBe(true);
  });
});

describe("redactContext()", () => {
  it("sensitive key in any case or inside a longer key: replaces its value", () => {
    expect(redactContext({ Password: "a", accessToken: "b", userId: 1 }, DEFAULT_REDACT_KEYS)).toEqual({
      Password: "[redacted]",
      accessToken: "[redacted]",
      userId: 1,
    });
  });

  it.each(["x-api-key", "api_key", "API KEY", "private.key", "Set-Cookie"])("%s, a sensitive key written with separators: replaces its value", (key) => {
    expect(redactContext({ [key]: "a", id: 1 }, DEFAULT_REDACT_KEYS)).toEqual({ [key]: "[redacted]", id: 1 });
  });

  it("own key written with separators: matches the key in any spelling", () => {
    expect(redactContext({ sessionId: "a", session_id: "b" }, ["session-id"])).toEqual({ sessionId: "[redacted]", session_id: "[redacted]" });
  });

  it("own key made of separators only: redacts nothing", () => {
    expect(redactContext({ id: 1 }, ["-"])).toEqual({ id: 1 });
  });

  it("nested objects and arrays: redacts them too", () => {
    const context = { user: { name: "Ann", secret: "x" }, items: [{ apiKey: "y", id: 1 }] };

    expect(redactContext(context, DEFAULT_REDACT_KEYS)).toEqual({
      user: { name: "Ann", secret: "[redacted]" },
      items: [{ apiKey: "[redacted]", id: 1 }],
    });
  });

  it("by default: leaves the original untouched", () => {
    const context = { user: { name: "Ann", secret: "x" }, items: [{ apiKey: "y", id: 1 }] };

    redactContext(context, DEFAULT_REDACT_KEYS);

    expect(context.user.secret).toBe("x");
  });

  it("circular and repeated references: marks only the circular ones", () => {
    const shared = { id: 1 };
    const context: Record<string, unknown> = { first: shared, second: shared };

    context["self"] = context;

    expect(redactContext(context, [])).toEqual({ first: { id: 1 }, second: { id: 1 }, self: "[circular]" });
  });

  it("very deep structure: truncates it", () => {
    const deep = { a: { b: { c: { d: { e: { f: { g: 1 } } } } } } };

    expect(JSON.stringify(redactContext(deep, []))).toContain("[truncated]");
  });

  it("dates and primitives: keeps them", () => {
    const date = new Date(0);

    expect(redactContext({ date, count: 0, empty: null }, [])).toEqual({ date, count: 0, empty: null });
  });
});

describe("sendsCorrelationId()", () => {
  const page = "https://app.example.com";

  it("relative or same-origin URL: returns true", () => {
    expect(sendsCorrelationId("/api/users", page, [])).toBe(true);
    expect(sendsCorrelationId("https://app.example.com/api", page, [])).toBe(true);
  });

  it("foreign origin: returns false", () => {
    expect(sendsCorrelationId("https://api.example.com/users", page, [])).toBe(false);
  });

  it("allowed foreign origin: returns true", () => {
    expect(sendsCorrelationId("https://api.example.com/users", page, ["https://api.example.com"])).toBe(true);
  });

  it("unparsable URL: returns false", () => {
    expect(sendsCorrelationId("http://", page, [])).toBe(false);
  });
});

describe("httpErrorLevel()", () => {
  it("client error: returns warn", () => {
    expect(httpErrorLevel(400)).toBe("warn");
    expect(httpErrorLevel(404)).toBe("warn");
    expect(httpErrorLevel(499)).toBe("warn");
  });

  it("any other status: returns error", () => {
    expect(httpErrorLevel(500)).toBe("error");
    expect(httpErrorLevel(0)).toBe("error");
  });
});

describe("formatLogEntry()", () => {
  it("by default: renders timestamp, aligned level, scope and message", () => {
    expect(formatLogEntry({ timestamp: "2026-10-30T12:00:00.000Z", level: "info", scope: "http", message: "Done" })).toBe(
      "2026-10-30T12:00:00.000Z INFO  [http] Done",
    );
  });
});
