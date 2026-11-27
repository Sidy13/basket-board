// Affichage des joueurs (décision 2) : réglage d'interface, absent du modèle de données.
//  - labels  : initiales du poste (G, SG, F, PF, C), par défaut
//  - numbers : numéro du poste (1 à 5), même cercle que les initiales
//  - crosses : simple croix bleue (attaque) ou rouge (défense), sans texte
import { POSITIONS, type Position } from '../domain/types';

export type TokenStyle = 'labels' | 'numbers' | 'crosses';
export const TOKEN_STYLES: readonly TokenStyle[] = ['labels', 'numbers', 'crosses'];

export const isTokenStyle = (v: unknown): v is TokenStyle =>
  TOKEN_STYLES.some((style) => style === v);

/** Numéro du poste : G = 1, SG = 2, F = 3, PF = 4, C = 5 (CLAUDE.md 2). */
export const positionNumber = (position: Position): number => POSITIONS.indexOf(position) + 1;

/** Texte écrit dans le cercle du joueur (vide en mode croix). */
export function tokenText(position: Position, style: TokenStyle): string {
  if (style === 'crosses') return '';
  return style === 'numbers' ? String(positionNumber(position)) : position;
}
