import { signal } from "@angular/core";
import { TableFilterState } from "./table-filter";
import { TableColumn, TableFilters } from "../table.types";

interface Row {
  name: string;
  score: number;
  active: boolean;
  released: Date;
}

const rows: Row[] = [
  { name: "Ahri", score: 52, active: true, released: new Date(2011, 11, 14) },
  { name: "Zed", score: 49, active: false, released: new Date(2012, 10, 13) },
  { name: "Ornn", score: 50, active: true, released: new Date(2017, 7, 23) },
];
const nameColumn: TableColumn<Row> = { field: "name", header: "Name", filter: "startsWith" };
const scoreColumn: TableColumn<Row> = { field: "score", header: "Score", filter: { type: "numeric", matchMode: "gt" } };
const activeColumn: TableColumn<Row> = { field: "active", header: "Active", filter: { type: "boolean" } };
const releasedColumn: TableColumn<Row> = { field: "released", header: "Released", filter: { type: "date" } };
const columns = [nameColumn, scoreColumn, activeColumn, releasedColumn];

const control = (value: string): HTMLInputElement => Object.assign(document.createElement("input"), { value });

describe("TableFilterState", () => {
  const filters = signal<TableFilters>({});
  const delay = signal(300);
  const globalFields = signal<string[]>([]);
  let onChange: jest.Mock;
  let state: TableFilterState<Row>;

  beforeEach(() => {
    jest.useFakeTimers();
    filters.set({});
    delay.set(300);
    globalFields.set([]);
    onChange = jest.fn();
    state = new TableFilterState<Row>({ filters, delay, columns: () => columns, globalFields, onChange });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe("appliedGlobal()", () => {
    it("global entry with a string: returns it, and the search text follows", () => {
      filters.set({ global: { value: "ah", matchMode: "contains" } });

      expect(state.appliedGlobal()).toBe("ah");
      expect(state.globalText()).toBe("ah");
    });

    it("global entry with a non-string: returns an empty string", () => {
      filters.set({ global: { value: 5, matchMode: "contains" } });

      expect(state.appliedGlobal()).toBe("");
    });
  });

  describe("isFiltered()", () => {
    it("entry with an empty value: stays false", () => {
      filters.set({ name: { value: "", matchMode: "contains" } });

      expect(state.isFiltered()).toBe(false);
    });

    it("entry with a value: is true", () => {
      filters.set({ name: { value: "a", matchMode: "contains" } });

      expect(state.isFiltered()).toBe(true);
    });
  });

  describe("set()", () => {
    it("with a delay: applies the filter after the delay with the column's match mode and reports it", () => {
      state.set("name", "a");

      expect(filters()).toEqual({});
      expect(onChange).not.toHaveBeenCalled();

      jest.advanceTimersByTime(300);

      expect(filters()).toEqual({ name: { value: "a", matchMode: "startsWith" } });
      expect(onChange).toHaveBeenCalledTimes(1);
    });

    it("typed twice within the delay: applies only the last value", () => {
      state.set("name", "a");
      jest.advanceTimersByTime(200);
      state.set("name", "ah");
      jest.advanceTimersByTime(300);

      expect(filters()).toEqual({ name: { value: "ah", matchMode: "startsWith" } });
      expect(onChange).toHaveBeenCalledTimes(1);
    });

    it("immediate: applies the filter at once", () => {
      state.set("name", "a", undefined, true);

      expect(filters()).toEqual({ name: { value: "a", matchMode: "startsWith" } });
    });

    it("delay of 0: applies the filter at once", () => {
      delay.set(0);

      state.set("name", "a");

      expect(filters()).toEqual({ name: { value: "a", matchMode: "startsWith" } });
    });

    it("explicit match mode: wins over the column's", () => {
      state.set("name", "a", "endsWith", true);

      expect(filters()["name"].matchMode).toBe("endsWith");
    });

    it("no match mode on an active filter: keeps the active one", () => {
      filters.set({ name: { value: "a", matchMode: "equals" } });

      state.set("name", "ah", undefined, true);

      expect(filters()["name"].matchMode).toBe("equals");
    });

    it("empty value: removes the entry", () => {
      filters.set({ name: { value: "a", matchMode: "contains" }, score: { value: 1, matchMode: "gt" } });

      state.set("name", "", undefined, true);

      expect(filters()).toEqual({ score: { value: 1, matchMode: "gt" } });
    });

    it("empty list: removes the entry", () => {
      filters.set({ name: { value: ["a"], matchMode: "in" } });

      state.set("name", [], undefined, true);

      expect(filters()).toEqual({});
    });

    it("unknown field: falls back to contains", () => {
      state.set("other", "x", undefined, true);

      expect(filters()["other"].matchMode).toBe("contains");
    });
  });

  describe("setGlobal()", () => {
    it("by default: shows the text at once and applies it as contains after the delay", () => {
      state.setGlobal("ze");

      expect(state.globalText()).toBe("ze");
      expect(filters()).toEqual({});

      jest.advanceTimersByTime(300);

      expect(filters()).toEqual({ global: { value: "ze", matchMode: "contains" } });
    });
  });

  describe("clear()", () => {
    it("active and pending filters: drops both, empties the search text and reports once", () => {
      filters.set({ name: { value: "a", matchMode: "contains" } });
      state.setGlobal("ze");

      state.clear();
      jest.advanceTimersByTime(300);

      expect(filters()).toEqual({});
      expect(state.globalText()).toBe("");
      expect(onChange).toHaveBeenCalledTimes(1);
    });
  });

  describe("reset()", () => {
    it("active and pending filters: drops both without reporting", () => {
      filters.set({ name: { value: "a", matchMode: "contains" } });
      state.set("score", 1);

      state.reset();
      jest.advanceTimersByTime(300);

      expect(filters()).toEqual({});
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe("apply()", () => {
    it("column and global filters: keeps the rows that match both", () => {
      globalFields.set(["name"]);
      filters.set({ score: { value: 49, matchMode: "gt" }, global: { value: "r", matchMode: "contains" } });

      expect(state.apply(rows).map((row) => row.name)).toEqual(["Ahri", "Ornn"]);
    });
  });

  describe("compact()", () => {
    it("entries with and without a value: keeps only the filled ones", () => {
      filters.set({ name: { value: "", matchMode: "contains" }, score: { value: 1, matchMode: "gt" } });

      expect(state.compact()).toEqual({ score: { value: 1, matchMode: "gt" } });
    });
  });

  describe("globalValue()", () => {
    it("blank global filter: returns null", () => {
      filters.set({ global: { value: "  ", matchMode: "contains" } });

      expect(state.globalValue()).toBeNull();
    });

    it("global filter with text: returns it as typed", () => {
      filters.set({ global: { value: " a ", matchMode: "contains" } });

      expect(state.globalValue()).toBe(" a ");
    });
  });

  describe("inputType()", () => {
    it("per column type: text for text and boolean, number for numeric, date for date", () => {
      expect(state.inputType(nameColumn)).toBe("text");
      expect(state.inputType(activeColumn)).toBe("text");
      expect(state.inputType(scoreColumn)).toBe("number");
      expect(state.inputType(releasedColumn)).toBe("date");
    });
  });

  describe("inputValue()", () => {
    it("no filter: returns an empty string", () => {
      expect(state.inputValue(nameColumn)).toBe("");
    });

    it("date filter: returns the local day as yyyy-mm-dd", () => {
      filters.set({ released: { value: new Date(2017, 7, 23), matchMode: "dateIs" } });

      expect(state.inputValue(releasedColumn)).toBe("2017-08-23");
    });

    it("number filter: returns it as text", () => {
      filters.set({ score: { value: 49, matchMode: "gt" } });

      expect(state.inputValue(scoreColumn)).toBe("49");
    });
  });

  describe("fromInput()", () => {
    it("numeric column: stores a number with the column's match mode after the delay", () => {
      state.fromInput(scoreColumn, control("49"));
      jest.advanceTimersByTime(300);

      expect(filters()).toEqual({ score: { value: 49, matchMode: "gt" } });
    });

    it("date column: stores the local day", () => {
      state.fromInput(releasedColumn, control("2017-08-23"));
      jest.advanceTimersByTime(300);

      expect(filters()["released"].value).toEqual(new Date(2017, 7, 23));
      expect(filters()["released"].matchMode).toBe("dateIs");
    });

    it("boolean column: stores the boolean at once", () => {
      state.fromInput(activeColumn, control("false"));

      expect(filters()).toEqual({ active: { value: false, matchMode: "equals" } });
    });

    it("emptied control: removes the filter", () => {
      filters.set({ score: { value: 49, matchMode: "gt" } });

      state.fromInput(scoreColumn, control(""));
      jest.advanceTimersByTime(300);

      expect(filters()).toEqual({});
    });
  });

  describe("restore()", () => {
    it("saved filters with an ISO date on a date column: revives the date and keeps the rest", () => {
      state.restore({ filters: { released: { value: "2017-08-23T00:00:00.000Z", matchMode: "dateIs" }, name: { value: "a", matchMode: "contains" } } });

      expect(filters()["released"].value).toEqual(new Date("2017-08-23T00:00:00.000Z"));
      expect(filters()["name"]).toEqual({ value: "a", matchMode: "contains" });
    });

    it("state without filters: leaves them alone", () => {
      filters.set({ name: { value: "a", matchMode: "contains" } });

      state.restore({});

      expect(filters()).toEqual({ name: { value: "a", matchMode: "contains" } });
    });
  });

  describe("dispose()", () => {
    it("pending filter: never applies it", () => {
      state.set("name", "a");

      state.dispose();
      jest.advanceTimersByTime(300);

      expect(filters()).toEqual({});
      expect(onChange).not.toHaveBeenCalled();
    });
  });
});
