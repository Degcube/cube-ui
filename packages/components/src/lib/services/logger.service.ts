import { Injectable, inject } from "@angular/core";
import { isLevelEnabled, redactContext, serializeError } from "../helpers/diagnostics-utils";
import { ILogger, LogDetails, LogEntry, LogLevel } from "../interfaces/logging";
import { ConsoleLogSink } from "./console-log-sink.service";
import { DIAGNOSTICS_CONFIG, LOG_CLOCK, LOG_SINKS } from "./diagnostics.tokens";

@Injectable({ providedIn: "root" })
export class LoggerService {
  private readonly _config = inject(DIAGNOSTICS_CONFIG);
  private readonly _now = inject(LOG_CLOCK);

  private readonly _sinks = inject(LOG_SINKS, { optional: true }) ?? [inject(ConsoleLogSink)];

  public scoped<TScope extends string>(scope: TScope): ILogger<TScope> {
    const log = (level: LogLevel, message: string, details: LogDetails = {}): void => this._write(level, scope, message, details);

    return {
      scope,
      log,
      debug: (message, context): void => log("debug", message, { context }),
      info: (message, context): void => log("info", message, { context }),
      warn: (message, context): void => log("warn", message, { context }),
      error: (message, error, context): void => log("error", message, { error, context }),
    };
  }

  private _write(level: LogLevel, scope: string, message: string, { error, context }: LogDetails): void {
    if (!isLevelEnabled(level, this._config.minLevel))
      return;

    const entry: LogEntry = {
      timestamp: new Date(this._now()).toISOString(),
      level,
      scope,
      message,
      ...(context ? { context: redactContext(context, this._config.redactKeys) } : {}),
      ...(error === undefined ? {} : { error: serializeError(error, this._config.redactKeys) }),
    };

    // A failing sink neither breaks the caller nor keeps the other sinks from the entry.
    for (const sink of this._sinks) {
      try {
        sink.write(entry);
      } catch (failure) {
        console.error("Log sink failed", failure);
      }
    }
  }
}
