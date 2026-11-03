import { TableColumn } from "./table.types";
import {
  cellText,
  columnCells,
  columnMatchMode,
  compactFilters,
  compareValues,
  csvCell,
  filterRows,
  getFieldValue,
  getRowKey,
  matchesFilter,
  resolveColumnFilter,
  resolveCssLength,
  setFieldValue,
  sortRows,
  toCSV,
  sanitizeTableState,
  toSafeId,
} from "./table.helpers";

interface Row {
  id: number;
  name: string;
  score: number | null;
  active: boolean;
  released: Date;
  stats: { wins: number };
}

const rows: Row[] = [
  { id: 1, name: "Ahri", score: 52.1, active: true, released: new Date(2011, 11, 14), stats: { wins: 10 } },
  { id: 2, name: "Zed", score: 49.5, active: false, released: new Date(2012, 10, 13), stats: { wins: 30 } },
  { id: 3, name: "Ornn", score: null, active: true, released: new Date(2017, 7, 23), stats: { wins: 20 } },
  { id: 4, name: "akali", score: 50.2, active: false, released: new Date(2010, 4, 11), stats: { wins: 5 } },
];

describe("getFieldValue()", () => {
  it("direct field: returns the value", () => {
    expect(getFieldValue(rows[0], "name")).toBe("Ahri");
  });

  it("dotted path: returns the nested value", () => {
    expect(getFieldValue(rows[0], "stats.wins")).toBe(10);
  });

  it("dotted path that does not exist: returns undefined", () => {
    expect(getFieldValue(rows[0], "stats.missing.deep")).toBeUndefined();
  });

  it("dotted name that exists on the row: reads it as a literal key", () => {
    const row: Record<string, unknown> = { "a.b": 2 };

    expect(getFieldValue(row, "a.b")).toBe(2);
  });
});

describe("setFieldValue()", () => {
  it("direct field: writes the value in place", () => {
    const row: Row = { ...rows[0], stats: { wins: 1 } };

    setFieldValue(row, "name", "X");
    expect(row.name).toBe("X");
  });

  it("dotted path: writes the nested value in place", () => {
    const row: Row = { ...rows[0], stats: { wins: 1 } };

    setFieldValue(row, "stats.wins", 99);
    expect(row.stats.wins).toBe(99);
  });

  it("dotted name that exists on the row: writes it as a literal key", () => {
    const row: Record<string, unknown> = { "a.b": 1 };

    setFieldValue(row, "a.b", 2);

    expect(row).toEqual({ "a.b": 2 });
  });
});

describe("getRowKey()", () => {
  it("key field: returns its value", () => {
    expect(getRowKey(rows[0], "id")).toBe(1);
  });

  it("key function: returns its result", () => {
    expect(getRowKey(rows[0], (row) => `${row.name}-${row.id}`)).toBe("Ahri-1");
  });

  it("no data key: returns the row itself", () => {
    expect(getRowKey(rows[0], null)).toBe(rows[0]);
  });

  it("key field without a value: returns the row itself", () => {
    const row = { ...rows[0], id: undefined };

    expect(getRowKey(row, "id")).toBe(row);
  });
});

describe("resolveColumnFilter()", () => {
  it("no filter or true: resolves to an empty config", () => {
    expect(resolveColumnFilter<Row>({ field: "name", header: "" })).toEqual({});
    expect(resolveColumnFilter<Row>({ field: "name", header: "", filter: true })).toEqual({});
  });

  it("match mode shorthand: resolves to that match mode", () => {
    expect(resolveColumnFilter<Row>({ field: "name", header: "", filter: "startsWith" })).toEqual({ matchMode: "startsWith" });
  });

  it("config object: keeps it", () => {
    expect(resolveColumnFilter<Row>({ field: "name", header: "", filter: { type: "date" } })).toEqual({ type: "date" });
  });
});

describe("columnMatchMode()", () => {
  it("no column or no filter type: defaults to contains", () => {
    expect(columnMatchMode(undefined)).toBe("contains");
    expect(columnMatchMode<Row>({ field: "name", header: "", filter: true })).toBe("contains");
  });

  it("filter type: uses the default of the type", () => {
    expect(columnMatchMode<Row>({ field: "score", header: "", filter: { type: "numeric" } })).toBe("equals");
    expect(columnMatchMode<Row>({ field: "released", header: "", filter: { type: "date" } })).toBe("dateIs");
    expect(columnMatchMode<Row>({ field: "active", header: "", filter: { type: "boolean" } })).toBe("equals");
  });

  it("explicit match mode: overrides the default of the type", () => {
    expect(columnMatchMode<Row>({ field: "score", header: "", filter: { type: "numeric", matchMode: "gte" } })).toBe("gte");
  });
});

describe("compareValues()", () => {
  it("numbers: orders them numerically", () => {
    expect(compareValues(1, 2)).toBeLessThan(0);
  });

  it("strings: ignores the case", () => {
    expect(compareValues("b", "A")).toBeGreaterThan(0);
  });

  it("strings with digits: orders the digits numerically", () => {
    expect(compareValues("item10", "item9")).toBeGreaterThan(0);
  });

  it("strings that differ only in accent or case: treats them as equal", () => {
    expect(compareValues("Café", "cafe")).toBe(0);
  });

  it("dates: orders them by time", () => {
    expect(compareValues(new Date(2020, 0, 1), new Date(2019, 0, 1))).toBeGreaterThan(0);
  });

  it("one empty value: puts it last", () => {
    expect(compareValues(null, 1)).toBeGreaterThan(0);
    expect(compareValues(1, undefined)).toBeLessThan(0);
  });

  it("two empty values: treats them as equal", () => {
    expect(compareValues(null, undefined)).toBe(0);
  });
});

describe("sortRows()", () => {
  it("ascending order: sorts by the field", () => {
    const asc = sortRows(rows, [{ field: "name", order: 1 }]);

    expect(asc.map((row) => row.name)).toEqual(["Ahri", "akali", "Ornn", "Zed"]);
  });

  it("descending order: sorts by the field in reverse", () => {
    const desc = sortRows(rows, [{ field: "name", order: -1 }]);

    expect(desc.map((row) => row.name)).toEqual(["Zed", "Ornn", "akali", "Ahri"]);
  });

  it("active sort: leaves the input as it is", () => {
    sortRows(rows, [{ field: "name", order: 1 }]);

    expect(rows.map((row) => row.name)).toEqual(["Ahri", "Zed", "Ornn", "akali"]);
  });

  it("several fields, one of them nested: sorts by them in order", () => {
    const sorted = sortRows(rows, [
      { field: "active", order: -1 },
      { field: "stats.wins", order: 1 },
    ]);

    expect(sorted.map((row) => row.id)).toEqual([1, 3, 4, 2]);
  });

  it("null values: puts them last", () => {
    expect(sortRows(rows, [{ field: "score", order: 1 }]).map((row) => row.id)).toEqual([2, 4, 1, 3]);
  });

  it("column with a sortFn: uses it", () => {
    const columns: TableColumn<Row>[] = [{ field: "name", header: "Name", sortFn: (a, b) => a.name.length - b.name.length }];

    expect(sortRows(rows, [{ field: "name", order: 1 }], columns).map((row) => row.name)).toEqual(["Zed", "Ahri", "Ornn", "akali"]);
  });

  it("no active sort: returns a copy", () => {
    const copy = sortRows(rows, [{ field: "name", order: 0 }]);

    expect(copy).toEqual(rows);
    expect(copy).not.toBe(rows);
  });
});

describe("matchesFilter()", () => {
  it("text modes: ignore the case", () => {
    expect(matchesFilter("Ahri", "hr", "contains")).toBe(true);
    expect(matchesFilter("Ahri", "ah", "startsWith")).toBe(true);
    expect(matchesFilter("Ahri", "RI", "endsWith")).toBe(true);
  });

  it("text that is not part of the value: does not match", () => {
    expect(matchesFilter("Ahri", "x", "contains")).toBe(false);
  });

  it("empty filter value: matches everything", () => {
    expect(matchesFilter("Ahri", "", "contains")).toBe(true);
    expect(matchesFilter("Ahri", null, "equals")).toBe(true);
    expect(matchesFilter(9, [], "in")).toBe(true);
  });

  it("empty value with a text filter: does not match", () => {
    expect(matchesFilter(null, "a", "contains")).toBe(false);
  });

  it("equals: ignores the type and the case", () => {
    expect(matchesFilter(50, "50", "equals")).toBe(true);
    expect(matchesFilter("Ahri", "ahri", "equals")).toBe(true);
  });

  it("notEquals on an equal value: does not match", () => {
    expect(matchesFilter(50, 50, "notEquals")).toBe(false);
  });

  it("numeric modes: compare by number", () => {
    expect(matchesFilter(50, 60, "lt")).toBe(true);
    expect(matchesFilter(50, 50, "lte")).toBe(true);
    expect(matchesFilter(50, 40, "gt")).toBe(true);
    expect(matchesFilter(50, 51, "gte")).toBe(false);
  });

  it("numeric mode on a value that is no number: does not match", () => {
    expect(matchesFilter("abc", 5, "gt")).toBe(false);
  });

  it("in: matches the values of the list", () => {
    expect(matchesFilter(2, [1, 2, 3], "in")).toBe(true);
    expect(matchesFilter(9, [1, 2, 3], "in")).toBe(false);
  });

  it("boolean with equals: compares the text of the boolean", () => {
    expect(matchesFilter(true, true, "equals")).toBe(true);
    expect(matchesFilter(false, "true", "equals")).toBe(false);
  });

  it("dateIs: compares by day", () => {
    const day = new Date(2011, 11, 14, 15, 30);

    expect(matchesFilter(rows[0].released, day, "dateIs")).toBe(true);
  });

  it("dateIs with a yyyy-mm-dd string: reads it as a local day", () => {
    expect(matchesFilter(rows[0].released, "2011-12-14", "dateIs")).toBe(true);
    expect(matchesFilter(rows[0].released, "2011-12-13", "dateIs")).toBe(false);
  });

  it("dateBefore and dateAfter: compare by time", () => {
    expect(matchesFilter(rows[0].released, new Date(2012, 0, 1), "dateBefore")).toBe(true);
    expect(matchesFilter(rows[0].released, new Date(2012, 0, 1), "dateAfter")).toBe(false);
  });

  it("date mode on a value that is no date: does not match", () => {
    const day = new Date(2011, 11, 14, 15, 30);

    expect(matchesFilter("not a date", day, "dateIs")).toBe(false);
  });

  it("date with a text mode: compares the displayed form, not the ISO form", () => {
    const displayed = rows[0].released.toLocaleDateString();

    expect(matchesFilter(rows[0].released, displayed, "contains")).toBe(true);
    expect(matchesFilter(rows[0].released, displayed.toUpperCase(), "equals")).toBe(true);
    expect(matchesFilter(rows[0].released, "2011", "contains")).toBe(true);
    expect(matchesFilter(rows[0].released, rows[0].released.toISOString(), "contains")).toBe(false);
  });
});

describe("filterRows()", () => {
  it("column filters: keeps the rows that match all of them", () => {
    expect(filterRows(rows, { active: { value: true, matchMode: "equals" } }).map((row) => row.id)).toEqual([1, 3]);
    expect(filterRows(rows, { active: { value: true, matchMode: "equals" }, name: { value: "or", matchMode: "contains" } }).map((row) => row.id)).toEqual([3]);
  });

  it("global filter: matches the given fields", () => {
    expect(filterRows(rows, { global: { value: "ak", matchMode: "contains" } }, ["name"]).map((row) => row.id)).toEqual([4]);
    expect(filterRows(rows, { global: { value: "30", matchMode: "contains" } }, ["name", "stats.wins"]).map((row) => row.id)).toEqual([2]);
  });

  it("global filter with a match mode: applies it", () => {
    expect(filterRows(rows, { global: { value: "a", matchMode: "startsWith" } }, ["name"]).map((row) => row.id)).toEqual([1, 4]);
  });

  it("column and global filter: keeps the rows that match both", () => {
    expect(
      filterRows(rows, { active: { value: false, matchMode: "equals" }, global: { value: "z", matchMode: "contains" } }, ["name"]).map((row) => row.id),
    ).toEqual([2]);
  });

  it("global filter without fields: matches every column field", () => {
    const columns: TableColumn<Row>[] = [
      { field: "name", header: "Name" },
      { field: "stats.wins", header: "Wins" },
    ];

    expect(filterRows(rows, { global: { value: "30", matchMode: "contains" } }, [], columns).map((row) => row.id)).toEqual([2]);
  });

  it("global filter without fields or columns: keeps every row", () => {
    expect(filterRows(rows, { global: { value: "zzz", matchMode: "contains" } }, [])).toHaveLength(4);
  });

  it("text filter on a column with a format: compares the formatted text", () => {
    const columns: TableColumn<Row>[] = [{ field: "score", header: "Score", format: (value) => (typeof value === "number" ? `${value.toFixed(1)} %` : "n/a") }];

    expect(filterRows(rows, { score: { value: "%", matchMode: "contains" } }, [], columns).map((row) => row.id)).toEqual([1, 2, 4]);
    expect(filterRows(rows, { global: { value: "n/a", matchMode: "contains" } }, ["score"], columns).map((row) => row.id)).toEqual([3]);
  });

  it("equals or numeric filter on a column with a format: compares the raw value", () => {
    const columns: TableColumn<Row>[] = [{ field: "score", header: "Score", format: (value) => (typeof value === "number" ? `${value.toFixed(1)} %` : "n/a") }];

    expect(filterRows(rows, { score: { value: "n/a", matchMode: "equals" } }, [], columns)).toHaveLength(0);
    // Numeric modes keep working on the raw value.
    expect(filterRows(rows, { score: { value: 50, matchMode: "gte" } }, [], columns).map((row) => row.id)).toEqual([1, 4]);
  });

  it("empty filters: keeps every row", () => {
    expect(filterRows(rows, { global: { value: "", matchMode: "contains" }, name: { value: null, matchMode: "contains" } })).toHaveLength(4);
  });

  it("no active filter: returns a copy", () => {
    expect(filterRows(rows, {}, ["name"])).not.toBe(rows);
  });
});

describe("compactFilters()", () => {
  it("empty entries: drops them", () => {
    expect(
      compactFilters({
        a: { value: "", matchMode: "contains" },
        b: { value: null, matchMode: "equals" },
        c: { value: [], matchMode: "in" },
        d: { value: 0, matchMode: "equals" },
      }),
    ).toEqual({ d: { value: 0, matchMode: "equals" } });
  });
});

describe("cellText()", () => {
  it("date: returns the displayed form", () => {
    expect(cellText(rows[0], { field: "released", header: "" })).toBe(rows[0].released.toLocaleDateString());
  });

  it("empty value: returns an empty text", () => {
    expect(cellText(rows[2], { field: "score", header: "" })).toBe("");
  });

  it("column with a format: returns the formatted text", () => {
    expect(cellText(rows[0], { field: "score", header: "", format: (value) => `${String(value)}%` })).toBe("52.1%");
  });
});

describe("toSafeId()", () => {
  it("safe characters: keeps them", () => {
    expect(toSafeId("abc-DEF_9")).toBe("abc-DEF_9");
  });

  it("number: returns it as text", () => {
    expect(toSafeId(42)).toBe("42");
  });

  it("unsafe characters: escapes them", () => {
    expect(toSafeId("a b/c.d")).toBe("a_20_b_2f_c_2e_d");
    expect(/^[A-Za-z0-9_-]+$/.test(toSafeId("ä ö:ü"))).toBe(true);
  });

  it("keys that differ in an unsafe character: stay distinct", () => {
    expect(toSafeId("a b")).not.toBe(toSafeId("a-b"));
  });
});

describe("resolveCssLength()", () => {
  let context: HTMLElement;
  let measured: { width: string; parent: HTMLElement | null }[];
  let spy: jest.SpyInstance<DOMRect, []>;

  beforeEach(() => {
    context = document.createElement("div");
    document.body.appendChild(context);
    measured = [];
    spy = jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement): DOMRect {
      measured.push({ width: this.style.width, parent: this.parentElement });

      return { width: 160 } as DOMRect;
    });
  });

  afterEach(() => {
    spy.mockRestore();
    context.remove();
  });

  it("pixel length: parses it without measuring", () => {
    expect(resolveCssLength("120px", context)).toBe(120);
    expect(resolveCssLength(" 12.5px ", context)).toBe(12.5);
    expect(spy).not.toHaveBeenCalled();
  });

  it("other unit: measures it inside the context element", () => {
    expect(resolveCssLength("10rem", context)).toBe(160);
    expect(resolveCssLength("20%", context)).toBe(160);
    expect(measured).toEqual([
      { width: "10rem", parent: context },
      { width: "20%", parent: context },
    ]);
  });

  it("other unit: leaves no probe behind", () => {
    resolveCssLength("10rem", context);

    expect(context.childElementCount).toBe(0);
  });

  it("measured width of 0: returns null", () => {
    spy.mockReturnValue({ width: 0 } as DOMRect);
    expect(resolveCssLength("0%", context)).toBeNull();
  });

  it("no value: returns null", () => {
    expect(resolveCssLength(undefined, context)).toBeNull();
    expect(resolveCssLength("", context)).toBeNull();
  });
});

describe("csvCell()", () => {
  it("plain text: keeps it", () => {
    expect(csvCell("plain", ",")).toBe("plain");
  });

  it("delimiter, quote or newline: quotes the cell", () => {
    expect(csvCell("a,b", ",")).toBe('"a,b"');
    expect(csvCell('say "hi"', ",")).toBe('"say ""hi"""');
    expect(csvCell("line\nbreak", ",")).toBe('"line\nbreak"');
  });

  it("text starting like a formula: prefixes an apostrophe", () => {
    expect(csvCell('=HYPERLINK("x")', ",")).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell("+cmd", ",")).toBe("'+cmd");
    expect(csvCell("@SUM(A1)", ",")).toBe("'@SUM(A1)");
    expect(csvCell("\tx", ",")).toBe("'\tx");
  });

  it("signed number: keeps it", () => {
    expect(csvCell("-5", ",")).toBe("-5");
    expect(csvCell(-2.5, ",")).toBe("-2.5");
    expect(csvCell("+12%", ",")).toBe("+12%");
  });

  it("null: returns an empty cell", () => {
    expect(csvCell(null, ",")).toBe("");
  });

  it("date: writes the displayed form", () => {
    expect(csvCell(rows[0].released, ",")).toBe(csvCell(rows[0].released.toLocaleDateString(), ","));
  });
});

describe("toCSV()", () => {
  it("columns with format, exportFormatter and hidden: exports the visible ones with the displayed text", () => {
    const columns: TableColumn<Row>[] = [
      { field: "name", header: "Name" },
      { field: "score", header: "Win rate", format: (value) => (typeof value === "number" ? `${value.toFixed(1)}%` : "-") },
      { field: "released", header: "Released" },
      { field: "stats.wins", header: "Wins", format: (value) => `${String(value)} wins`, exportFormatter: (value) => String(value) },
      { field: "id", header: "Id", hidden: true },
    ];
    const csv = toCSV(rows.slice(0, 2), columns, ";");

    expect(csv.split("\r\n")).toEqual([
      "Name;Win rate;Released;Wins",
      `Ahri;52.1%;${csvCell(rows[0].released.toLocaleDateString(), ";")};10`,
      `Zed;49.5%;${csvCell(rows[1].released.toLocaleDateString(), ";")};30`,
    ]);
  });
});

describe("sanitizeTableState()", () => {
  it("valid state: keeps every part", () => {
    const state = {
      first: 10,
      rows: 5,
      sortField: "name",
      sortOrder: -1,
      multiSortMeta: [{ field: "name", order: 1 }],
      filters: { name: { value: "a", matchMode: "contains" } },
      columnWidths: { name: 120 },
      columnOrder: ["name", "score"],
      selection: [{ id: 1 }],
      expandedRowKeys: { "1": true },
    };

    expect(sanitizeTableState(state)).toEqual(state);
  });

  it("no object: returns null", () => {
    expect(sanitizeTableState(null)).toBeNull();
    expect(sanitizeTableState([1])).toBeNull();
    expect(sanitizeTableState("state")).toBeNull();
  });

  it("parts of the wrong shape: drops them", () => {
    const state = sanitizeTableState({
      first: 1.5,
      rows: 0,
      sortField: 3,
      sortOrder: 2,
      multiSortMeta: [{ field: "name", order: 1 }, { field: 1, order: 1 }, "score"],
      filters: { name: { value: "a", matchMode: "fuzzy" }, role: { value: "Mid", matchMode: "equals" }, score: 3 },
      columnWidths: { name: -4, score: 80, role: "wide" },
      columnOrder: "name",
      selection: [{ id: 1 }, 2],
      expandedRowKeys: { "1": true, "2": "yes" },
    });

    expect(state).toEqual({
      multiSortMeta: [{ field: "name", order: 1 }],
      filters: { role: { value: "Mid", matchMode: "equals" } },
      columnWidths: { score: 80 },
      expandedRowKeys: { "1": true },
    });
  });

  it("null sort field and null selection: keeps them", () => {
    expect(sanitizeTableState({ sortField: null, selection: null })).toEqual({ sortField: null, selection: null });
  });
});

describe("columnCells()", () => {
  const table = (): HTMLTableElement => {
    const element = document.createElement("table");

    element.innerHTML = `
      <thead><tr><th>Select</th><th id="name">Name</th><th>Role</th></tr></thead>
      <tbody>
        <tr><td>x</td><td id="ahri">Ahri</td><td>Mid</td></tr>
        <tr><td colspan="3">Expansion</td></tr>
        <tr><td colspan="2">Total</td><td>Sum</td></tr>
        <tr><td>x</td><td id="zed">Zed</td><td>Mid</td></tr>
      </tbody>`;

    return element;
  };

  it("header cell: returns the cells at its position in every row, skipping cells that span columns", () => {
    const element = table();

    expect(columnCells(element.querySelector<HTMLElement>("#name")!).map((cell) => cell.id || cell.textContent)).toEqual(["name", "ahri", "zed"]);
  });

  it("cell outside a table: returns the cell alone", () => {
    const cell = document.createElement("div");

    expect(columnCells(cell)).toEqual([cell]);
  });
});
