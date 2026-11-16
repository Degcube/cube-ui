import { formatColor, hexToRgb, hslToRgb, hsvToRgb, parseColor, rgbToHex, rgbToHsl, rgbToHsv } from "./color";

describe("hexToRgb()", () => {
  it("six digits with or without #: returns the channels", () => {
    expect(hexToRgb("#1a2b3c")).toEqual({ r: 26, g: 43, b: 60 });
    expect(hexToRgb("1A2B3C")).toEqual({ r: 26, g: 43, b: 60 });
  });

  it("three digits: doubles each digit", () => {
    expect(hexToRgb("#fff")).toEqual({ r: 255, g: 255, b: 255 });
  });

  it("alpha byte: ignores it", () => {
    expect(hexToRgb("#1a2b3c80")).toEqual({ r: 26, g: 43, b: 60 });
  });

  it("invalid text: returns null", () => {
    expect(hexToRgb("#12345")).toBeNull();
    expect(hexToRgb("blue")).toBeNull();
  });
});

describe("rgbToHex()", () => {
  it("by default: writes lower-case #rrggbb", () => {
    expect(rgbToHex({ r: 26, g: 43, b: 60 })).toBe("#1a2b3c");
  });

  it("fractional or out-of-range channels: rounds and clamps them", () => {
    expect(rgbToHex({ r: 255.4, g: 0, b: -5 })).toBe("#ff0000");
  });
});

describe("rgbToHsv()", () => {
  it("pure colour or black: returns exact values", () => {
    expect(rgbToHsv({ r: 255, g: 0, b: 0 })).toEqual({ h: 0, s: 100, v: 100 });
    expect(rgbToHsv({ r: 0, g: 255, b: 0 })).toEqual({ h: 120, s: 100, v: 100 });
    expect(rgbToHsv({ r: 0, g: 0, b: 0 })).toEqual({ h: 0, s: 0, v: 0 });
  });

  it("grey: has no saturation", () => {
    expect(rgbToHsv({ r: 128, g: 128, b: 128 }).s).toBe(0);
  });

  it("negative raw hue: wraps it into the 300-360 sector", () => {
    // Red on top with blue above green: the raw hue is negative and wraps into the 300-360 sector.
    expect(rgbToHsv({ r: 255, g: 0, b: 128 }).h).toBeCloseTo(329.88, 1);
  });

  it("mixed colour: returns hue, saturation and value", () => {
    const hsv = rgbToHsv({ r: 26, g: 43, b: 60 });

    expect(hsv.h).toBeCloseTo(210, 5);
    expect(hsv.s).toBeCloseTo(56.67, 1);
    expect(hsv.v).toBeCloseTo(23.53, 1);
  });
});

describe("hsvToRgb()", () => {
  it("mixed colour: restores the channels", () => {
    const rgb = hsvToRgb({ h: 210, s: 56.67, v: 23.53 });

    expect(Math.round(rgb.r)).toBe(26);
    expect(Math.round(rgb.g)).toBe(43);
    expect(Math.round(rgb.b)).toBe(60);
  });

  it("hue of 360 or below 0: wraps it", () => {
    expect(hsvToRgb({ h: 360, s: 100, v: 100 })).toEqual({ r: 255, g: 0, b: 0 });
    expect(hsvToRgb({ h: -120, s: 100, v: 100 })).toEqual({ r: 0, g: 0, b: 255 });
  });

  it("hue in the 300-360 sector: keeps red on top", () => {
    expect(hsvToRgb({ h: 330, s: 100, v: 100 })).toEqual({ r: 255, g: 0, b: 127.5 });
  });
});

describe("rgbToHsl()", () => {
  it("mixed colour: returns hue, saturation and lightness", () => {
    const hsl = rgbToHsl({ r: 26, g: 43, b: 60 });

    expect(hsl.h).toBeCloseTo(210, 5);
    expect(hsl.s).toBeCloseTo(39.5, 0);
    expect(hsl.l).toBeCloseTo(16.9, 0);
  });

  it("white: has no hue or saturation", () => {
    expect(rgbToHsl({ r: 255, g: 255, b: 255 })).toEqual({ h: 0, s: 0, l: 100 });
  });
});

describe("hslToRgb()", () => {
  it("mixed colour: restores the channels", () => {
    const rgb = hslToRgb({ h: 210, s: 40, l: 17 });

    expect(Math.round(rgb.r)).toBe(26);
    expect(Math.round(rgb.g)).toBe(43);
    expect(Math.round(rgb.b)).toBe(61);
  });

  it("zero lightness: returns black", () => {
    expect(hslToRgb({ h: 0, s: 0, l: 0 })).toEqual({ r: 0, g: 0, b: 0 });
  });
});

describe("parseColor()", () => {
  it("hex: returns the channels", () => {
    expect(parseColor("#1a2b3c")).toEqual({ r: 26, g: 43, b: 60 });
  });

  it("rgb() with commas or spaces: returns the channels", () => {
    expect(parseColor("rgb(26, 43, 60)")).toEqual({ r: 26, g: 43, b: 60 });
    expect(parseColor("rgb(26 43 60)")).toEqual({ r: 26, g: 43, b: 60 });
  });

  it("channel that is no number: returns null", () => {
    expect(parseColor("rgb(1.2.3, 0, 0)")).toBeNull();
    expect(parseColor("hsl(1..2, 50%, 50%)")).toBeNull();
    expect(parseColor("rgb(., 0, 0)")).toBeNull();
  });

  it("channel with a fraction or without a leading zero: returns the channels", () => {
    expect(parseColor("rgb(25.5, .5, 0)")).toEqual({ r: 25.5, g: 0.5, b: 0 });
  });

  it("rgba() with alpha and an oversized channel: returns the clamped channels only", () => {
    expect(parseColor("rgba(26, 43, 300, 0.5)")).toEqual({ r: 26, g: 43, b: 255 });
  });

  it("percent channels: scales them to 255", () => {
    expect(parseColor("rgb(100%, 0%, 50%)")).toEqual({ r: 255, g: 0, b: 127.5 });
  });

  it("hsl() or hsla(): converts to rgb", () => {
    const hsl = parseColor("hsl(210, 40%, 17%)");

    expect(hsl).not.toBeNull();
    expect(Math.round(hsl!.r)).toBe(26);
    expect(Math.round(hsl!.b)).toBe(61);
    expect(parseColor("hsla(120deg 100% 50% / 1)")).toEqual({ r: 0, g: 255, b: 0 });
  });

  it("unsupported text: returns null", () => {
    expect(parseColor("")).toBeNull();
    expect(parseColor("red")).toBeNull();
    expect(parseColor("rgb(1, 2)")).toBeNull();
  });
});

describe("formatColor()", () => {
  const rgb = { r: 26, g: 43, b: 60 };

  it("hex: writes #rrggbb", () => {
    expect(formatColor(rgb, "hex")).toBe("#1a2b3c");
  });

  it("rgb: writes rgb() with rounded channels", () => {
    expect(formatColor(rgb, "rgb")).toBe("rgb(26, 43, 60)");
    expect(formatColor({ r: 25.6, g: 42.5, b: 60.4 }, "rgb")).toBe("rgb(26, 43, 60)");
  });

  it("hsl: writes hsl() with rounded components", () => {
    expect(formatColor(rgb, "hsl")).toBe("hsl(210, 40%, 17%)");
    expect(formatColor({ r: 255, g: 0, b: 0 }, "hsl")).toBe("hsl(0, 100%, 50%)");
  });

  it("hsl with a hue rounding up to 360: writes 0", () => {
    // A hue of 359.76 rounds up to 360, which hsl() writes as 0.
    expect(formatColor({ r: 255, g: 0, b: 1 }, "hsl")).toBe("hsl(0, 100%, 50%)");
  });
});
