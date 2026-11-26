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
