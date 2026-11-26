// Petits outils géométriques (en mètres), partagés par le tracé et les marqueurs.
import type { Point } from '../domain/types';

export const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

export function pathLength(points: Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += dist(points[i - 1]!, points[i]!);
  return total;
}

/** Point situé à la distance d le long de la polyligne (borné aux extrémités). */
export function pointAtDistance(points: Point[], d: number): Point {
  if (points.length === 0) return { x: 0, y: 0 };
  let remaining = Math.max(0, d);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const seg = dist(a, b);
    if (remaining <= seg && seg > 0) {
      const u = remaining / seg;
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
    }
    remaining -= seg;
  }
  return points[points.length - 1]!;
}

/** Vecteur unitaire de a vers b (0, 0 si confondus). */
export function unit(a: Point, b: Point): Point {
  const d = dist(a, b);
  return d === 0 ? { x: 0, y: 0 } : { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
}
