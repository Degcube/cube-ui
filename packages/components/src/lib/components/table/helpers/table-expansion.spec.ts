import { signal } from "@angular/core";
import { TableExpansionState } from "./table-expansion";

interface Row {
  id: number;
}

const a: Row = { id: 1 };
const b: Row = { id: 2 };

describe("TableExpansionState", () => {
  const expandedRowKeys = signal<Record<string, boolean>>({});
  let state: TableExpansionState<Row>;

  beforeEach(() => {
    expandedRowKeys.set({});
    state = new TableExpansionState<Row>({ expandedRowKeys, key: (row) => String(row.id) });
  });

  describe("isExpanded()", () => {
    it("key in the map: is true, others false", () => {
      expandedRowKeys.set({ "2": true });

      expect(state.isExpanded(b)).toBe(true);
      expect(state.isExpanded(a)).toBe(false);
    });
  });

  describe("toggle()", () => {
    it("collapsed row: adds its key and returns true", () => {
      expandedRowKeys.set({ "1": true });

      expect(state.toggle(b)).toBe(true);
      expect(expandedRowKeys()).toEqual({ "1": true, "2": true });
    });

    it("expanded row: removes its key and returns false", () => {
      expandedRowKeys.set({ "1": true, "2": true });

      expect(state.toggle(a)).toBe(false);
      expect(expandedRowKeys()).toEqual({ "2": true });
    });
  });

  describe("reset()", () => {
    it("expanded rows: collapses them all", () => {
      expandedRowKeys.set({ "1": true });

      state.reset();

      expect(expandedRowKeys()).toEqual({});
    });
  });
});
