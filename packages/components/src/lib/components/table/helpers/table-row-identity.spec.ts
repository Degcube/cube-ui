import { signal } from "@angular/core";
import { TableRowIdentity } from "./table-row-identity";
import { TableDataKey } from "../table.types";

interface Row {
  id: number;
  code: string;
}

const rows: Row[] = [
  { id: 1, code: "a/b" },
  { id: 2, code: "c" },
];

describe("TableRowIdentity", () => {
  const dataKey = signal<TableDataKey<Row> | null>(null);
  let identity: TableRowIdentity<Row>;

  beforeEach(() => {
    dataKey.set(null);
    identity = new TableRowIdentity<Row>({ id: "cube-table-0", dataKey });
  });

  describe("key()", () => {
    it("without a dataKey: returns the row itself", () => {
      expect(identity.key(rows[0])).toBe(rows[0]);
    });

    it("property dataKey: returns the property value", () => {
      dataKey.set("id");

      expect(identity.key(rows[1])).toBe(2);
    });

    it("function dataKey: returns what the function returns", () => {
      dataKey.set((row) => row.code);

      expect(identity.key(rows[0])).toBe("a/b");
    });
  });

  describe("stringKey()", () => {
    it("without a dataKey: numbers the rows in the order they are first seen and keeps the number per object", () => {
      const first = identity.stringKey(rows[1]);
      const second = identity.stringKey(rows[0]);

      expect(first).toBe("0");
      expect(second).toBe("1");
      expect(identity.stringKey(rows[1])).toBe("0");
    });

    it("without a dataKey: a copy of a row gets a new key", () => {
      identity.stringKey(rows[0]);

      expect(identity.stringKey({ ...rows[0] })).toBe("1");
    });

    it("dataKey: returns the key as a string", () => {
      dataKey.set("id");

      expect(identity.stringKey(rows[0])).toBe("1");
    });

    it("dataKey field without a value: returns an internal key per object that no key value can take", () => {
      const sparse = new TableRowIdentity<{ id?: number }>({ id: "cube-table-0", dataKey: signal<TableDataKey<{ id?: number }> | null>("id") });

      expect(sparse.stringKey({})).toBe("#0");
      expect(sparse.stringKey({})).toBe("#1");
    });
  });

  describe("elementId()", () => {
    it("key with unsafe characters: prefixes the part and escapes the key", () => {
      dataKey.set("code");

      expect(identity.elementId(rows[0], "expansion")).toBe("cube-table-0-expansion-a_2f_b");
    });
  });
});
