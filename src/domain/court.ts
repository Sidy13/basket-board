// Dimensions FIBA du terrain affiché, en mètres (CLAUDE.md 7.1). Le repère normalisé [0, 1]
// s'étire sur ces dimensions : demi-terrain 15 x 14, terrain complet 28 x 15.
import type { CourtType, Point } from './types';

export const COURT_METERS: Record<CourtType, { w: number; h: number }> = {
  half: { w: 15, h: 14 },
  full: { w: 28, h: 15 },
};

/** Point normalisé -> mètres. Sert aux longueurs réelles (le repère normalisé n'est pas isotrope). */
export function normalizedToMeters(p: Point, type: CourtType): Point {
  const { w, h } = COURT_METERS[type];
  return { x: p.x * w, y: p.y * h };
}

/** Centre du panier à 1,575 m de la ligne de fond (CLAUDE.md 7.1). */
export const BASKET_FROM_BASELINE = 1.575;

/**
 * Panier visé par un tir, en coordonnées normalisées : celui du demi-terrain, ou le plus
 * proche du tireur sur le terrain complet (paniers de gauche et de droite, au milieu de la largeur).
 */
export function basketPoint(type: CourtType, from: Point): Point {
  if (type === 'half') return { x: 0.5, y: BASKET_FROM_BASELINE / COURT_METERS.half.h };
  const x = BASKET_FROM_BASELINE / COURT_METERS.full.w;
  return { x: from.x <= 0.5 ? x : 1 - x, y: 0.5 };
}
