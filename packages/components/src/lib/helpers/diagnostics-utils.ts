import { HttpErrorResponse } from "@angular/common/http";
import { isDevMode } from "@angular/core";
import { DiagnosticsConfig, DiagnosticsOptions, LogContext, LogEntry, LogLevel, SerializedError } from "../interfaces/logging";

export const DEFAULT_REDACT_KEYS: readonly string[] = ["password", "passwd", "secret", "token", "authorization", "cookie", "apikey"];

const REDACTED = "[redacted]";
const MAX_CONTEXT_DEPTH = 6;
const MAX_CAUSE_DEPTH = 3;
const LEVEL_ORDER: Readonly<Record<LogLevel, number>> = { debug: 0, info: 1, warn: 2, error: 3 };

export function isLevelEnabled(level: LogLevel, minLevel: LogLevel): boolean {
  return LEVEL_ORDER[level] >= LEVEL_ORDER[minLevel];
}

export function resolveDiagnosticsConfig(options: DiagnosticsOptions = {}): DiagnosticsConfig {
  return {
    minLevel: options.minLevel ?? (isDevMode() ? "debug" : "warn"),
    redactKeys: options.redactKeys ?? DEFAULT_REDACT_KEYS,
    memoryCapacity: options.memoryCapacity ?? 200,
    correlationHeader: options.correlationHeader ?? "X-Correlation-ID",
    correlationOrigins: options.correlationOrigins ?? [],
    slowRequestMs: options.slowRequestMs ?? 3000,
    errorToast: options.errorToast ?? null,
  };
}

/** Query string and fragment often carry tokens or personal data. */
export function stripUrlQuery(url: string): string {
  return url.split(/[?#]/, 1)[0];
}

/** HTTP errors keep the status but not the query string of their URL. */
export function serializeError(error: unknown, depth = 0): SerializedError {
  if (error instanceof HttpErrorResponse) {
    const target = error.url ? ` for ${stripUrlQuery(error.url)}` : "";

    return { name: error.name, message: `HTTP ${error.status}${target}`, status: error.status };
  }

  if (error instanceof Error) {
    const hasCause = error.cause !== undefined && depth < MAX_CAUSE_DEPTH;

    return {
      name: error.name,
      message: error.message,
      ...(error.stack ? { stack: error.stack } : {}),
      ...(hasCause ? { cause: serializeError(error.cause, depth + 1) } : {}),
    };
  }

  if (typeof error === "string")
    return { name: "Error", message: error };

  return { name: "UnknownError", message: describeValue(error) };
}

/** Circular references and nesting beyond the depth limit are replaced by markers. */
export function redactContext(context: LogContext, keys: readonly string[]): LogContext {
  const needles = keys.map((key) => key.toLowerCase());
  const path = new WeakSet<object>();

  const visit = (value: unknown, depth: number): unknown => {
    if (typeof value !== "object" || value === null || value instanceof Date)
      return value;

    if (path.has(value))
      return "[circular]";

    if (depth >= MAX_CONTEXT_DEPTH)
      return "[truncated]";

    path.add(value);
    const copy = Array.isArray(value)
      ? value.map((item: unknown) => visit(item, depth + 1))
      : Object.fromEntries(
          Object.entries(value).map(([key, item]) => [key, needles.some((needle) => key.toLowerCase().includes(needle)) ? REDACTED : visit(item, depth + 1)]),
        );

    path.delete(value);

    return copy;
  };

  return visit(context, 0) as LogContext;
}

export function sendsCorrelationId(url: string, pageOrigin: string, allowedOrigins: readonly string[]): boolean {
  try {
    const { origin } = new URL(url, pageOrigin);

    return origin === pageOrigin || allowedOrigins.includes(origin);
  } catch {
    return false;
  }
}

export function httpErrorLevel(status: number): Extract<LogLevel, "warn" | "error"> {
  return status >= 400 && status < 500 ? "warn" : "error";
}

export function formatLogEntry(entry: LogEntry): string {
  return `${entry.timestamp} ${entry.level.toUpperCase().padEnd(5)} [${entry.scope}] ${entry.message}`;
}

function describeValue(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}
