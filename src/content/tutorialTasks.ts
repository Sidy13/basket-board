// Tâches du tutoriel (étapes interactives) : on ne passe à la suite qu'une fois le geste fait.
// Les critères sont **tolérants** : le coach n'a pas à viser parfaitement, seulement dans la zone.
// Purs : une ardoise en entrée, un état en sortie.
import { normalizedToMeters } from '../domain/court';
import { isPathAction, type Play, type Point } from '../domain/types';

/** waiting : rien de fait ; off : fait, mais pas encore assez près ; done : réussi. */
export type TaskStatus = 'waiting' | 'off' | 'done';

export type TourTaskId = 'place' | 'draw' | 'see-step' | 'play';

/** Où poser le G, en mètres sur le demi-terrain (haut de la raquette, comme dans « Exemple Tuto »). */
export const PLACE_TARGET_M: Point = { x: 7.5, y: 9.4 };
/** Où le tracé doit arriver : vers l'aile droite. */
export const DRAW_TARGET_M: Point = { x: 11, y: 7 };
/** Rayon de la zone acceptée autour de chaque cible, en mètres. */
export const PLACE_TOLERANCE_M = 3;
export const DRAW_TOLERANCE_M = 3.5;
/** Longueur minimale du tracé, en mètres : un simple toucher n'est pas un déplacement. */
export const DRAW_MIN_LENGTH_M = 1.5;

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

const attackG = (play: Play) =>
  play.players.find((p) => p.teamId === 'offense' && p.position === 'G') ?? null;

/** Étape « Placez vos joueurs » : le G de l'attaque est posé dans la zone autour de la cible. */
export function placeStatus(play: Play): TaskStatus {
  const g = attackG(play);
  if (!g) return 'waiting';
  const at = normalizedToMeters(g.start, play.court.type);
  return distance(at, PLACE_TARGET_M) <= PLACE_TOLERANCE_M ? 'done' : 'off';
}

/** Étape « Dessinez » : un déplacement du G qui arrive dans la zone de la cible. */
export function drawStatus(play: Play): TaskStatus {
  const g = attackG(play);
  if (!g) return 'waiting';
  const drawn = play.actions.filter((a) => a.playerId === g.id && isPathAction(a));
  if (drawn.length === 0) return 'waiting';
  const ok = drawn.some((a) => {
    if (!isPathAction(a)) return false;
    const m = a.path.map((p) => normalizedToMeters(p, play.court.type));
    const end = m[m.length - 1];
    const length = m.reduce((sum, p, i) => (i === 0 ? 0 : sum + distance(m[i - 1]!, p)), 0);
    return !!end && length >= DRAW_MIN_LENGTH_M && distance(end, DRAW_TARGET_M) <= DRAW_TOLERANCE_M;
  });
  return ok ? 'done' : 'off';
}
