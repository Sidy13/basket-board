// Rendu d'une frame de lecture sur un canvas 2D (export vidéo, décision 22). Mêmes formes que
// le plateau SVG (Path2D accepte les chemins SVG), mêmes couleurs (variables CSS du thème).
import { cursorAt, sample, type Timeline } from '../domain/timeline';
import type { Action, ActionType, Play, Point } from '../domain/types';
import { actionShape, type ActionShape } from './actionShapes';
import { COURT_MARGIN, COURT_SIZE, TOKEN_RADIUS, toMeters } from './coords';
import { freeThrowDashedArc, halfCourtPaths, FIBA, HALF_TRANSFORMS } from './court/fiba';
import { BADGE_RADIUS, crossPath } from './markers';
import { LEGEND_HEIGHT, legendSample, legendTypes, SAMPLE_LENGTH } from './videoLegend';
import { tokenText, type TokenStyle } from './tokenText';

export interface FrameColors {
  backdrop: string;
  floor: string;
  line: string;
  rim: string;
  offense: string;
  offenseDark: string;
  defense: string;
  defenseFill: string;
  ball: string;
  ballSeam: string;
  text: string;
}

/** Couleurs lues dans les variables CSS du document (une seule fois par export). */
export function readColors(root: Element = document.documentElement): FrameColors {
  const css = getComputedStyle(root);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    backdrop: v('--backdrop', '#e9edf1'),
    floor: v('--court-floor', '#efe0c2'),
    line: v('--court-line', '#23303f'),
    rim: v('--rim', '#e4572e'),
    offense: v('--offense', '#1d4ed8'),
    offenseDark: v('--offense-dark', '#1e3a8a'),
    defense: v('--defense', '#dc2626'),
    defenseFill: v('--defense-fill', '#ffffff'),
    ball: v('--ball', '#f97316'),
    ballSeam: v('--ball-seam', '#7c2d12'),
    text: v('--text', '#17202b'),
  };
}

export interface VideoScene {
  play: Play;
  timeline: Timeline;
  shapes: { action: Action; shape: ActionShape }[];
  tokenStyle: TokenStyle;
  /** Vidéo avec ou sans les courbes (et, avec elles, la légende en bas). */
  showCurves: boolean;
  legend: { type: ActionType; label: string }[];
  colors: FrameColors;
  /** Pixels par mètre. */
  scale: number;
  /** Texte en haut à droite, ex : "Étape {step} / {total}". */
  stepLabel: (step: number, total: number) => string;
}

export const VIDEO_PX_PER_METER = 48;

/** La légende n'a de sens qu'avec les courbes, et s'il y a au moins une action. */
export const hasLegend = (play: Play, showCurves: boolean): boolean =>
  showCurves && play.actions.length > 0;

/** Taille du canvas (paire, exigée par les encodeurs vidéo). */
export function canvasSize(
  play: Play,
  showCurves: boolean,
  scale = VIDEO_PX_PER_METER,
): { width: number; height: number } {
  const { w, h } = COURT_SIZE[play.court.type];
  const legend = hasLegend(play, showCurves) ? LEGEND_HEIGHT : 0;
  const even = (n: number) => Math.ceil(n / 2) * 2;
  return {
    width: even((w + 2 * COURT_MARGIN) * scale),
    height: even((h + 2 * COURT_MARGIN + legend) * scale),
  };
}

export function createScene(
  play: Play,
  timeline: Timeline,
  options: Pick<VideoScene, 'tokenStyle' | 'showCurves' | 'colors' | 'stepLabel'> & {
    /** Libellé d'un type d'action dans la légende. */
    legendLabel: (type: ActionType) => string;
    scale?: number;
  },
): VideoScene {
  const shapes = play.actions.flatMap((action) => {
    const shape = actionShape(play, action, play.court.type);
    return shape ? [{ action, shape }] : [];
  });
  const { legendLabel, scale = VIDEO_PX_PER_METER, ...rest } = options;
  const legend = hasLegend(play, rest.showCurves)
    ? legendTypes(play).map((type) => ({ type, label: legendLabel(type) }))
    : [];
  return { play, timeline, shapes, legend, scale, ...rest };
}

const HALF_PATHS = halfCourtPaths().map((d) => new Path2D(d));
const FT_DASHED = new Path2D(freeThrowDashedArc());

function parseMatrix(tr: string): DOMMatrix2DInit | null {
  const m = /matrix\(([^)]+)\)/.exec(tr);
  if (!m) return null;
  const [a, b, c, d, e, f] = m[1]!.split(',').map(Number);
  return { a, b, c, d, e, f };
}

function polygon(ctx: CanvasRenderingContext2D, points: string): void {
  ctx.beginPath();
  points.split(' ').forEach((pair, i) => {
    const [x, y] = pair.split(',').map(Number);
    if (i === 0) ctx.moveTo(x!, y!);
    else ctx.lineTo(x!, y!);
  });
  ctx.closePath();
  ctx.fill();
}

function drawCourt(ctx: CanvasRenderingContext2D, scene: VideoScene): void {
  const { colors } = scene;
  const type = scene.play.court.type;
  const { w, h } = COURT_SIZE[type];
  ctx.fillStyle = colors.floor;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = colors.line;
  ctx.lineJoin = 'round';
  for (const tr of HALF_TRANSFORMS[type]) {
    ctx.save();
    const m = parseMatrix(tr);
    if (m) ctx.transform(m.a!, m.b!, m.c!, m.d!, m.e!, m.f!);
    ctx.lineWidth = 0.06;
    ctx.strokeStyle = colors.line;
    for (const p of HALF_PATHS) ctx.stroke(p);
    ctx.setLineDash([0.3, 0.25]);
    ctx.stroke(FT_DASHED);
    ctx.setLineDash([]);
    ctx.strokeStyle = colors.rim;
    ctx.beginPath();
    ctx.arc(FIBA.width / 2, FIBA.basketFromBaseline, FIBA.rimRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.lineWidth = 0.1;
  ctx.strokeStyle = colors.line;
  ctx.strokeRect(0, 0, w, h);
  if (type === 'full') {
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();
  }
}

/** Texte centré, dessiné en pixels (les polices de moins d'un pixel sont mal gérées). */
function text(
  ctx: CanvasRenderingContext2D,
  scene: VideoScene,
  str: string,
  at: Point,
  sizeMeters: number,
  color: string,
  align: CanvasTextAlign = 'center',
): void {
  const s = scene.scale;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `700 ${Math.round(sizeMeters * s)}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, (at.x + COURT_MARGIN) * s, (at.y + COURT_MARGIN) * s);
  ctx.restore();
}

type PlayState = 'past' | 'current' | 'future';

function drawActions(
  ctx: CanvasRenderingContext2D,
  scene: VideoScene,
  stateOf: (step: number) => PlayState,
  hideBarAt: number | null,
): void {
  const teamOf = new Map(scene.play.players.map((p) => [p.id, p.teamId]));
  for (const { action, shape } of scene.shapes) {
    const state = stateOf(action.step);
    const ink =
      teamOf.get(action.playerId) === 'defense' ? scene.colors.defense : scene.colors.offenseDark;
    ctx.save();
    ctx.globalAlpha = state === 'past' ? 0.28 : state === 'future' ? 0.4 : 1;
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = action.type === 'dribble' ? 0.11 : 0.13;
    if (action.type === 'pass') ctx.setLineDash([0.28, 0.2]);
    else if (state === 'future') ctx.setLineDash([0.12, 0.16]);
    ctx.stroke(new Path2D(shape.line));
    ctx.setLineDash([]);
    if (shape.head) polygon(ctx, shape.head);
    if (shape.bar && hideBarAt !== action.step) {
      ctx.lineWidth = 0.18;
      ctx.beginPath();
      ctx.moveTo(shape.bar[0].x, shape.bar[0].y);
      ctx.lineTo(shape.bar[1].x, shape.bar[1].y);
      ctx.stroke();
    }
    // Pastille d'étape.
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = scene.colors.text;
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.arc(shape.badge.x, shape.badge.y, BADGE_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = state === 'current' ? 1 : 0.35;
    text(ctx, scene, String(action.step), shape.badge, 0.42, scene.colors.text);
    ctx.restore();
  }
}

function drawTokens(
  ctx: CanvasRenderingContext2D,
  scene: VideoScene,
  positions: Record<string, Point>,
): void {
  const { colors, play } = scene;
  const cross = new Path2D(crossPath());
  for (const p of play.players) {
    const n = positions[p.id];
    if (!n) continue;
    const m = toMeters(n, play.court.type);
    const offense = p.teamId === 'offense';
    ctx.save();
    ctx.translate(m.x, m.y);
    if (scene.tokenStyle === 'crosses') {
      ctx.strokeStyle = offense ? colors.offense : colors.defense;
      ctx.lineWidth = 0.2;
      ctx.lineCap = 'round';
      ctx.stroke(cross);
      ctx.restore();
      continue;
    }
    ctx.beginPath();
    ctx.arc(0, 0, TOKEN_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = offense ? colors.offense : colors.defenseFill;
    ctx.fill();
    ctx.lineWidth = offense ? 0.12 : 0.17;
    ctx.strokeStyle = offense ? colors.offenseDark : colors.defense;
    ctx.stroke();
    ctx.restore();
    text(
      ctx,
      scene,
      tokenText(p.position, scene.tokenStyle),
      m,
      0.5,
      offense ? '#fff' : colors.defense,
    );
  }
}

function drawBall(ctx: CanvasRenderingContext2D, scene: VideoScene, ball: Point | null): void {
  if (!ball) return;
  const m = toMeters(ball, scene.play.court.type);
  const offset = TOKEN_RADIUS * 0.78;
  const r = 0.24;
  ctx.save();
  ctx.translate(m.x + offset, m.y - offset);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = scene.colors.ball;
  ctx.fill();
  ctx.strokeStyle = scene.colors.ballSeam;
  ctx.lineWidth = 0.05;
  ctx.stroke();
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.moveTo(0, -r);
  ctx.lineTo(0, r);
  ctx.stroke();
  ctx.restore();
}

const fontOf = (px: number) =>
  `700 ${Math.round(px)}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;

/** Bandeau sous le terrain : un trait d'exemple et son nom, répartis sur la largeur. */
function drawLegend(ctx: CanvasRenderingContext2D, scene: VideoScene): void {
  if (scene.legend.length === 0) return;
  const { colors, scale } = scene;
  const { w, h } = COURT_SIZE[scene.play.court.type];
  const y = h + COURT_MARGIN + LEGEND_HEIGHT / 2;
  const size = 0.42;
  const gap = 0.25;
  ctx.font = fontOf(size * scale);
  const widths = scene.legend.map(
    (item) => SAMPLE_LENGTH + gap + ctx.measureText(item.label).width / scale,
  );
  const used = widths.reduce((sum, n) => sum + n, 0);
  const gaps = scene.legend.length - 1;
  // Les quatre types sur un demi-terrain : on resserre pour rester dans l'image.
  const room = w + 2 * COURT_MARGIN - 0.4;
  const space = gaps > 0 ? Math.min(0.9, Math.max(0.3, (room - used) / gaps)) : 0;
  const total = used + space * gaps;
  let x = (w - total) / 2;
  scene.legend.forEach((item, i) => {
    const sample = legendSample(item.type);
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = colors.text;
    ctx.fillStyle = colors.text;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = item.type === 'dribble' ? 0.09 : 0.11;
    if (item.type === 'pass') ctx.setLineDash([0.24, 0.17]);
    ctx.stroke(new Path2D(sample.line));
    ctx.setLineDash([]);
    if (sample.head) polygon(ctx, sample.head);
    if (sample.bar) {
      ctx.lineWidth = 0.15;
      ctx.beginPath();
      ctx.moveTo(sample.bar[0].x, sample.bar[0].y);
      ctx.lineTo(sample.bar[1].x, sample.bar[1].y);
      ctx.stroke();
    }
    ctx.restore();
    text(ctx, scene, item.label, { x: x + SAMPLE_LENGTH + gap, y }, size, colors.text, 'left');
    x += widths[i]! + space;
  });
}

/** Dessine l'ardoise à l'instant t de la lecture (mêmes règles que le plateau, CLAUDE.md 9). */
export function drawFrame(ctx: CanvasRenderingContext2D, scene: VideoScene, t: number): void {
  const { width, height } = ctx.canvas;
  const s = scene.scale;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = scene.colors.backdrop;
  ctx.fillRect(0, 0, width, height);
  ctx.setTransform(s, 0, 0, s, COURT_MARGIN * s, COURT_MARGIN * s);
  drawCourt(ctx, scene);

  const cursor = cursorAt(scene.timeline, t);
  const stateOf = (step: number): PlayState => {
    if (!cursor) return 'current';
    if (step < cursor.step || (step === cursor.step && cursor.phase === 'done')) return 'past';
    return step === cursor.step ? 'current' : 'future';
  };
  // Règle 22 : la barre d'écran n'apparaît qu'à la fin de la courbe du poseur.
  const hideBarAt = cursor && cursor.phase === 'A' ? cursor.step : null;
  if (scene.showCurves) drawActions(ctx, scene, stateOf, hideBarAt);

  const frame = sample(scene.timeline, scene.play, t);
  drawTokens(ctx, scene, frame.players);
  drawBall(ctx, scene, frame.ball);
  drawLegend(ctx, scene);

  const total = scene.timeline.stepBounds.length;
  const { w } = COURT_SIZE[scene.play.court.type];
  if (scene.play.title)
    text(
      ctx,
      scene,
      scene.play.title,
      { x: 0, y: -COURT_MARGIN / 2 },
      0.5,
      scene.colors.text,
      'left',
    );
  if (cursor) {
    text(
      ctx,
      scene,
      scene.stepLabel(cursor.step, total),
      { x: w, y: -COURT_MARGIN / 2 },
      0.45,
      scene.colors.text,
      'right',
    );
  }
}
