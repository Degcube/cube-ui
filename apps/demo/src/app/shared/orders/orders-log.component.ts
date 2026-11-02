import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { MemoryLogSink } from "@cube-ui/components";
import { logLine } from "../log-line";

const SCOPES: readonly string[] = ["orders", "http"];
const VISIBLE_ENTRIES = 8;

@Component({
  selector: "cube-orders-log",
  template: `<section class="card">
    <h2>Log</h2>
    <p class="hint">What the store and the HTTP interceptor write. The reference of an error is the correlation id of its request.</p>
    <pre class="output">{{ text() || "No entries yet." }}</pre>
  </section>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrdersLogComponent {
  private readonly _sink = inject(MemoryLogSink);

  protected readonly text = computed<string>(() =>
    this._sink
      .entries()
      .filter((entry) => SCOPES.includes(entry.scope))
      .slice(-VISIBLE_ENTRIES)
      .map(logLine)
      .join("\n"),
  );
}
