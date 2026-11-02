import { InjectionToken } from "@angular/core";
import { resolveDiagnosticsConfig } from "../helpers/diagnostics-utils";
import { DiagnosticsConfig, LogSink } from "../interfaces/logging";

/** Without any provided sink, entries go to `ConsoleLogSink`. */
export const LOG_SINKS = new InjectionToken<readonly LogSink[]>("LOG_SINKS");

export const DIAGNOSTICS_CONFIG = new InjectionToken<DiagnosticsConfig>("DIAGNOSTICS_CONFIG", {
  providedIn: "root",
  factory: (): DiagnosticsConfig => resolveDiagnosticsConfig(),
});

/** Replaceable, so tests stay deterministic. */
export const LOG_CLOCK = new InjectionToken<() => number>("LOG_CLOCK", {
  providedIn: "root",
  factory: (): (() => number) => () => Date.now(),
});

/** Replaceable, so tests can assert exact ids. */
export const CORRELATION_ID_FACTORY = new InjectionToken<() => string>("CORRELATION_ID_FACTORY", {
  providedIn: "root",
  // Not crypto.randomUUID(): it only exists in secure contexts and would break every request on plain http.
  factory: (): (() => string) => () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join(""),
});
