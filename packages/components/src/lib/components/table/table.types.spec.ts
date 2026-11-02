import { TableFieldValue } from "./table.types";

interface Order {
  status: "open" | "shipped";
  owner: { id: number };
  customer?: { name: string };
}

// These tests prove their point in `npm run typecheck`: Jest does not check types.
describe("TableFieldValue", () => {
  describe("type", () => {
    it("field of the row: is the type of that property", () => {
      const value: TableFieldValue<Order, "status"> = "open";
      // @ts-expect-error a status is no number
      const wrong: TableFieldValue<Order, "status"> = 1;

      expect([value, wrong]).toEqual(["open", 1]);
    });

    it("dotted path: is the type at the end of the path", () => {
      const value: TableFieldValue<Order, "owner.id"> = 1;
      // @ts-expect-error a required path is never undefined
      const wrong: TableFieldValue<Order, "owner.id"> = undefined;

      expect([value, wrong]).toEqual([1, undefined]);
    });

    it("path through an optional property: can be undefined", () => {
      const value: TableFieldValue<Order, "customer.name"> = undefined;

      expect(value).toBeUndefined();
    });

    it("field that is only a string: is unknown", () => {
      const value: TableFieldValue<Order, string> = 1;
      // @ts-expect-error unknown needs narrowing
      const wrong: number = value;

      expect(wrong).toBe(1);
    });

    it("field the row does not know: is unknown", () => {
      const value: TableFieldValue<Order, "missing"> = 1;
      // @ts-expect-error unknown needs narrowing
      const wrong: number = value;

      expect(wrong).toBe(1);
    });
  });
});
