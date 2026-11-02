export const SIZE = 100;
export const MID = SIZE / 2;
export const RADIUS = 40;

export function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function point(angle: number): [number, number] {
  return [Number((MID + RADIUS * Math.cos(angle)).toFixed(3)), Number((MID - RADIUS * Math.sin(angle)).toFixed(3))];
}

/** SVG path of the arc on the dial between two angles in radians. An angle that falls towards `to` is drawn clockwise, and a half turn or more takes the long way round. */
export function arcPath(from: number, to: number): string {
  const [startX, startY] = point(from);
  const [endX, endY] = point(to);
  const longWay = Math.abs(to - from) >= Math.PI ? 1 : 0;
  const clockwise = to > from ? 0 : 1;

  return `M ${startX} ${startY} A ${RADIUS} ${RADIUS} 0 ${longWay} ${clockwise} ${endX} ${endY}`;
}
