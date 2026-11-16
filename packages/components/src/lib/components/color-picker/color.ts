import { clamp } from "../../helpers/math";

/** Red/green/blue, each 0-255. */
export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

/** Hue 0-360, saturation and value 0-100. */
export interface HsvColor {
  h: number;
  s: number;
  v: number;
}

/** Hue 0-360, saturation and lightness 0-100. */
export interface HslColor {
  h: number;
  s: number;
  l: number;
}

export type ColorFormat = "hex" | "rgb" | "hsl";

const HEX_PATTERN = /^#?([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
// One number, so that "1.2.3" or "1..2" is no channel: Number() would turn it into NaN.
const NUMBER = String.raw`(?:\d+(?:\.\d+)?|\.\d+)`;
const ALPHA = String.raw`(?:[,/]\s*${NUMBER}%?\s*)?`;
const RGB_PATTERN = new RegExp(String.raw`^rgba?\(\s*(${NUMBER}%?)\s*[,\s]\s*(${NUMBER}%?)\s*[,\s]\s*(${NUMBER}%?)\s*${ALPHA}\)$`, "i");
const HSL_PATTERN = new RegExp(String.raw`^hsla?\(\s*(${NUMBER})(?:deg)?\s*[,\s]\s*(${NUMBER})%?\s*[,\s]\s*(${NUMBER})%?\s*${ALPHA}\)$`, "i");

function channel(text: string): number {
  return text.endsWith("%") ? (Number(text.slice(0, -1)) / 100) * 255 : Number(text);
}

/** Parses "#rgb", "#rrggbb" (also with an alpha nibble/byte, which is ignored, and without the "#"). */
export function hexToRgb(hex: string): RgbColor | null {
  const match = HEX_PATTERN.exec(hex.trim());

  if (!match)
    return null;

  let digits = match[1];

  if (digits.length <= 4)
    digits = Array.from(digits, (d) => d + d).join("");

  return { r: parseInt(digits.slice(0, 2), 16), g: parseInt(digits.slice(2, 4), 16), b: parseInt(digits.slice(4, 6), 16) };
}

/** Lower-case "#rrggbb". */
export function rgbToHex({ r, g, b }: RgbColor): string {
  const pair = (value: number): string =>
    Math.round(clamp(value, 0, 255))
      .toString(16)
      .padStart(2, "0");

  return `#${pair(r)}${pair(g)}${pair(b)}`;
}

export function rgbToHsv({ r, g, b }: RgbColor): HsvColor {
  const red = clamp(r, 0, 255) / 255;
  const green = clamp(g, 0, 255) / 255;
  const blue = clamp(b, 0, 255) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let h = 0;

  if (delta > 0) {
    if (max === red)
      h = ((green - blue) / delta) % 6;
    else if (max === green)
      h = (blue - red) / delta + 2;
    else
      h = (red - green) / delta + 4;

    h *= 60;

    if (h < 0)
      h += 360;
  }

  return { h, s: max === 0 ? 0 : (delta / max) * 100, v: max * 100 };
}

export function hsvToRgb({ h, s, v }: HsvColor): RgbColor {
  const hue = (((h % 360) + 360) % 360) / 60;
  const sat = clamp(s, 0, 100) / 100;
  const val = clamp(v, 0, 100) / 100;
  const chroma = val * sat;
  const x = chroma * (1 - Math.abs((hue % 2) - 1));
  const m = val - chroma;
  let [r, g, b] = [0, 0, 0];

  if (hue < 1)
    [r, g, b] = [chroma, x, 0];
  else if (hue < 2)
    [r, g, b] = [x, chroma, 0];
  else if (hue < 3)
    [r, g, b] = [0, chroma, x];
  else if (hue < 4)
    [r, g, b] = [0, x, chroma];
  else if (hue < 5)
    [r, g, b] = [x, 0, chroma];
  else
    [r, g, b] = [chroma, 0, x];

  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

export function rgbToHsl(rgb: RgbColor): HslColor {
  const { h, s, v } = rgbToHsv(rgb);
  const sat = s / 100;
  const val = v / 100;
  const l = val * (1 - sat / 2);
  const hslSat = l === 0 || l === 1 ? 0 : (val - l) / Math.min(l, 1 - l);

  return { h, s: hslSat * 100, l: l * 100 };
}

export function hslToRgb({ h, s, l }: HslColor): RgbColor {
  const sat = clamp(s, 0, 100) / 100;
  const light = clamp(l, 0, 100) / 100;
  const v = light + sat * Math.min(light, 1 - light);
  const hsvSat = v === 0 ? 0 : 2 * (1 - light / v);

  return hsvToRgb({ h, s: hsvSat * 100, v: v * 100 });
}

/** Parses hex, `rgb()`/`rgba()` and `hsl()`/`hsla()` strings (alpha is ignored). Returns null for anything else. */
export function parseColor(text: string): RgbColor | null {
  const input = text.trim();
  const hex = hexToRgb(input);

  if (hex)
    return hex;

  const rgb = RGB_PATTERN.exec(input);

  if (rgb)
    return { r: clamp(channel(rgb[1]), 0, 255), g: clamp(channel(rgb[2]), 0, 255), b: clamp(channel(rgb[3]), 0, 255) };

  const hsl = HSL_PATTERN.exec(input);

  if (hsl)
    return hslToRgb({ h: Number(hsl[1]), s: Number(hsl[2]), l: Number(hsl[3]) });

  return null;
}

/** Formats a colour as "#1a2b3c", "rgb(26, 43, 60)" or "hsl(210, 40%, 17%)" (integer components). */
export function formatColor(rgb: RgbColor, format: ColorFormat): string {
  switch (format) {
    case "rgb":
      return `rgb(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)})`;
    case "hsl": {
      const { h, s, l } = rgbToHsl(rgb);

      return `hsl(${Math.round(h) % 360}, ${Math.round(s)}%, ${Math.round(l)}%)`;
    }
    default:
      return rgbToHex(rgb);
  }
}
