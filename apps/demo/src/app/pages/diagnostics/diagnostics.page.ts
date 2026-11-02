import { HttpClient } from "@angular/common/http";
import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { ButtonComponent, LogEntry, LogLevel, LoggerService, MemoryLogSink, ToastComponent, correlationIdOf } from "@cube-ui/components";
import { logLine } from "../../shared/log-line";

/** Entries are shown newest first. */
const VISIBLE_ENTRIES = 30;

@Component({
  selector: "cube-diagnostics-page",
  imports: [ButtonComponent, ToastComponent],
  templateUrl: "./diagnostics.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiagnosticsPage {
  protected readonly memory = inject(MemoryLogSink);
  private readonly _logger = inject(LoggerService).scoped("demo");
  private readonly _http = inject(HttpClient);

  protected readonly levels: LogLevel[] = ["debug", "info", "warn", "error"];
  protected readonly lastRequest = signal<string>("-");
  protected readonly visibleEntries = computed(() => this.memory.entries().slice(-VISIBLE_ENTRIES).reverse());

  protected logAt(level: LogLevel): void {
    if (level === "error")
      this._logger.error("Logged at error", new Error("Example error"), { page: "diagnostics" });
    else
      this._logger[level](`Logged at ${level}`, { page: "diagnostics" });
  }

  protected logSensitive(): void {
    this._logger.info("Login attempt", { user: "ann", password: "hunter2", session: { accessToken: "abc123" } });
  }

  protected request(status: number, delay?: number): void {
    const params: Record<string, number> = delay === undefined ? {} : { delay };

    this.lastRequest.set("Waiting …");
    this._http.get(`/demo-api/${status}`, { params }).subscribe({
      next: () => this.lastRequest.set(`${status}: handled by the caller`),
      error: (error: unknown) => this.lastRequest.set(`${status}: handled by the caller, correlation id ${correlationIdOf(error) ?? "-"}`),
    });
  }

  protected unhandledRequest(): void {
    this._http.get("/demo-api/500", { params: { token: "secret-in-url" } }).subscribe();
  }

  protected throwError(): void {
    throw new Error("Thrown in a click handler");
  }

  protected rejectPromise(): void {
    void Promise.reject(new Error("Rejected promise without catch"));
  }

  protected format(entry: LogEntry): string {
    return logLine(entry);
  }
}
