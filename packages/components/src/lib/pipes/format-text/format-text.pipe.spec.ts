import { FormatTextPipe } from "./format-text.pipe";

describe("FormatTextPipe", () => {
  describe("transform()", () => {
    it("text with tokens: fills in the values", () => {
      expect(new FormatTextPipe().transform("Character {index} of {count}", { index: 2, count: 6 })).toBe("Character 2 of 6");
    });
  });
});
