import { arcPath, point, radians } from "./knob.helpers";

describe("radians()", () => {
  it("half a turn in degrees: is pi", () => {
    expect(radians(180)).toBe(Math.PI);
  });
});

describe("point()", () => {
  it("0 radians: lies right of the centre", () => {
    expect(point(0)).toEqual([90, 50]);
  });

  it("quarter turn: lies above the centre", () => {
    expect(point(Math.PI / 2)).toEqual([50, 10]);
  });

  it("irrational position: rounds to three digits", () => {
    expect(point((4 * Math.PI) / 3)).toEqual([30, 84.641]);
  });
});

describe("arcPath()", () => {
  it("quarter turn towards a smaller angle: draws the short arc clockwise", () => {
    expect(arcPath(Math.PI, Math.PI / 2)).toBe("M 10 50 A 40 40 0 0 1 50 10");
  });

  it("quarter turn towards a larger angle: draws the short arc counter-clockwise", () => {
    expect(arcPath(Math.PI / 2, Math.PI)).toBe("M 50 10 A 40 40 0 0 0 10 50");
  });

  it("more than half a turn: takes the long way round", () => {
    expect(arcPath(radians(240), radians(-60))).toBe("M 30 84.641 A 40 40 0 1 1 70 84.641");
  });

  it("same angle twice: draws an empty arc", () => {
    expect(arcPath(Math.PI, Math.PI)).toBe("M 10 50 A 40 40 0 0 1 10 50");
  });
});
