// Conversion coordonnées normalisées <-> mètres (unités du viewBox SVG).
// Le SVG travaille en mètres : le navigateur gère la mise à l'échelle en pixels.
import { COURT_METERS } from '../domain/court';
import type { CourtType, Point } from '../domain/types';

export const COURT_SIZE = COURT_METERS;

/** Marge autour du terrain (en mètres) pour que les lignes et jetons du bord restent visibles. */
export const COURT_MARGIN = 1;

export function viewBox(type: CourtType): string {
  const { w, h } = COURT_SIZE[type];
  return `${-COURT_MARGIN} ${-COURT_MARGIN} ${w + 2 * COURT_MARGIN} ${h + 2 * COURT_MARGIN}`;
}

export function toMeters(p: Point, type: CourtType): Point {
  const { w, h } = COURT_SIZE[type];
  return { x: p.x * w, y: p.y * h };
}

export function toNormalized(m: Point, type: CourtType): Point {
  const { w, h } = COURT_SIZE[type];
  return { x: m.x / w, y: m.y / h };
}

/** Coordonnées écran (clientX/Y) -> mètres dans le repère du SVG. */
export function clientToMeters(svg: SVGSVGElement, clientX: number, clientY: number): Point | null {
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
  return { x: pt.x, y: pt.y };
}

export function isInsideCourt(p: Point): boolean {
  return p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;
}

/** Rayon visuel d'un jeton et rayon de la zone tactile (>= 44 px sur tablette). */
export const TOKEN_RADIUS = 0.55;
export const TOKEN_HIT_RADIUS = 0.8;
