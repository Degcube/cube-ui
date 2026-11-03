import { signal } from "@angular/core";
import { TableStateStore } from "./table-state-store";
import { TableState, TableStateStorage } from "../table.types";

describe("TableStateStore", () => {
  const key = signal<string | null>("champions");
  const storage = signal<TableStateStorage>("session");
  let warn: jest.Mock;
  let store: TableStateStore<object>;

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    key.set("champions");
    storage.set("session");
    warn = jest.fn();
    store = new TableStateStore<object>({ key, storage, logger: { warn } });
  });

  afterEach(() => jest.restoreAllMocks());

  describe("save()", () => {
    it("session storage: writes the state as JSON under the key and returns true", () => {
      const state: TableState = { first: 2, rows: 5 };

      expect(store.save(state)).toBe(true);
      expect(JSON.parse(sessionStorage.getItem("champions") ?? "")).toEqual(state);
      expect(localStorage.getItem("champions")).toBeNull();
    });

    it("local storage: writes to localStorage", () => {
      storage.set("local");

      store.save({ first: 1 });

      expect(JSON.parse(localStorage.getItem("champions") ?? "")).toEqual({ first: 1 });
    });

    it("no key: writes nothing and returns false", () => {
      key.set(null);

      expect(store.save({ first: 1 })).toBe(false);
      expect(sessionStorage.length).toBe(0);
    });

    it("storage that refuses the write: logs it and returns false", () => {
      jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new Error("QuotaExceededError");
      });

      expect(store.save({ first: 1 })).toBe(false);
      expect(warn).toHaveBeenCalledWith("State not saved", { stateKey: "champions" });
    });
  });

  describe("load()", () => {
    it("saved state: returns it", () => {
      sessionStorage.setItem("champions", JSON.stringify({ sortField: "name", sortOrder: 1 }));

      expect(store.load()).toEqual({ sortField: "name", sortOrder: 1 });
    });

    it("nothing saved: returns null", () => {
      expect(store.load()).toBeNull();
    });

    it("no key: returns null without reading", () => {
      sessionStorage.setItem("champions", JSON.stringify({ first: 1 }));
      key.set(null);

      expect(store.load()).toBeNull();
    });

    it("entry that is not JSON: logs it and returns null", () => {
      sessionStorage.setItem("champions", "{nope");

      expect(store.load()).toBeNull();
      expect(warn).toHaveBeenCalledWith("Saved state ignored", { stateKey: "champions" });
    });

    it("entry that is no object: logs it and returns null", () => {
      sessionStorage.setItem("champions", "[1, 2]");

      expect(store.load()).toBeNull();
      expect(warn).toHaveBeenCalledWith("Saved state ignored", { stateKey: "champions" });
    });

    it("entry with parts of the wrong shape: returns only the valid parts", () => {
      sessionStorage.setItem("champions", JSON.stringify({ first: -1, rows: 5, sortOrder: 2, multiSortMeta: "name", columnOrder: ["name", 3] }));

      expect(store.load()).toEqual({ rows: 5, columnOrder: ["name"] });
      expect(warn).not.toHaveBeenCalled();
    });

    it("storage access that throws: returns null", () => {
      jest.spyOn(window, "sessionStorage", "get").mockImplementation(() => {
        throw new Error("Blocked");
      });

      expect(store.load()).toBeNull();
      expect(warn).not.toHaveBeenCalled();
    });
  });

  describe("clear()", () => {
    it("saved state: removes the entry", () => {
      sessionStorage.setItem("champions", "{}");

      store.clear();

      expect(sessionStorage.getItem("champions")).toBeNull();
    });

    it("no key: leaves the storage alone", () => {
      sessionStorage.setItem("champions", "{}");
      key.set(null);

      store.clear();

      expect(sessionStorage.getItem("champions")).toBe("{}");
    });
  });
});
