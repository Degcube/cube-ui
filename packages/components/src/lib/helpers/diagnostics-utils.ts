import { HttpErrorResponse } from "@angular/common/http";
import { isDevMode } from "@angular/core";
import { DiagnosticsConfig, DiagnosticsOptions, LogContext, LogEntry, LogLevel, SerializedError } from "../interfaces/logging";

export const DEFAULT_REDACT_KEYS: readonly string[] = [
  "password",
  "passwd",
  "pwd",
  "secret",
  "token",
  "authorization",
  "cookie",
  "apikey",
  "credential",
  "privatekey",
];

const REDACTED = "[redacted]";
const MAX_CONTEXT_DEPTH = 6;
const MAX_CAUSE_DEPTH = 3;
const MAX_VALUE_LENGTH = 2000;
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

/**
 * HTTP errors keep the status but not the query string of their URL. A thrown value that is no error is often a request or
 * response body, so it is redacted like a context and capped in length.
 */
export function serializeError(error: unknown, redactKeys: readonly string[] = DEFAULT_REDACT_KEYS, depth = 0): SerializedError {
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
      ...(hasCause ? { cause: serializeError(error.cause, redactKeys, depth + 1) } : {}),
    };
  }

  if (typeof error === "string")
    return { name: "Error", message: error };

  return { name: "UnknownError", message: describeValue(redactValue(error, redactKeys)) };
}

/** Circular references and nesting beyond the depth limit are replaced by markers. */
export function redactContext(context: LogContext, keys: readonly string[]): LogContext {
  return redactValue(context, keys) as LogContext;
}

function redactValue(root: unknown, keys: readonly string[]): unknown {
  // A key that is all separators would turn into an empty needle, which every key contains.
  const needles = keys.map(normalizeKey).filter((needle) => needle !== "");
  const path = new WeakSet<object>();
  const isSensitive = (key: string): boolean => {
    const normalized = normalizeKey(key);

    return needles.some((needle) => normalized.includes(needle));
  };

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
      : Object.fromEntries(Object.entries(value).map(([key, item]) => [key, isSensitive(key) ? REDACTED : visit(item, depth + 1)]));

    path.delete(value);

    return copy;
  };

  return visit(root, 0);
}

/** `x-api-key`, `api_key` and `apiKey` are one key to a reader, so neither case nor separators count. */
function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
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
  let text: string;

  try {
    text = JSON.stringify(value) ?? String(value);
  } catch {
    text = String(value);
  }

  return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH)}...` : text;
}
