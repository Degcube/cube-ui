import { LogEntry } from "../interfaces/logging";
import { ConsoleLogSink } from "./console-log-sink.service";

describe("ConsoleLogSink", () => {
  const entry: LogEntry = { timestamp: "t", level: "error", scope: "s", message: "m" };

  afterEach(() => jest.restoreAllMocks());

  describe("write()", () => {
    it("error entry with context and stack: passes both to console.error", () => {
      const consoleError = jest.spyOn(console, "error").mockImplementation();

      new ConsoleLogSink().write({ ...entry, context: { id: 1 }, error: { name: "Error", message: "m", stack: "the stack" } });

      expect(consoleError).toHaveBeenCalledWith("t ERROR [s] m", { id: 1 }, "the stack");
    });

    it("error without a stack: prints the error object", () => {
      const consoleError = jest.spyOn(console, "error").mockImplementation();
      const error = { name: "Error", message: "m" };

      new ConsoleLogSink().write({ ...entry, error });

      expect(consoleError).toHaveBeenCalledWith("t ERROR [s] m", error);
    });
  });
});
