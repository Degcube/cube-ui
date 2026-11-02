import { LogEntry, formatLogEntry } from "@cube-ui/components";

/** One log entry as a line of text, with its context and error message behind it. */
export function logLine(entry: LogEntry): string {
  const details = { ...entry.context, ...(entry.error ? { error: entry.error.message } : {}) };

  return Object.keys(details).length > 0 ? `${formatLogEntry(entry)} ${JSON.stringify(details)}` : formatLogEntry(entry);
}
