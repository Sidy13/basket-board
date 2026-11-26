// Paramétrage d'une courbe par longueur d'arc (règle 18) : vitesse constante le long de la
// courbe, quelle que soit la densité des points.
import type { Point } from './types';

/** Longueurs cumulées : cum[0] = 0, cum[i] = longueur de points[0..i]. */
export function cumulativeLengths(points: Point[]): number[] {
  const cum = [0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y));
  }
  return cum;
}

/**
 * Point de `points` situé à la distance `d` (mesurée dans `cum`), par recherche binaire puis
 * interpolation linéaire entre les deux points voisins. `cum` peut être mesuré dans un autre
 * repère que `points` (mètres vs normalisé) tant que la transformation est affine.
 */
export function pointAtLength(points: Point[], cum: number[], d: number): Point {
  const n = points.length;
  if (n === 0) return { x: 0, y: 0 };
  const total = cum[n - 1] ?? 0;
  if (n === 1 || d <= 0) return points[0]!;
  if (d >= total) return points[n - 1]!;
  let lo = 0;
  let hi = n - 1;
  // Invariant : cum[lo] <= d < cum[hi].
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid]! <= d) lo = mid;
    else hi = mid;
  }
  const a = points[lo]!;
  const b = points[hi]!;
  const seg = cum[hi]! - cum[lo]!;
  const u = seg === 0 ? 0 : (d - cum[lo]!) / seg;
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
}
