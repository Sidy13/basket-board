// Géométrie des marqueurs de tracé (en mètres) : chemin SVG, flèche, position de la pastille.
import { normalizeBarAngle } from '../domain/screenAngle';
import type { Point } from '../domain/types';
import { dist, pathLength, pointAtDistance, unit } from './geometry';

export const ARROW_LENGTH = 0.5;
export const ARROW_WIDTH = 0.42;
export const BADGE_RADIUS = 0.34;

const r = (n: number) => Math.round(n * 1000) / 1000;

export function toSvgPath(points: Point[]): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${r(p.x)} ${r(p.y)}`).join(' ');
}

export interface Arrow {
  /** Polygone de la pointe (attribut points). */
  head: string;
  /** Courbe raccourcie pour que le trait s'arrête à la base de la pointe. */
  shaft: Point[];
}

/**
 * Flèche orientée selon la tangente des derniers points (et non le dernier segment brut, CLAUDE.md 9) :
 * la direction est prise entre l'extrémité et le point situé une longueur de flèche en amont.
 */
export function arrow(points: Point[]): Arrow | null {
  const tip = points[points.length - 1];
  const total = pathLength(points);
  if (!tip || total === 0) return null;
  const back = pointAtDistance(points, Math.max(0, total - ARROW_LENGTH));
  const dir = unit(back, tip);
  const base = { x: tip.x - dir.x * ARROW_LENGTH, y: tip.y - dir.y * ARROW_LENGTH };
  const n = { x: -dir.y, y: dir.x };
  const w = ARROW_WIDTH / 2;
  const head = [
    tip,
    { x: base.x + n.x * w, y: base.y + n.y * w },
    { x: base.x - n.x * w, y: base.y - n.y * w },
  ]
    .map((p) => `${r(p.x)},${r(p.y)}`)
    .join(' ');
  // On coupe la courbe à la base de la flèche.
  const shaft: Point[] = [];
  const cut = Math.max(0, total - ARROW_LENGTH * 0.8);
  let acc = 0;
  for (let i = 0; i < points.length; i++) {
    if (i > 0) acc += dist(points[i - 1]!, points[i]!);
    if (acc >= cut) break;
    shaft.push(points[i]!);
  }
  shaft.push(pointAtDistance(points, cut));
  return { head, shaft };
}

/** Pastille posée près du début de la courbe, décalée sur le côté pour ne pas masquer le trait. */
export function badgePosition(points: Point[], tokenRadius: number): Point {
  const total = pathLength(points);
  const along = Math.min(total * 0.5, tokenRadius + 0.6);
  const p = pointAtDistance(points, along);
  const ahead = pointAtDistance(points, Math.min(total, along + 0.2));
  const behind = pointAtDistance(points, Math.max(0, along - 0.2));
  const dir = unit(behind, ahead);
  const offset = BADGE_RADIUS + 0.12;
  return { x: p.x - dir.y * offset, y: p.y + dir.x * offset };
}

export const DRIBBLE_AMPLITUDE = 0.16;
export const DRIBBLE_WAVELENGTH = 0.6;
/** Longueur droite gardée au bout du dribble pour poser la flèche. */
const DRIBBLE_STRAIGHT_END = ARROW_LENGTH + 0.3;

/**
 * Trait ondulé du dribble, calculé au rendu (CLAUDE.md 9) : oscillation perpendiculaire à la
 * tangente, avec un nombre entier de demi-ondes pour retomber sur la courbe avant la flèche.
 */
export function wavy(
  points: Point[],
  amplitude = DRIBBLE_AMPLITUDE,
  wavelength = DRIBBLE_WAVELENGTH,
): Point[] {
  const total = pathLength(points);
  const waveEnd = total - Math.min(total, DRIBBLE_STRAIGHT_END);
  if (waveEnd <= 0 || points.length < 2) return points;
  const halves = Math.max(1, Math.round(waveEnd / (wavelength / 2)));
  const wl = (2 * waveEnd) / halves;
  const sample = wl / 12;
  const out: Point[] = [];
  for (let d = 0; d < waveEnd; d += sample) {
    const p = pointAtDistance(points, d);
    const dir = unit(pointAtDistance(points, d - 0.05), pointAtDistance(points, d + 0.05));
    const off = Math.sin((2 * Math.PI * d) / wl) * amplitude;
    out.push({ x: p.x - dir.y * off, y: p.y + dir.x * off });
  }
  out.push(pointAtDistance(points, waveEnd));
  // Fin droite : les sommets d'origine au-delà de waveEnd.
  let acc = 0;
  for (let i = 1; i < points.length; i++) {
    acc += dist(points[i - 1]!, points[i]!);
    if (acc > waveEnd) out.push(points[i]!);
  }
  return out;
}

export const SCREEN_BAR_WIDTH = 0.9;

/** Vecteur unitaire de la barre : perpendiculaire à la tangente finale, tourné de `angle` degrés. */
export function barDirection(points: Point[], angle = 0): Point | null {
  const tip = points[points.length - 1];
  const total = pathLength(points);
  if (!tip || total === 0) return null;
  const dir = unit(pointAtDistance(points, Math.max(0, total - 0.3)), tip);
  const a = (angle * Math.PI) / 180;
  const n = { x: -dir.y, y: dir.x };
  return {
    x: n.x * Math.cos(a) - n.y * Math.sin(a),
    y: n.x * Math.sin(a) + n.y * Math.cos(a),
  };
}

const ANGLE_STEP = 5;

/** Angle de barre qui passe par le point visé (poignée qu'on tire), par pas de 5 degrés. */
export function barAngleToward(points: Point[], target: Point): number {
  const tip = points[points.length - 1];
  const base = barDirection(points);
  if (!tip || !base || (target.x === tip.x && target.y === tip.y)) return 0;
  const aim = Math.atan2(target.y - tip.y, target.x - tip.x) - Math.atan2(base.y, base.x);
  return normalizeBarAngle(Math.round((aim * 180) / Math.PI / ANGLE_STEP) * ANGLE_STEP);
}

/** Barre d'écran centrée sur l'extrémité : perpendiculaire à la courbe, ou tournée (règle 41). */
export function screenBar(
  points: Point[],
  width = SCREEN_BAR_WIDTH,
  angle = 0,
): [Point, Point] | null {
  const tip = points[points.length - 1];
  const direction = barDirection(points, angle);
  if (!tip || !direction) return null;
  const n = { x: direction.x * (width / 2), y: direction.y * (width / 2) };
  return [
    { x: tip.x + n.x, y: tip.y + n.y },
    { x: tip.x - n.x, y: tip.y - n.y },
  ];
}

/** Segment [a, b] raccourci de `start` au départ et de `end` à l'arrivée (borné au milieu). */
export function trimSegment(a: Point, b: Point, start: number, end: number): [Point, Point] {
  const d = dist(a, b);
  const u = unit(a, b);
  const s = Math.min(start, d / 2);
  const e = Math.min(end, d / 2);
  return [
    { x: a.x + u.x * s, y: a.y + u.y * s },
    { x: b.x - u.x * e, y: b.y - u.y * e },
  ];
}

/** Demi-diagonale de la croix qui remplace un jeton en affichage "croix". */
export const CROSS_HALF = 0.4;

/** Croix centrée sur l'origine (coordonnées locales d'un jeton). */
export function crossPath(half = CROSS_HALF): string {
  return `M ${-half} ${-half} L ${half} ${half} M ${-half} ${half} L ${half} ${-half}`;
}

/** Cotes de la flèche de tir : épaisse et creuse, pour ne pas la confondre avec un déplacement. */
export interface ShotArrowSize {
  /** Demi-largeur de la tige. */
  shaft: number;
  /** Demi-largeur de la pointe. */
  head: number;
  /** Longueur de la pointe. */
  headLength: number;
}

export const SHOT_ARROW: ShotArrowSize = { shaft: 0.17, head: 0.46, headLength: 0.85 };

/**
 * Flèche de tir de `from` à `to` : contour fermé d'une flèche épaisse, à dessiner au trait et sans
 * remplissage (CLAUDE.md 2). Renvoie null si le segment est trop court pour la porter.
 */
export function shotArrow(from: Point, to: Point, size: ShotArrowSize = SHOT_ARROW): string | null {
  const len = dist(from, to);
  if (len < 0.25) return null;
  const u = unit(from, to);
  const n = { x: -u.y, y: u.x };
  const headLength = Math.min(size.headLength, len * 0.6);
  const neck = { x: to.x - u.x * headLength, y: to.y - u.y * headLength };
  const at = (p: Point, side: number): Point => ({ x: p.x + n.x * side, y: p.y + n.y * side });
  const outline = [
    at(from, size.shaft),
    at(neck, size.shaft),
    at(neck, size.head),
    to,
    at(neck, -size.head),
    at(neck, -size.shaft),
    at(from, -size.shaft),
  ];
  return `${toSvgPath(outline)} Z`;
}
