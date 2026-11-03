import { TableCellEditState } from "./table-cell-edit";
import { TableColumn } from "../table.types";

interface Row {
  id: number;
  name: string;
  stats: { wins: number };
}

const nameColumn: TableColumn<Row> = { field: "name", header: "Name" };
const winsColumn: TableColumn<Row> = { field: "stats.wins", header: "Wins" };

describe("TableCellEditState", () => {
  let row: Row;
  let other: Row;
  let state: TableCellEditState<Row>;

  beforeEach(() => {
    row = { id: 1, name: "Ahri", stats: { wins: 10 } };
    other = { id: 2, name: "Zed", stats: { wins: 30 } };
    state = new TableCellEditState<Row>({ key: (candidate) => String(candidate.id) });
  });

  describe("isEditing()", () => {
    it("no editor open: is false", () => {
      expect(state.isEditing(row, nameColumn)).toBe(false);
    });

    it("editor open on a cell: is true for that row and field only", () => {
      state.begin(row, 0, nameColumn);

      expect(state.isEditing(row, nameColumn)).toBe(true);
      expect(state.isEditing(row, winsColumn)).toBe(false);
      expect(state.isEditing(other, nameColumn)).toBe(false);
    });

    it("copy of the edited row: counts as the same cell through the key", () => {
      state.begin(row, 0, nameColumn);

      expect(state.isEditing({ ...row }, nameColumn)).toBe(true);
    });
  });

  describe("begin()", () => {
    it("nested field: reports the current value and opens the editor", () => {
      expect(state.begin(row, 3, winsColumn)).toEqual({ row, rowIndex: 3, field: "stats.wins", value: 10 });
      expect(state.editing()).toEqual({ key: "1", field: "stats.wins" });
    });

    it("another editor open: moves to the new cell", () => {
      state.begin(row, 0, nameColumn);

      state.begin(other, 1, nameColumn);

      expect(state.isEditing(row, nameColumn)).toBe(false);
      expect(state.isEditing(other, nameColumn)).toBe(true);
    });
  });

  describe("complete()", () => {
    it("value changed in the row: closes the editor and reports the new value", () => {
      state.begin(row, 0, nameColumn);
      row.name = "Ahri 2";

      expect(state.complete()).toEqual({ row, rowIndex: 0, field: "name", value: "Ahri 2" });
      expect(state.editing()).toBeNull();
      expect(row.name).toBe("Ahri 2");
    });

    it("no editor open: returns null", () => {
      expect(state.complete()).toBeNull();
    });

    it("called twice: reports only once", () => {
      state.begin(row, 0, nameColumn);

      state.complete();

      expect(state.complete()).toBeNull();
    });
  });

  describe("cancel()", () => {
    it("value changed in the row: restores the old value and reports it", () => {
      state.begin(row, 0, winsColumn);
      row.stats.wins = 99;

      expect(state.cancel()).toEqual({ row, rowIndex: 0, field: "stats.wins", value: 10 });
      expect(row.stats.wins).toBe(10);
      expect(state.editing()).toBeNull();
    });

    it("no editor open: returns null and touches no row", () => {
      expect(state.cancel()).toBeNull();
      expect(row.name).toBe("Ahri");
    });
  });

  describe("editingField()", () => {
    it("editor open in the row: returns its field", () => {
      state.begin(row, 0, nameColumn);

      expect(state.editingField(row)).toBe("name");
    });

    it("editor open in another row: returns null", () => {
      state.begin(row, 0, nameColumn);

      expect(state.editingField(other)).toBeNull();
    });
  });

  describe("discard()", () => {
    it("open editor: closes it and keeps the row as it is", () => {
      state.begin(row, 0, nameColumn);
      row.name = "Ahri 2";

      state.discard();

      expect(state.editing()).toBeNull();
      expect(state.complete()).toBeNull();
      expect(row.name).toBe("Ahri 2");
    });
  });
});
