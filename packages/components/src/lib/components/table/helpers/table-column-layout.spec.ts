import { signal } from "@angular/core";
import { TableColumnLayout } from "./table-column-layout";
import { TableColumn } from "../table.types";

interface Row {
  id: number;
  name: string;
  score: number;
  note: string;
}

const idColumn: TableColumn<Row> = { field: "id", header: "Id", frozen: "left", width: "60px" };
const nameColumn: TableColumn<Row> = { field: "name", header: "Name", minWidth: "80px", align: "right" };
const scoreColumn: TableColumn<Row> = { field: "score", header: "Score", frozen: "right" };
const noteColumn: TableColumn<Row> = { field: "note", header: "Note", hidden: true };
const all = [idColumn, nameColumn, scoreColumn, noteColumn];

const cell = (offsetWidth: number): HTMLElement => {
  const element = document.createElement("th");

  Object.defineProperty(element, "offsetWidth", { value: offsetWidth });

  return element;
};

describe("TableColumnLayout", () => {
  const columns = signal<TableColumn<Row>[]>(all);
  const reorderable = signal(true);
  let layout: TableColumnLayout<Row>;

  const fields = (list: readonly TableColumn<Row>[]): string[] => list.map((column) => column.field);

  beforeEach(() => {
    columns.set(all);
    reorderable.set(true);
    layout = new TableColumnLayout<Row>({ columns, reorderable });
  });

  describe("visible()", () => {
    it("by default: keeps the definition order without the hidden columns", () => {
      expect(fields(layout.visible())).toEqual(["id", "name", "score"]);
      expect(fields(layout.ordered())).toEqual(["id", "name", "score", "note"]);
    });

    it("frozen column present: hasFrozen is true", () => {
      expect(layout.hasFrozen()).toBe(true);

      columns.set([nameColumn]);

      expect(layout.hasFrozen()).toBe(false);
    });
  });

  describe("styles()", () => {
    it("definition widths, alignment and a frozen offset: builds the style per column", () => {
      layout.frozenOffsets.set({ id: 32 });

      expect(layout.styles().get(idColumn)).toEqual({ width: "60px", left: "32px" });
      expect(layout.styles().get(nameColumn)).toEqual({ "min-width": "80px", "text-align": "right" });
      expect(layout.styles().get(scoreColumn)).toEqual({});
    });

    it("resized column: pins width, min and max to the resized width", () => {
      layout.widths.set({ name: 120 });

      expect(layout.styles().get(nameColumn)).toEqual({ width: "120px", "min-width": "120px", "max-width": "120px", "text-align": "right" });
    });

    it("nothing changed: returns the same map", () => {
      expect(layout.styles()).toBe(layout.styles());
    });
  });

  describe("pointer resize", () => {
    it("drag to the right: widens the column while it runs and reports the change at the end", () => {
      expect(layout.startResize(nameColumn, cell(100), 10)).toBeNull();
      expect(layout.resizing()?.currentWidth).toBe(100);

      layout.moveResize(40);

      expect(layout.widths()).toEqual({ name: 130 });
      expect(layout.currentWidth(nameColumn)).toBe(130);
      expect(layout.endResize()).toEqual({ column: nameColumn, width: 130, delta: 30 });
      expect(layout.resizing()).toBeNull();
    });

    it("drag below the minimum width: stops at the minimum", () => {
      layout.startResize(nameColumn, cell(100), 10);

      layout.moveResize(-100);

      expect(layout.widths()).toEqual({ name: 80 });
    });

    it("column without a minimum: stops at 40px", () => {
      layout.startResize(scoreColumn, cell(100), 0);

      layout.moveResize(-500);

      expect(layout.widths()).toEqual({ score: 40 });
    });

    it("drag back to the start width: reports nothing", () => {
      layout.startResize(nameColumn, cell(100), 10);
      layout.moveResize(40);
      layout.moveResize(10);

      expect(layout.endResize()).toBeNull();
    });

    it("move without a resize: changes nothing", () => {
      layout.moveResize(40);

      expect(layout.widths()).toEqual({});
      expect(layout.endResize()).toBeNull();
    });

    it("second start during a resize: ends the first one and hands back its result", () => {
      layout.startResize(nameColumn, cell(100), 10);
      layout.moveResize(30);

      expect(layout.startResize(scoreColumn, cell(50), 0)).toEqual({ column: nameColumn, width: 120, delta: 20 });
      expect(layout.resizing()?.column).toBe(scoreColumn);
    });
  });

  describe("resizeByKey()", () => {
    it("arrow keys: 10px per press, 50px with Shift, counted from the rendered width", () => {
      expect(layout.resizeByKey(nameColumn, cell(100), "ArrowRight", false)).toEqual({ column: nameColumn, width: 110, delta: 10 });
      expect(layout.resizeByKey(nameColumn, cell(100), "ArrowLeft", true)).toEqual({ column: nameColumn, width: 80, delta: -30 });
      expect(layout.widths()).toEqual({ name: 80 });
    });

    it("at the minimum width: reports nothing", () => {
      layout.widths.set({ name: 80 });

      expect(layout.resizeByKey(nameColumn, cell(80), "ArrowLeft", false)).toBeNull();
    });
  });

  describe("column drag", () => {
    it("not reorderable: refuses the drag", () => {
      reorderable.set(false);

      expect(layout.dragStart(0)).toBe(false);
      expect(layout.dragOver(1)).toBe(false);
      expect(layout.dragIndex()).toBeNull();
    });

    it("drop on another column: moves it there, keeps hidden columns last and reports the new order", () => {
      expect(layout.dragStart(0)).toBe(true);
      expect(layout.dragOver(2)).toBe(true);
      expect(layout.dropIndex()).toBe(2);

      const event = layout.drop(2);

      expect(event?.dragIndex).toBe(0);
      expect(event?.dropIndex).toBe(2);
      expect(fields(event?.columns ?? [])).toEqual(["name", "score", "id", "note"]);
      expect(fields(layout.visible())).toEqual(["name", "score", "id"]);
      expect(layout.dragIndex()).toBeNull();
      expect(layout.dropIndex()).toBeNull();
    });

    it("drop on itself: changes nothing", () => {
      layout.dragStart(1);

      expect(layout.drop(1)).toBeNull();
      expect(fields(layout.visible())).toEqual(["id", "name", "score"]);
    });

    it("drop without a drag: changes nothing", () => {
      expect(layout.drop(1)).toBeNull();
    });

    it("dragEnd during a drag: clears both indices", () => {
      layout.dragStart(0);
      layout.dragOver(1);

      layout.dragEnd();

      expect(layout.dragIndex()).toBeNull();
      expect(layout.dropIndex()).toBeNull();
    });

    it("columns replaced after a reorder: unknown fields go after the ordered ones", () => {
      const extra: TableColumn<Row> = { field: "note", header: "Visible note" };

      layout.dragStart(2);
      layout.drop(0);
      columns.set([idColumn, extra, scoreColumn]);

      expect(fields(layout.visible())).toEqual(["score", "id", "note"]);
    });
  });

  describe("currentWidth()", () => {
    it("measured but not resized: returns the measured width", () => {
      layout.measure([cell(60), cell(100), cell(50)], [idColumn, nameColumn, scoreColumn], true);

      expect(layout.currentWidth(nameColumn)).toBe(100);
    });

    it("never measured: returns null", () => {
      expect(layout.currentWidth(nameColumn)).toBeNull();
    });
  });

  describe("measure()", () => {
    it("resizable: measures header widths, minimum widths and the table width", () => {
      layout.measure([cell(30), cell(60), cell(100), cell(0)], [idColumn, nameColumn, scoreColumn], true);

      expect(layout.headerWidths()).toEqual({ id: 60, name: 100 });
      expect(layout.minWidths()).toEqual({ id: 40, name: 80, score: 40 });
      expect(layout.tableWidth()).toBe(190);
    });

    it("not resizable: leaves the handle values alone", () => {
      layout.measure([cell(60), cell(100), cell(50)], [idColumn, nameColumn, scoreColumn], false);

      expect(layout.headerWidths()).toEqual({});
      expect(layout.tableWidth()).toBe(0);
    });

    it("leading cells and frozen columns on both sides: sums the widths towards each edge", () => {
      const cells = [cell(30), cell(60), cell(100), cell(50)];

      layout.measure(cells, [idColumn, nameColumn, scoreColumn], false);

      expect(layout.frozenOffsets()).toEqual({ id: 30, score: 0 });
    });

    it("checkbox and toggler cells: offsets the toggler by the checkbox", () => {
      layout.measure([cell(30), cell(40), cell(100)], [nameColumn], false);

      expect(layout.togglerOffset()).toBe(30);
    });

    it("only one leading cell: leaves the toggler at the edge", () => {
      layout.togglerOffset.set(30);

      layout.measure([cell(40), cell(100)], [nameColumn], false);

      expect(layout.togglerOffset()).toBe(0);
    });

    it("two frozen columns on the left: offsets the second by the first", () => {
      const second: TableColumn<Row> = { ...nameColumn, frozen: "left" };

      layout.measure([cell(60), cell(100), cell(50)], [idColumn, second, scoreColumn], false);

      expect(layout.frozenOffsets()).toEqual({ id: 0, name: 60, score: 0 });
    });

    it("same widths measured twice: keeps the same object", () => {
      const cells = [cell(60), cell(100), cell(50)];

      layout.measure(cells, [idColumn, nameColumn, scoreColumn], false);
      const first = layout.frozenOffsets();

      layout.measure(cells, [idColumn, nameColumn, scoreColumn], false);

      expect(layout.frozenOffsets()).toBe(first);
    });

    it("no frozen column left: empties the offsets once", () => {
      layout.frozenOffsets.set({ id: 10 });

      layout.measure([cell(100)], [nameColumn], false);
      const emptied = layout.frozenOffsets();

      layout.measure([cell(100)], [nameColumn], false);

      expect(emptied).toEqual({});
      expect(layout.frozenOffsets()).toBe(emptied);
    });
  });

  describe("restore()", () => {
    it("snapshot after a resize and a reorder: brings both back after a reset", () => {
      layout.widths.set({ name: 120 });
      layout.dragStart(2);
      layout.drop(0);
      const snapshot = layout.snapshot();

      layout.reset();
      expect(layout.widths()).toEqual({});
      expect(fields(layout.visible())).toEqual(["id", "name", "score"]);

      layout.restore(snapshot);

      expect(layout.widths()).toEqual({ name: 120 });
      expect(fields(layout.visible())).toEqual(["score", "id", "name"]);
    });

    it("empty state: leaves the layout alone", () => {
      layout.widths.set({ name: 120 });

      layout.restore({});

      expect(layout.widths()).toEqual({ name: 120 });
      expect(layout.snapshot()).toEqual({ columnWidths: { name: 120 }, columnOrder: undefined });
    });
  });
});
