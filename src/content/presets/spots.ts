// Emplacements de référence du demi-terrain FIBA (en mètres) et placement de la défense.
// Repère : x de 0 à 15, y de 0 (ligne de fond) à 14 (ligne médiane), panier en (7,5 ; 1,575).
import type { Position } from '../../domain/types';
import type { Pt } from './builder';

export const BASKET: Pt = [7.5, 1.575];

export const TOP: Pt = [7.5, 9.4];
export const SLOT_R: Pt = [10.4, 8.6];
export const SLOT_L: Pt = [4.6, 8.6];
export const WING_R: Pt = [12.4, 6.9];
export const WING_L: Pt = [2.6, 6.9];
export const CORNER_R: Pt = [14.1, 1.7];
export const CORNER_L: Pt = [0.9, 1.7];
export const ELBOW_R: Pt = [9.9, 5.8];
export const ELBOW_L: Pt = [5.1, 5.8];
export const HIGH_POST: Pt = [7.5, 5.8];
export const BLOCK_R: Pt = [9.4, 2.9];
export const BLOCK_L: Pt = [5.6, 2.9];

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Point situé à `gap` mètres de `from`, en direction de `to`. */
export function toward(from: Pt, to: Pt, gap: number): Pt {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const d = Math.hypot(dx, dy) || 1;
  return [round1(from[0] + (dx / d) * gap), round1(from[1] + (dy / d) * gap)];
}

/**
 * Défense « côté panier » : chaque défenseur se tient à `gap` mètres de son attaquant, entre lui et
 * le panier. `overrides` remplace la place d'un défenseur quand son attitude fait partie du sujet
 * (déni, aide, poursuite) ou quand il gênerait une ligne de passe ou une course.
 */
export function guarded(
  offense: Record<Position, Pt>,
  overrides: Partial<Record<Position, Pt>> = {},
  gap = 1.2,
): Record<Position, Pt> {
  const out = {} as Record<Position, Pt>;
  for (const position of ['G', 'SG', 'F', 'PF', 'C'] as const) {
    out[position] = overrides[position] ?? toward(offense[position], BASKET, gap);
  }
  return out;
}
