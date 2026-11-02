import { rescale, snapInRange, sliderKeyTarget } from "./math";

describe("sliderKeyTarget()", () => {
  const target = (key: string, step = 2, page?: number): number | null => sliderKeyTarget(key, 50, 10, 90, step, page);

  it.each<[string, number, number | undefined, number]>([
    ["ArrowRight", 2, undefined, 52],
    ["ArrowUp", 2, undefined, 52],
    ["ArrowLeft", 2, undefined, 48],
    ["ArrowDown", 2, undefined, 48],
    ["PageUp", 2, undefined, 70],
    ["PageDown", 2, undefined, 30],
    ["PageUp", 2, 15, 65],
    ["PageDown", 2, 15, 35],
    ["ArrowUp", 2, 15, 52],
    ["PageUp", 0, 15, 65],
    ["Home", 2, undefined, 10],
    ["End", 2, undefined, 90],
  ])("%s with step %d and page %s: moves to %d", (key, step, page, expected) => {
    expect(target(key, step, page)).toBe(expected);
  });

  it("target of 0: returns 0, not null", () => {
    expect(sliderKeyTarget("Home", 50, 0, 90, 1)).toBe(0);
    expect(sliderKeyTarget("ArrowDown", 1, 0, 90, 1)).toBe(0);
  });

  it("any other key: returns null", () => {
    for (const key of ["Enter", " ", "Tab", "Escape", "a", ""]) {
      expect(target(key)).toBeNull();
    }
  });

  it("non-positive step: counts it as 1, also for the default page", () => {
    for (const step of [0, -5]) {
      expect(target("ArrowUp", step)).toBe(51);
      expect(target("ArrowDown", step)).toBe(49);
      expect(target("PageUp", step)).toBe(60);
      expect(target("PageDown", step)).toBe(40);
    }
  });

  it("target outside the range or off the step grid: neither clamps nor snaps it", () => {
    expect(sliderKeyTarget("ArrowUp", 90, 10, 90, 7)).toBe(97);
    expect(sliderKeyTarget("PageDown", 15, 10, 90, 2)).toBe(-5);
    expect(sliderKeyTarget("ArrowRight", 0.2, 0, 1, 0.1)).toBe(0.2 + 0.1);
  });
});

describe("rescale()", () => {
  it.each<[number, number]>([
    [0, 100],
    [5, 150],
    [10, 200],
    [15, 250],
  ])("value %d of 0 to 10: lies at %d of 100 to 200", (value, expected) => {
    expect(rescale(value, [0, 10], [100, 200])).toBe(expected);
  });

  it("target range that runs backwards: mirrors the value", () => {
    expect(rescale(25, [0, 100], [1, -1])).toBe(0.5);
  });

  it("source range without length: returns the start of the target range", () => {
    expect(rescale(7, [3, 3], [10, 20])).toBe(10);
  });
});

describe("snapInRange()", () => {
  it("value inside the range: snaps it to the nearest step", () => {
    expect(snapInRange(44, 30, 0, 100)).toBe(30);
    expect(snapInRange(96, 30, 0, 100)).toBe(90);
  });

  it("value at or above a max off the step grid: returns max", () => {
    expect(snapInRange(100, 30, 0, 100)).toBe(100);
    expect(snapInRange(130, 30, 0, 100)).toBe(100);
  });

  it("value below min: returns min", () => {
    expect(snapInRange(-5, 30, 0, 100)).toBe(0);
  });

  it("min other than 0: counts the steps from min", () => {
    expect(snapInRange(44, 30, 5, 100)).toBe(35);
  });
});
