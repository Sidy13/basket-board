// Traitement d'un tracé à main levée : simplification (Ramer-Douglas-Peucker) puis lissage
// (Catmull-Rom). Tout est en mètres, la conversion en coordonnées normalisées vient après.
import type { Point } from '../domain/types';
import { dist, pathLength } from './geometry';

/** Tolérance de simplification et longueur minimale d'un tracé, en mètres. */
export const SIMPLIFY_TOLERANCE = 0.12;
export const MIN_STROKE_LENGTH = 0.8;
const SAMPLES_PER_SEGMENT = 6;

function perpendicularDistance(p: Point, a: Point, b: Point): number {
  const len = dist(a, b);
  if (len === 0) return dist(p, a);
  return Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / len;
}

export function simplify(points: Point[], tolerance = SIMPLIFY_TOLERANCE): Point[] {
  if (points.length < 3) return points.slice();
  const first = points[0]!;
  const last = points[points.length - 1]!;
  let index = -1;
  let maxDist = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = perpendicularDistance(points[i]!, first, last);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist <= tolerance) return [first, last];
  const left = simplify(points.slice(0, index + 1), tolerance);
  const right = simplify(points.slice(index), tolerance);
  return [...left.slice(0, -1), ...right];
}

/** Catmull-Rom uniforme : la courbe passe par chaque point de contrôle. */
export function smooth(points: Point[], samples = SAMPLES_PER_SEGMENT): Point[] {
  if (points.length < 3) return points.slice();
  const out: Point[] = [points[0]!];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;
    for (let s = 1; s <= samples; s++) {
      const t = s / samples;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  return out;
}

/** Tracé brut -> courbe propre, ou null si le geste est trop court pour être un tracé. */
export function processStroke(raw: Point[]): Point[] | null {
  const deduped = raw.filter((p, i) => i === 0 || dist(p, raw[i - 1]!) > 1e-6);
  if (deduped.length < 2 || pathLength(deduped) < MIN_STROKE_LENGTH) return null;
  return smooth(simplify(deduped));
}
