// Construction de systèmes prêts à l'emploi à partir d'une description en mètres.
// Tout passe par les opérations du domaine (addPlayer, addAction, setBallHolder) : un système
// construit ici respecte donc les mêmes règles qu'un système dessiné à la main (section 4).
import { COURT_METERS } from '../../domain/court';
import {
  addAction,
  addPlayer,
  createEmptyPlay,
  setBallHolder,
  setStepNote,
} from '../../domain/play';
import type { Action, Play, Point, Position, Result, TeamId } from '../../domain/types';
import { smooth } from '../../rendering/stroke';

/** Point du demi-terrain en mètres : x = largeur (0..15), y = profondeur depuis la ligne de fond (0..14). */
export type Pt = readonly [number, number];

export interface MoveSpec {
  who: Position;
  /** Équipe du joueur (attaque par défaut). */
  side?: TeamId;
  /** Points de passage après la position actuelle ; le dernier est l'arrivée. */
  via: readonly Pt[];
  /** `screen` : le joueur pose un écran à l'arrivée (cible : un défenseur, par son poste). */
  kind?: 'move' | 'screen';
  target?: Position;
}

export interface StepSpec {
  /** Déplacements, dribbles et écrans de l'étape (phase A). */
  moves?: readonly MoveSpec[];
  /** Passe de l'étape (phase B). */
  pass?: { from: Position; to: Position };
  /** Tir de l'étape, vers le panier (phase B, à la place d'une passe). */
  shot?: Position;
  /** Note écrite de l'étape. */
  note?: string;
}

export interface PlaySpec {
  slug: string;
  title: string;
  notes: string;
  offense: Record<Position, Pt>;
  defense: Record<Position, Pt>;
  /** Porteur initial (attaque). */
  ball: Position;
  steps: readonly StepSpec[];
}

const POSITIONS: readonly Position[] = ['G', 'SG', 'F', 'PF', 'C'];
const round = (n: number) => Math.round(n * 1e4) / 1e4;
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

const playerId = (side: TeamId, position: Position) =>
  `${side === 'offense' ? 'o' : 'd'}-${position}`;

function toNormalized([x, y]: Pt): Point {
  const { w, h } = COURT_METERS.half;
  return { x: round(clamp01(x / w)), y: round(clamp01(y / h)) };
}

function unwrap(r: Result<Play>, what: string): Play {
  if (!r.ok) throw new Error(`Système prêt à l'emploi invalide (${what}) : ${r.error}`);
  return r.value;
}

/** Courbe lissée (Catmull-Rom, comme un tracé à main levée) en coordonnées normalisées. */
function curve(from: Pt, via: readonly Pt[]): Point[] {
  const control: Point[] = [from, ...via].map(([x, y]) => ({ x, y }));
  const sampled = control.length >= 3 ? smooth(control, 5) : control;
  return sampled.map((p) => toNormalized([p.x, p.y]));
}

export const presetPlayId = (playbookSlug: string, slug: string) =>
  `preset-${playbookSlug}-${slug}`;

/** Construit le système. Lève une erreur si la description viole une règle métier (testé). */
export function buildPlay(playbookSlug: string, spec: PlaySpec, nowIso: string): Play {
  let play: Play = {
    ...createEmptyPlay(presetPlayId(playbookSlug, spec.slug), nowIso, 'half'),
    title: spec.title,
    notes: spec.notes,
  };
  const current = new Map<string, Pt>();
  for (const side of ['offense', 'defense'] as const) {
    for (const position of POSITIONS) {
      const at = (side === 'offense' ? spec.offense : spec.defense)[position];
      const id = playerId(side, position);
      current.set(id, at);
      play = unwrap(
        addPlayer(play, { id, teamId: side, position, start: toNormalized(at) }),
        `joueur ${id}`,
      );
    }
  }
  play = unwrap(setBallHolder(play, playerId('offense', spec.ball)), 'porteur initial');

  let actionCount = 0;
  const nextId = () => `a${++actionCount}`;
  spec.steps.forEach((step, index) => {
    const n = index + 1;
    for (const move of step.moves ?? []) {
      const id = playerId(move.side ?? 'offense', move.who);
      const from = current.get(id);
      const last = move.via[move.via.length - 1];
      if (!from || !last) throw new Error(`Déplacement sans départ ou sans arrivée : ${id}`);
      const path = curve(from, move.via);
      const base = { id: nextId(), step: n, playerId: id, path };
      const action: Action =
        move.kind === 'screen'
          ? {
              ...base,
              type: 'screen',
              ...(move.target ? { targetPlayerId: playerId('defense', move.target) } : {}),
            }
          : { ...base, type: 'move' };
      play = unwrap(addAction(play, action), `étape ${n}, ${id}`);
      current.set(id, last);
    }
    if (step.pass) {
      const action: Action = {
        id: nextId(),
        type: 'pass',
        step: n,
        playerId: playerId('offense', step.pass.from),
        toPlayerId: playerId('offense', step.pass.to),
      };
      play = unwrap(addAction(play, action), `étape ${n}, passe`);
    }
    if (step.shot) {
      const action: Action = {
        id: nextId(),
        type: 'shot',
        step: n,
        playerId: playerId('offense', step.shot),
      };
      play = unwrap(addAction(play, action), `étape ${n}, tir`);
    }
    if (step.note) play = unwrap(setStepNote(play, n, step.note), `étape ${n}, note`);
  });
  return play;
}
