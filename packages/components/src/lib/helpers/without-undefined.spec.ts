import { withoutUndefined } from "./without-undefined";

describe("withoutUndefined()", () => {
  it("undefined entries: drops them", () => {
    expect(withoutUndefined({ life: 3000, key: undefined })).toEqual({ life: 3000 });
    expect("key" in withoutUndefined({ key: undefined })).toBe(false);
  });

  it("other empty values: keeps them", () => {
    expect(withoutUndefined({ a: null, b: 0, c: "", d: false })).toEqual({ a: null, b: 0, c: "", d: false });
  });
});
