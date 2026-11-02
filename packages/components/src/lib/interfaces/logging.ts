import { Type } from "@angular/core";
import { ToastOptions } from "./toast-message";

/** From most to least verbose. */
export type LogLevel = "debug" | "info" | "warn" | "error";

export type LogContext = Readonly<Record<string, unknown>>;

/** Plain data, so sinks can print or send it as JSON. */
export interface SerializedError {
  name: string;
  message: string;
  stack?: string;
  /** HTTP status, set for `HttpErrorResponse`. */
  status?: number;
  cause?: SerializedError;
}

export interface LogEntry {
  /** ISO 8601. */
  timestamp: string;
  level: LogLevel;
  /** Area the entry belongs to, e.g. `http` or `checkout`. */
  scope: string;
  message: string;
  /** Sensitive keys are already redacted. */
  context?: LogContext;
  error?: SerializedError;
}

/**
 * Implementations must not call the logger themselves. A sink that posts to a server has to bypass the interceptors
 * (`new HttpClient(inject(HttpBackend))`) and must not log its failures: otherwise every shipment is logged and shipped again without end.
 */
export interface LogSink {
  write(entry: LogEntry): void;
}

/**
 * Logging API of `LoggerService` and of the loggers returned by `scoped()`. `TScope` is the literal scope name:
 * `scoped("checkout")` returns an `ILogger<"checkout">`, which is not assignable to an `ILogger<"payment">`.
 */
export interface LogDetails {
  error?: unknown;
  context?: LogContext;
}

export interface ILogger<TScope extends string = string> {
  /** Also what makes loggers of different scopes distinct types. */
  readonly scope: TScope;
  debug(message: string, context?: LogContext): void;
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, error?: unknown, context?: LogContext): void;
  /** For levels only known at runtime. */
  log(level: LogLevel, message: string, details?: LogDetails): void;
}

/** Toast shown for unhandled errors. Everything of `ToastOptions` is passed on, e.g. `key` or `sticky`. */
export interface ErrorToastOptions extends ToastOptions {
  summary: string;
  /** Builds the toast text from the error id, so users can quote it (default: `Error ID: <id>`). */
  detail?: (errorId: string) => string;
}

export interface DiagnosticsOptions {
  /** Entries below this level are discarded (default: `debug` in dev mode, otherwise `warn`). */
  minLevel?: LogLevel;
  /** Sinks that receive every entry (default: `ConsoleLogSink`). */
  sinks?: Type<LogSink>[];
  /** Context keys whose values are replaced, matched case-insensitively as substrings (default: `DEFAULT_REDACT_KEYS`). */
  redactKeys?: string[];
  /** Entries kept by `MemoryLogSink` (default 200). */
  memoryCapacity?: number;
  /** Header carrying the correlation id (default `X-Correlation-ID`). */
  correlationHeader?: string;
  /** Foreign origins that may receive the header. Same-origin requests always do; other origins would need a CORS preflight. */
  correlationOrigins?: string[];
  /** Successful requests slower than this are logged as warning (default 3000). */
  slowRequestMs?: number;
  /** Shows a toast with the error id for every unhandled error. Needs a `<cube-toast>` on the page. */
  errorToast?: ErrorToastOptions;
}

/** `DiagnosticsOptions` after defaults were applied. */
export interface DiagnosticsConfig {
  minLevel: LogLevel;
  redactKeys: readonly string[];
  memoryCapacity: number;
  correlationHeader: string;
  correlationOrigins: readonly string[];
  slowRequestMs: number;
  errorToast: ErrorToastOptions | null;
}
