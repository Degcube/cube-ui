import { Injectable } from "@angular/core";
import { formatLogEntry } from "../helpers/diagnostics-utils";
import { LogEntry, LogSink } from "../interfaces/logging";

@Injectable({ providedIn: "root" })
export class ConsoleLogSink implements LogSink {
  public write(entry: LogEntry): void {
    const details: unknown[] = [];

    if (entry.context)
      details.push(entry.context);

    if (entry.error)
      details.push(entry.error.stack ?? entry.error);

    console[entry.level](formatLogEntry(entry), ...details);
  }
}
