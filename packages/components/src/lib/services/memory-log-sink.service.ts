import { Injectable, Signal, inject, signal, untracked } from "@angular/core";
import { LogEntry, LogSink } from "../interfaces/logging";
import { DIAGNOSTICS_CONFIG } from "./diagnostics.tokens";

@Injectable({ providedIn: "root" })
export class MemoryLogSink implements LogSink {
  private readonly _capacity = inject(DIAGNOSTICS_CONFIG).memoryCapacity;

  private readonly _entries = signal<readonly LogEntry[]>([]);

  /** Latest entries, oldest first. */
  public readonly entries: Signal<readonly LogEntry[]> = this._entries.asReadonly();

  public write(entry: LogEntry): void {
    // `slice(-0)` is the whole list, so a capacity of 0 would keep everything instead of nothing.
    if (!(this._capacity >= 1))
      return;

    // Logging must work inside computed() and during rendering, where a tracked signal write would throw.
    untracked(() => this._entries.update((entries) => [...entries, entry].slice(-this._capacity)));
  }

  public clear(): void {
    this._entries.set([]);
  }
}
