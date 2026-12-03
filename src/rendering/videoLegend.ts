// Légende des tracés en bas de la vidéo (décision 22) : seulement les types présents dans le
// système, dessinés avec les mêmes marqueurs que le plateau (CLAUDE.md 2).
import type { ActionType, Play, Point } from '../domain/types';
import { arrow, screenBar, shotArrow, toSvgPath, wavy } from './markers';

const ORDER: readonly ActionType[] = ['move', 'dribble', 'pass', 'shot', 'screen'];

/** Hauteur du bandeau ajouté sous le terrain, en mètres. */
export const LEGEND_HEIGHT = 0.9;
/** Longueur du trait d'exemple, en mètres. */
export const SAMPLE_LENGTH = 1.7;

export const legendTypes = (play: Play): ActionType[] =>
  ORDER.filter((type) => play.actions.some((a) => a.type === type));

export interface LegendSample {
  line: string;
  head: string | null;
  bar: [Point, Point] | null;
}

/** Trait d'exemple d'un type d'action, de (0, 0) à (SAMPLE_LENGTH, 0). */
export function legendSample(type: ActionType): LegendSample {
  const straight: Point[] = Array.from({ length: 11 }, (_, i) => ({
    x: (SAMPLE_LENGTH * i) / 10,
    y: 0,
  }));
  if (type === 'shot') {
    const outline = shotArrow(straight[0]!, straight[straight.length - 1]!, {
      shaft: 0.07,
      head: 0.2,
      headLength: 0.45,
    });
    return { line: outline ?? '', head: null, bar: null };
  }
  if (type === 'screen') {
    return { line: toSvgPath(straight), head: null, bar: screenBar(straight, 0.5) };
  }
  const drawn = type === 'dribble' ? wavy(straight) : straight;
  const a = arrow(drawn);
  return { line: toSvgPath(a ? a.shaft : drawn), head: a?.head ?? null, bar: null };
}
