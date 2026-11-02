export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Carries `value` from its place between `from[0]` and `from[1]` over to the same place between `to[0]` and `to[1]`. A `from` without length gives `to[0]`. */
export function rescale(value: number, from: readonly [number, number], to: readonly [number, number]): number {
  const span = from[1] - from[0];

  return span === 0 ? to[0] : to[0] + ((value - from[0]) / span) * (to[1] - to[0]);
}

function decimalPlaces(value: number): number {
  const text = String(value);
  const index = text.indexOf(".");

  return index === -1 ? 0 : text.length - index - 1;
}

/** Rounds to the nearest multiple of `step` counted from `min`, without floating-point noise: `snapToStep(0.30000000000000004, 0.1, 0)` is `0.3`. */
export function snapToStep(value: number, step: number, min: number): number {
  if (step <= 0)
    return value;

  const decimals = decimalPlaces(step) + decimalPlaces(min);

  return Number((min + Math.round((value - min) / step) * step).toFixed(Math.min(decimals, 20)));
}

/** Snaps into `[min, max]`. `max` always stays reachable, also when it is no multiple of the step. */
export function snapInRange(value: number, step: number, min: number, max: number): number {
  return value >= max ? max : clamp(snapToStep(value, step, min), min, max);
}

/**
 * Target of an ARIA slider key, or null for any other key. A non-positive step (a continuous slider) counts as 1, also for
 * the default page of ten steps. The target is neither clamped nor snapped: callers snap first, because clamping first
 * would round a target past `max` back below it whenever `max` is no multiple of the step.
 */
export function sliderKeyTarget(key: string, current: number, min: number, max: number, step: number, page?: number): number | null {
  const unit = step > 0 ? step : 1;
  const pageUnit = page ?? unit * 10;

  switch (key) {
    case "ArrowRight":
    case "ArrowUp":
      return current + unit;
    case "ArrowLeft":
    case "ArrowDown":
      return current - unit;
    case "PageUp":
      return current + pageUnit;
    case "PageDown":
      return current - pageUnit;
    case "Home":
      return min;
    case "End":
      return max;
    default:
      return null;
  }
}
