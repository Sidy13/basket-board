// Géométrie d'affichage de chaque action (en mètres), selon les conventions des playbooks
// (CLAUDE.md 2) : trait plein + flèche, trait ondulé + flèche, pointillé + flèche, trait en T.
import { passEndpoints, positionAt } from '../domain/positions';
import type { Action, CourtType, Play, Point } from '../domain/types';
import { TOKEN_RADIUS, toMeters } from './coords';
import {
  arrow,
  badgePosition,
  SCREEN_BAR_WIDTH,
  screenBar,
  toSvgPath,
  trimSegment,
  wavy,
} from './markers';

export interface ActionShape {
  /** Trait visible (sans la pointe). */
  line: string;
  /** Pointe de flèche (attribut points d'un polygone). */
  head: string | null;
  /** Barre perpendiculaire d'un écran. */
  bar: [Point, Point] | null;
  /** Lien discret de l'écran vers sa cible. */
  link: [Point, Point] | null;
  /** Zone de sélection, plus large que le trait. */
  hit: string;
  /** Centre de la pastille d'étape. */
  badge: Point;
}

const GAP = TOKEN_RADIUS + 0.08;

/**
 * Lecture et vidéo : le jeton plein du poseur est posé sur son écran et cachait la barre, qui
 * a sa largeur. Elle est élargie pour dépasser de chaque côté.
 */
export const PLAYBACK_BAR_WIDTH = 1.7;

export function actionShape(
  play: Play,
  action: Action,
  court: CourtType,
  barWidth = SCREEN_BAR_WIDTH,
): ActionShape | null {
  const m = (p: Point) => toMeters(p, court);

  if (action.type === 'pass') {
    const ends = passEndpoints(play, action);
    if (!ends) return null;
    const seg = trimSegment(m(ends.from), m(ends.to), GAP, GAP);
    const a = arrow(seg);
    return {
      line: toSvgPath(a ? a.shaft : seg),
      head: a?.head ?? null,
      bar: null,
      link: null,
      hit: toSvgPath(seg),
      badge: badgePosition(seg, 0),
    };
  }

  const meters = action.path.map(m);
  const badge = badgePosition(meters, TOKEN_RADIUS);
  const hit = toSvgPath(meters);

  if (action.type === 'screen') {
    let link: [Point, Point] | null = null;
    const target = action.targetPlayerId
      ? positionAt(play, action.targetPlayerId, action.step - 1)
      : null;
    const tip = meters[meters.length - 1];
    if (target && tip) link = trimSegment(tip, m(target), 0.2, GAP);
    const bar = screenBar(meters, barWidth, action.barAngle);
    return { line: hit, head: null, bar, link, hit, badge };
  }

  const drawn = action.type === 'dribble' ? wavy(meters) : meters;
  const a = arrow(drawn);
  return {
    line: toSvgPath(a ? a.shaft : drawn),
    head: a?.head ?? null,
    bar: null,
    link: null,
    hit,
    badge,
  };
}
