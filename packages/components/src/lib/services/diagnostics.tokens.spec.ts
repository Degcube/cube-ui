import { TestBed } from "@angular/core/testing";
import { CORRELATION_ID_FACTORY } from "./diagnostics.tokens";

describe("CORRELATION_ID_FACTORY", () => {
  describe("create()", () => {
    it("by default: creates a 32 digit hex id without crypto.randomUUID, which insecure contexts lack", () => {
      const randomUUID = jest.spyOn(crypto, "randomUUID");
      const create = TestBed.inject(CORRELATION_ID_FACTORY);
      const id = create();

      expect(id).toMatch(/^[0-9a-f]{32}$/);
      expect(randomUUID).not.toHaveBeenCalled();
      randomUUID.mockRestore();
    });

    it("repeated call: creates a different id", () => {
      const create = TestBed.inject(CORRELATION_ID_FACTORY);
      const id = create();

      expect(create()).not.toBe(id);
    });
  });
});
