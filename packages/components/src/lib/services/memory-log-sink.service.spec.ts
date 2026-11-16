import { TestBed } from "@angular/core/testing";
import { provideCubeDiagnostics } from "../helpers/provide-diagnostics";
import { LogEntry } from "../interfaces/logging";
import { MemoryLogSink } from "./memory-log-sink.service";

describe("MemoryLogSink", () => {
  const entry = (message: string): LogEntry => ({ timestamp: "t", level: "info", scope: "s", message });

  describe("write()", () => {
    it("capacity reached: keeps only the latest entries", () => {
      TestBed.configureTestingModule({ providers: [provideCubeDiagnostics({ memoryCapacity: 2 })] });
      const sink = TestBed.inject(MemoryLogSink);

      ["a", "b", "c"].forEach((message) => sink.write(entry(message)));

      expect(sink.entries().map((item) => item.message)).toEqual(["b", "c"]);
    });

    it.each([0, -3, Number.NaN])("capacity %s: keeps nothing", (memoryCapacity) => {
      TestBed.configureTestingModule({ providers: [provideCubeDiagnostics({ memoryCapacity })] });
      const sink = TestBed.inject(MemoryLogSink);

      sink.write(entry("a"));

      expect(sink.entries()).toEqual([]);
    });
  });

  describe("clear()", () => {
    it("stored entries: removes them", () => {
      const sink = TestBed.inject(MemoryLogSink);

      sink.write(entry("a"));

      sink.clear();

      expect(sink.entries()).toEqual([]);
    });
  });
});
