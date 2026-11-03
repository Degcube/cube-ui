import { signal } from "@angular/core";
import { TableSelectionState } from "./table-selection";
import { TableSelection, TableSelectionMode } from "../table.types";

interface Row {
  id: number;
  locked?: boolean;
}

const a: Row = { id: 1 };
const b: Row = { id: 2 };
const c: Row = { id: 3, locked: true };
const d: Row = { id: 4 };
const all = [a, b, c, d];

describe("TableSelectionState", () => {
  const mode = signal<TableSelectionMode>("multiple");
  const selection = signal<TableSelection<Row>>([]);
  const metaKeySelection = signal(false);
  const rows = signal<Row[]>(all);
  const candidateRows = signal<Row[]>(all);
  const rowSelectable = signal<((row: Row) => boolean) | null>(null);
  let state: TableSelectionState<Row>;

  const ids = (): number[] => state.asArray().map((row) => row.id);

  beforeEach(() => {
    mode.set("multiple");
    selection.set([]);
    metaKeySelection.set(false);
    rows.set(all);
    candidateRows.set(all);
    rowSelectable.set(null);
    state = new TableSelectionState<Row>({ mode, selection, metaKeySelection, candidateRows, rows, rowSelectable, key: (row) => row.id });
  });

  describe("isSelected()", () => {
    it("single mode with a row: matches by key, so a copy counts as selected", () => {
      mode.set("single");
      selection.set({ id: 2 });

      expect(state.isSelected(b)).toBe(true);
      expect(state.isSelected(a)).toBe(false);
    });
  });

  describe("asArray()", () => {
    it("null selection: returns an empty array", () => {
      selection.set(null);

      expect(state.asArray()).toEqual([]);
    });

    it("single row: wraps it", () => {
      selection.set(a);

      expect(state.asArray()).toEqual([a]);
    });

    it("list: returns a copy", () => {
      selection.set([a, b]);

      expect(state.asArray()).toEqual([a, b]);
      expect(state.asArray()).not.toBe(selection());
    });
  });

  describe("candidates()", () => {
    it("rowSelectable set: leaves out the rows that fail it", () => {
      rowSelectable.set((row) => !row.locked);

      expect(state.candidates()).toEqual([a, b, d]);
      expect(state.isSelectable(c)).toBe(false);
    });
  });

  describe("allSelected()", () => {
    it("no candidates: is false", () => {
      candidateRows.set([]);
      selection.set([a]);

      expect(state.allSelected()).toBe(false);
    });

    it("every candidate selected: is true, and someSelected as well", () => {
      candidateRows.set([a, b]);
      selection.set([a, b, d]);

      expect(state.allSelected()).toBe(true);
      expect(state.someSelected()).toBe(true);
    });

    it("part of the candidates selected: allSelected false, someSelected true", () => {
      selection.set([a]);

      expect(state.allSelected()).toBe(false);
      expect(state.someSelected()).toBe(true);
    });
  });

  describe("fromRow()", () => {
    it("mode null: changes nothing", () => {
      mode.set(null);

      expect(state.fromRow(a, 0, false, false)).toBeNull();
      expect(selection()).toEqual([]);
    });

    it("unselectable row: changes nothing", () => {
      rowSelectable.set((row) => !row.locked);

      expect(state.fromRow(c, 2, false, false)).toBeNull();
    });

    it("single mode: selects the row, a second click unselects it", () => {
      mode.set("single");
      selection.set(null);

      expect(state.fromRow(b, 1, false, false)).toEqual({ kind: "select", row: b, index: 1, type: "row" });
      expect(selection()).toBe(b);

      expect(state.fromRow(b, 1, false, false)).toEqual({ kind: "unselect", row: b, index: 1, type: "row" });
      expect(selection()).toBeNull();
    });

    it("single mode with another row selected: replaces it", () => {
      mode.set("single");
      selection.set(a);

      state.fromRow(b, 1, false, false);

      expect(selection()).toBe(b);
    });

    it("multiple mode, plain clicks: toggle each row", () => {
      state.fromRow(a, 0, false, false);
      state.fromRow(b, 1, false, false);
      expect(ids()).toEqual([1, 2]);

      expect(state.fromRow(a, 0, false, false)).toEqual({ kind: "unselect", row: a, index: 0, type: "row" });
      expect(ids()).toEqual([2]);
    });

    it("Shift+click after a click: adds the range, skipping unselectable rows, and reports the clicked row", () => {
      rowSelectable.set((row) => !row.locked);
      state.fromRow(a, 0, false, false);

      expect(state.fromRow(d, 3, false, true)).toEqual({ kind: "select", row: d, index: 3, type: "row" });
      expect(ids()).toEqual([1, 2, 4]);
    });

    it("Shift+click above the anchor: selects upwards without duplicating the anchor", () => {
      state.fromRow(d, 3, false, false);

      state.fromRow(b, 1, false, true);

      expect(ids()).toEqual([2, 3, 4]);
    });

    it("Shift+click with the anchor gone from the rows: toggles only the clicked row", () => {
      state.fromRow(a, 0, false, false);
      rows.set([b, c, d]);

      state.fromRow(d, 2, false, true);

      expect(ids()).toEqual([1, 4]);
    });

    it("Shift+click without a prior click: toggles only the clicked row", () => {
      state.fromRow(c, 2, false, true);

      expect(ids()).toEqual([3]);
    });

    it("metaKeySelection, plain click: the row becomes the whole selection", () => {
      metaKeySelection.set(true);
      selection.set([a, b]);

      expect(state.fromRow(d, 3, false, false)).toEqual({ kind: "select", row: d, index: 3, type: "row" });
      expect(ids()).toEqual([4]);
    });

    it("metaKeySelection, plain click on the only selected row: clears the selection", () => {
      metaKeySelection.set(true);
      selection.set([d]);

      expect(state.fromRow(d, 3, false, false)).toEqual({ kind: "unselect", row: d, index: 3, type: "row" });
      expect(ids()).toEqual([]);
    });

    it("metaKeySelection, Ctrl+click: adds the row", () => {
      metaKeySelection.set(true);
      selection.set([a]);

      state.fromRow(d, 3, true, false);

      expect(ids()).toEqual([1, 4]);
    });

    it("metaKeySelection, Shift+click: replaces the selection with the range", () => {
      metaKeySelection.set(true);
      state.fromRow(b, 1, false, false);
      selection.set([b, a]);

      state.fromRow(c, 2, false, true);

      expect(ids()).toEqual([2, 3]);
    });

    it("metaKeySelection, Ctrl+Shift+click: adds the range to the selection", () => {
      metaKeySelection.set(true);
      selection.set([d]);
      state.fromRow(a, 0, true, false);

      state.fromRow(b, 1, true, true);

      expect(ids()).toEqual([4, 1, 2]);
    });
  });

  describe("fromCheckbox()", () => {
    it("unchecked row checked: selects it as a checkbox selection", () => {
      expect(state.fromCheckbox(b, 1, true)).toEqual({ kind: "select", row: b, index: 1, type: "checkbox" });
      expect(ids()).toEqual([2]);
    });

    it("selected row checked again: changes nothing", () => {
      selection.set([b]);

      expect(state.fromCheckbox(b, 1, true)).toBeNull();
    });

    it("unselectable row: changes nothing", () => {
      rowSelectable.set((row) => !row.locked);

      expect(state.fromCheckbox(c, 2, true)).toBeNull();
      expect(ids()).toEqual([]);
    });
  });

  describe("toggleAll()", () => {
    it("checked with some rows selected: adds the missing candidates and keeps rows from elsewhere", () => {
      const elsewhere: Row = { id: 9 };

      candidateRows.set([a, b]);
      selection.set([b, elsewhere]);

      state.toggleAll(true);

      expect(ids()).toEqual([2, 9, 1]);
    });

    it("unchecked: removes the candidates and keeps rows from elsewhere", () => {
      const elsewhere: Row = { id: 9 };

      candidateRows.set([a, b]);
      selection.set([a, b, elsewhere]);

      state.toggleAll(false);

      expect(ids()).toEqual([9]);
    });
  });

  describe("reset()", () => {
    it("multiple mode: empties the list and forgets the Shift anchor", () => {
      state.fromRow(a, 0, false, false);

      state.reset();
      state.fromRow(d, 3, false, true);

      expect(ids()).toEqual([4]);
    });

    it("single mode: sets null", () => {
      mode.set("single");
      selection.set(a);

      state.reset();

      expect(selection()).toBeNull();
    });
  });
});
