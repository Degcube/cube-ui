import { signal } from "@angular/core";
import { TableSortState } from "./table-sort";
import { TableColumn, TableSortMeta, TableSortMode, TableSortOrder } from "../table.types";

interface Row {
  name: string;
  score: number;
}

const rows: Row[] = [
  { name: "Zed", score: 2 },
  { name: "Ahri", score: 3 },
  { name: "Ornn", score: 1 },
];
const nameColumn: TableColumn<Row> = { field: "name", header: "Name", sortable: true };
const scoreColumn: TableColumn<Row> = { field: "score", header: "Score", sortable: true };
const plainColumn: TableColumn<Row> = { field: "name", header: "Plain" };

describe("TableSortState", () => {
  const mode = signal<TableSortMode>("single");
  const sortField = signal<string | null>(null);
  const sortOrder = signal<TableSortOrder>(0);
  const multiSortMeta = signal<TableSortMeta[]>([]);
  const defaultOrder = signal<1 | -1>(1);
  const removable = signal(false);
  let state: TableSortState<Row>;

  beforeEach(() => {
    mode.set("single");
    sortField.set(null);
    sortOrder.set(0);
    multiSortMeta.set([]);
    defaultOrder.set(1);
    removable.set(false);
    state = new TableSortState<Row>({ mode, sortField, sortOrder, multiSortMeta, defaultOrder, removable });
  });

  describe("meta()", () => {
    it("single mode with a field and an order: holds that one key", () => {
      sortField.set("name");
      sortOrder.set(-1);

      expect(state.meta()).toEqual([{ field: "name", order: -1 }]);
    });

    it("single mode with order 0: is empty", () => {
      sortField.set("name");

      expect(state.meta()).toEqual([]);
    });

    it("multiple mode: holds the multi sort keys and ignores the single ones", () => {
      mode.set("multiple");
      sortField.set("name");
      sortOrder.set(1);
      multiSortMeta.set([{ field: "score", order: -1 }]);

      expect(state.meta()).toEqual([{ field: "score", order: -1 }]);
    });
  });

  describe("orderOf()", () => {
    it("sorted column: returns its order, and 0 for the others", () => {
      sortField.set("score");
      sortOrder.set(-1);

      expect(state.orderOf(scoreColumn)).toBe(-1);
      expect(state.orderOf(nameColumn)).toBe(0);
      expect(state.isSorted(scoreColumn)).toBe(true);
      expect(state.isSorted(nameColumn)).toBe(false);
    });
  });

  describe("indexOf()", () => {
    it("multiple mode: numbers the columns from 1 in priority order", () => {
      mode.set("multiple");
      multiSortMeta.set([
        { field: "score", order: 1 },
        { field: "name", order: 1 },
      ]);

      expect(state.indexOf(nameColumn)).toBe(2);
      expect(state.indexOf(scoreColumn)).toBe(1);
    });

    it("single mode: returns 0 for the sorted column", () => {
      sortField.set("name");
      sortOrder.set(1);

      expect(state.indexOf(nameColumn)).toBe(0);
    });
  });

  describe("ariaSort()", () => {
    it("unsortable column: returns null", () => {
      expect(state.ariaSort(plainColumn)).toBeNull();
    });

    it("sortable column: names its order", () => {
      sortField.set("name");
      sortOrder.set(1);

      expect(state.ariaSort(nameColumn)).toBe("ascending");
      expect(state.ariaSort(scoreColumn)).toBe("none");
      sortOrder.set(-1);
      expect(state.ariaSort(nameColumn)).toBe("descending");
    });
  });

  describe("toggle()", () => {
    it("three clicks on a column: ascending, descending, ascending again", () => {
      state.toggle(nameColumn, false);
      expect(state.event()).toEqual({ sortField: "name", sortOrder: 1, multiSortMeta: [] });

      state.toggle(nameColumn, false);
      expect(state.event()).toEqual({ sortField: "name", sortOrder: -1, multiSortMeta: [] });

      state.toggle(nameColumn, false);
      expect(state.event()).toEqual({ sortField: "name", sortOrder: 1, multiSortMeta: [] });
    });

    it("descending default order: starts descending and flips to ascending", () => {
      defaultOrder.set(-1);

      state.toggle(nameColumn, false);
      expect(sortOrder()).toBe(-1);

      state.toggle(nameColumn, false);
      expect(sortOrder()).toBe(1);
    });

    it("removable sort, third click: removes the sort", () => {
      removable.set(true);

      state.toggle(nameColumn, false);
      state.toggle(nameColumn, false);
      state.toggle(nameColumn, false);

      expect(state.event()).toEqual({ sortField: null, sortOrder: 0, multiSortMeta: [] });
    });

    it("multiple mode, additive click on a second column: appends it", () => {
      mode.set("multiple");
      state.toggle(nameColumn, false);

      state.toggle(scoreColumn, true);

      expect(multiSortMeta()).toEqual([
        { field: "name", order: 1 },
        { field: "score", order: 1 },
      ]);
    });

    it("multiple mode, additive click on a sorted column: flips it in place", () => {
      mode.set("multiple");
      multiSortMeta.set([
        { field: "name", order: 1 },
        { field: "score", order: 1 },
      ]);

      state.toggle(nameColumn, true);

      expect(multiSortMeta()).toEqual([
        { field: "name", order: -1 },
        { field: "score", order: 1 },
      ]);
    });

    it("multiple mode, plain click: replaces the sort with that column", () => {
      mode.set("multiple");
      multiSortMeta.set([
        { field: "name", order: 1 },
        { field: "score", order: 1 },
      ]);

      state.toggle(scoreColumn, false);

      expect(multiSortMeta()).toEqual([{ field: "score", order: -1 }]);
    });

    it("multiple mode, removable, additive third click: drops the column and keeps the others", () => {
      mode.set("multiple");
      removable.set(true);
      multiSortMeta.set([
        { field: "name", order: -1 },
        { field: "score", order: 1 },
      ]);

      state.toggle(nameColumn, true);

      expect(multiSortMeta()).toEqual([{ field: "score", order: 1 }]);
    });
  });

  describe("set()", () => {
    it("single mode: writes the field and the order", () => {
      state.set("score", -1);

      expect(state.event()).toEqual({ sortField: "score", sortOrder: -1, multiSortMeta: [] });
    });

    it("single mode with order 0: clears the field", () => {
      sortField.set("name");
      sortOrder.set(1);

      state.set("name", 0);

      expect(state.event()).toEqual({ sortField: null, sortOrder: 0, multiSortMeta: [] });
    });

    it("multiple mode: replaces the keys with the one field", () => {
      mode.set("multiple");
      multiSortMeta.set([{ field: "name", order: 1 }]);

      state.set("score", 1);

      expect(multiSortMeta()).toEqual([{ field: "score", order: 1 }]);
    });

    it("multiple mode with a null field: empties the keys", () => {
      mode.set("multiple");
      multiSortMeta.set([{ field: "name", order: 1 }]);

      state.set(null, 1);

      expect(multiSortMeta()).toEqual([]);
    });
  });

  describe("reset()", () => {
    it("sorted in both modes: clears every key", () => {
      sortField.set("name");
      sortOrder.set(1);
      multiSortMeta.set([{ field: "score", order: 1 }]);

      state.reset();

      expect(state.event()).toEqual({ sortField: null, sortOrder: 0, multiSortMeta: [] });
    });
  });

  describe("apply()", () => {
    it("sorted by a field: returns the rows in that order and leaves the input alone", () => {
      sortField.set("name");
      sortOrder.set(1);

      expect(state.apply(rows, [nameColumn, scoreColumn]).map((row) => row.name)).toEqual(["Ahri", "Ornn", "Zed"]);
      expect(rows[0].name).toBe("Zed");
    });

    it("unsorted: returns the rows as they are", () => {
      expect(state.apply(rows, [nameColumn]).map((row) => row.name)).toEqual(["Zed", "Ahri", "Ornn"]);
    });
  });

  describe("lazyPart()", () => {
    it("single mode: reports the field and the order with empty multi keys", () => {
      sortField.set("name");
      sortOrder.set(-1);
      multiSortMeta.set([{ field: "score", order: 1 }]);

      expect(state.lazyPart()).toEqual({ sortField: "name", sortOrder: -1, multiSortMeta: [] });
    });

    it("multiple mode: reports the multi keys with an empty field", () => {
      mode.set("multiple");
      sortField.set("name");
      sortOrder.set(-1);
      multiSortMeta.set([{ field: "score", order: 1 }]);

      expect(state.lazyPart()).toEqual({ sortField: null, sortOrder: 0, multiSortMeta: [{ field: "score", order: 1 }] });
    });
  });

  describe("restore()", () => {
    it("saved state: applies the keys it holds and leaves the rest", () => {
      sortOrder.set(1);

      state.restore({ sortField: "score", multiSortMeta: [{ field: "name", order: -1 }] });

      expect(state.event()).toEqual({ sortField: "score", sortOrder: 1, multiSortMeta: [{ field: "name", order: -1 }] });
    });

    it("snapshot of a sorted state: restores to the same state", () => {
      sortField.set("name");
      sortOrder.set(-1);
      const snapshot = state.snapshot();

      state.reset();
      state.restore(snapshot);

      expect(state.event()).toEqual({ sortField: "name", sortOrder: -1, multiSortMeta: [] });
    });
  });
});
