import { describe, expect, it } from 'vitest';
import { cumulativeLengths, pointAtLength } from '../../src/domain/arcLength';
import { addAction, addPlayer, removeAction, setBallHolder } from '../../src/domain/play';
import {
  buildTimeline,
  cursorAt,
  DEFAULT_PLAYBACK_OPTIONS,
  sample,
  type PlaybackOptions,
} from '../../src/domain/timeline';
import type { Action, Play, Point, Result } from '../../src/domain/types';
import { emptyPlay, player } from './fixtures';

function unwrap(r: Result<Play>): Play {
  if (!r.ok) throw new Error(`Résultat en erreur : ${r.error}`);
  return r.value;
}

const P = (x: number, y: number): Point => ({ x, y });
// Temps mort fixe : le temps de lecture ajouté après un écran a ses propres tests (screenPlayback).
const OPTS: PlaybackOptions = { ...DEFAULT_PLAYBACK_OPTIONS, screenHold: 0 };
/** Demi-terrain : 15 m de large, 14 m de profondeur. */
const meters = (a: Point, b: Point) => Math.hypot((b.x - a.x) * 15, (b.y - a.y) * 14);
const close = (a: Point | null | undefined, b: Point, digits = 6) => {
  expect(a).toBeTruthy();
  expect(a!.x).toBeCloseTo(b.x, digits);
  expect(a!.y).toBeCloseTo(b.y, digits);
};

function base(): Play {
  let play = emptyPlay();
  play = unwrap(addPlayer(play, player('g', 'offense', 'G', P(0.5, 0.9))));
  play = unwrap(addPlayer(play, player('sg', 'offense', 'SG', P(0.1, 0.6))));
  play = unwrap(addPlayer(play, player('c', 'offense', 'C', P(0.5, 0.4))));
  play = unwrap(addPlayer(play, player('dg', 'defense', 'G', P(0.5, 0.7))));
  return unwrap(setBallHolder(play, 'g'));
}

const add = (play: Play, ...actions: Action[]) =>
  actions.reduce((p, a) => unwrap(addAction(p, a)), play);
const act = (
  id: string,
  type: 'move' | 'dribble' | 'screen',
  playerId: string,
  step: number,
  ...path: Point[]
): Action => ({ id, type, playerId, step, path });
const pass = (id: string, from: string, to: string, step: number): Action => ({
  id,
  type: 'pass',
  playerId: from,
  toPlayerId: to,
  step,
});

/** Ardoise de 4 étapes (critère M4). */
function fourSteps(): Play {
  return add(
    base(),
    act('d1', 'dribble', 'g', 1, P(0.5, 0.9), P(0.6, 0.75), P(0.7, 0.6)),
    act('m2a', 'move', 'sg', 2, P(0.1, 0.6), P(0.15, 0.4), P(0.2, 0.2)),
    act('s2', 'screen', 'c', 2, P(0.5, 0.4), P(0.55, 0.55)),
    pass('p3', 'g', 'sg', 3),
    act('d4', 'dribble', 'sg', 4, P(0.2, 0.2), P(0.4, 0.15)),
  );
}

describe('arcLength : interpolation par longueur d’arc', () => {
  it('cumule les longueurs et retrouve un point par recherche binaire', () => {
    const pts = [P(0, 0), P(1, 0), P(1, 3)];
    const cum = cumulativeLengths(pts);
    expect(cum).toEqual([0, 1, 4]);
    expect(pointAtLength(pts, cum, 0.5)).toEqual(P(0.5, 0));
    expect(pointAtLength(pts, cum, 2.5)).toEqual(P(1, 1.5));
    expect(pointAtLength(pts, cum, 99)).toEqual(P(1, 3));
    expect(pointAtLength(pts, cum, -1)).toEqual(P(0, 0));
  });
});

describe('buildTimeline : durées et étapes', () => {
  it('durée totale = somme des phases A et B + temps morts (règles 16, 17, 19)', () => {
    const play = fourSteps();
    const tl = buildTimeline(play, OPTS);
    const len1 = meters(P(0.5, 0.9), P(0.6, 0.75)) + meters(P(0.6, 0.75), P(0.7, 0.6));
    const a1 = Math.min(3, Math.max(0.8, len1 / OPTS.baseSpeed));
    expect(tl.stepBounds).toHaveLength(4);
    expect(tl.stepBounds[0]).toMatchObject({ step: 1, tStart: 0 });
    expect(tl.stepBounds[0]!.tEnd).toBeCloseTo(a1);
    // Étape 3 : passe seule, phase A vide puis passDuration.
    const s3 = tl.stepBounds[2]!;
    expect(s3.phaseAEnd).toBeCloseTo(s3.tStart);
    expect(s3.tEnd - s3.tStart).toBeCloseTo(OPTS.passDuration);
    const pauses = 3 * OPTS.pauseBetweenSteps;
    const sum = tl.stepBounds.reduce((s, b) => s + (b.tEnd - b.tStart), 0);
    expect(tl.duration).toBeCloseTo(sum + pauses);
  });

  it('les étapes ne se chevauchent pas : n+1 démarre après la fin de n (règle 16)', () => {
    const tl = buildTimeline(fourSteps(), OPTS);
    for (let i = 1; i < tl.stepBounds.length; i++) {
      expect(tl.stepBounds[i]!.tStart).toBeCloseTo(
        tl.stepBounds[i - 1]!.tEnd + OPTS.pauseBetweenSteps,
      );
    }
  });

  it('les actions d’une même étape démarrent et finissent ensemble (règle 19)', () => {
    const tl = buildTimeline(fourSteps(), OPTS);
    const sg = tl.players.sg!.find((s) => s.step === 2)!;
    const c = tl.players.c!.find((s) => s.step === 2)!;
    expect(sg.tStart).toBe(c.tStart);
    expect(sg.tEnd).toBe(c.tEnd);
    // La courbe la plus longue (SG) fixe la durée.
    const lenSg = sg.cumLengths[sg.cumLengths.length - 1]!;
    expect(sg.tEnd - sg.tStart).toBeCloseTo(Math.max(0.8, lenSg / OPTS.baseSpeed));
  });

  it('la durée de phase A est bornée par minPhaseA et maxPhaseA (règle 19)', () => {
    const short = add(base(), act('m', 'move', 'c', 1, P(0.5, 0.4), P(0.52, 0.4)));
    const long = add(base(), act('m', 'move', 'c', 1, P(0.5, 0.4), P(0, 0), P(1, 0), P(1, 1)));
    expect(buildTimeline(short, OPTS).duration).toBeCloseTo(OPTS.minPhaseA);
    expect(buildTimeline(long, OPTS).duration).toBeCloseTo(OPTS.maxPhaseA);
  });

  it('une ardoise vide a une durée nulle', () => {
    const tl = buildTimeline(base(), OPTS);
    expect(tl.duration).toBe(0);
    expect(tl.stepBounds).toEqual([]);
    expect(sample(tl, base(), 0).ball).toEqual(P(0.5, 0.9));
  });
});

describe('sample : positions des joueurs', () => {
  it('suit exactement la courbe à vitesse constante sur la longueur d’arc (règle 18)', () => {
    // Points très inégalement répartis : 1 m puis 9 m en dix petits segments.
    const path = [P(0.1, 0.5), P(0.1 + 1 / 15, 0.5)];
    for (let i = 1; i <= 10; i++) path.push(P(0.1 + (1 + 0.9 * i) / 15, 0.5));
    const play = add(base(), act('m', 'move', 'c', 1, ...path));
    const tl = buildTimeline(play, OPTS);
    const seg = tl.players.c![0]!;
    // Le premier point de la courbe a été raccroché sur C : on mesure depuis path[0] réel.
    const start = seg.path[0]!;
    const total = seg.cumLengths[seg.cumLengths.length - 1]!;
    for (const u of [0.1, 0.25, 0.5, 0.75]) {
      const pos = sample(tl, play, seg.tStart + u * (seg.tEnd - seg.tStart)).players.c!;
      // Distance parcourue le long de la courbe proportionnelle au temps.
      const tail = seg.path.slice(1);
      let walked = 0;
      let prev = start;
      for (const p of tail) {
        const d = meters(prev, p);
        const toPos = meters(prev, pos);
        const along = meters(p, pos);
        if (Math.abs(toPos + along - d) < 1e-6) {
          walked += toPos;
          break;
        }
        walked += d;
        prev = p;
      }
      expect(walked).toBeCloseTo(u * total, 6);
    }
  });

  it('la position finale est le dernier point de la courbe', () => {
    const play = fourSteps();
    const tl = buildTimeline(play, OPTS);
    const end = sample(tl, play, tl.duration).players;
    close(end.g, P(0.7, 0.6));
    close(end.sg, P(0.4, 0.15));
    close(end.c, P(0.55, 0.55));
    // Au-delà de la durée, on reste sur la position finale (décision 11).
    expect(sample(tl, play, tl.duration + 10)).toEqual(sample(tl, play, tl.duration));
  });

  it('un joueur sans action reste immobile (règle 20)', () => {
    const play = fourSteps();
    const tl = buildTimeline(play, OPTS);
    for (const t of [0, 0.5, tl.duration / 2, tl.duration]) {
      expect(sample(tl, play, t).players.dg).toEqual(P(0.5, 0.7));
    }
    // G reste à l'arrivée de son dribble pendant l'étape 2.
    const s2 = tl.stepBounds[1]!;
    close(sample(tl, play, (s2.tStart + s2.tEnd) / 2).players.g, P(0.7, 0.6));
  });

  it('un écran déplace le poseur jusqu’à l’emplacement de l’écran (décision 17)', () => {
    const play = fourSteps();
    const tl = buildTimeline(play, OPTS);
    close(sample(tl, play, tl.stepBounds[1]!.tEnd).players.c, P(0.55, 0.55));
  });

  it('sample est pur : même t, même résultat', () => {
    const play = fourSteps();
    const tl = buildTimeline(play, OPTS);
    const t = tl.duration * 0.37;
    expect(sample(tl, play, t)).toEqual(sample(tl, play, t));
  });

  it("l'easing garde les extrémités mais ralentit le départ", () => {
    const play = add(base(), act('m', 'move', 'c', 1, P(0.5, 0.4), P(0.9, 0.4)));
    const linear = buildTimeline(play, OPTS);
    const eased = buildTimeline(play, { ...OPTS, easing: true });
    const t = linear.duration * 0.2;
    expect(sample(eased, play, t).players.c!.x).toBeLessThan(sample(linear, play, t).players.c!.x);
    close(sample(eased, play, eased.duration).players.c, P(0.9, 0.4));
  });
});

describe('sample : balle', () => {
  it('la balle suit le porteur, y compris pendant un dribble (règle 21)', () => {
    const play = fourSteps();
    const tl = buildTimeline(play, OPTS);
    const mid = tl.stepBounds[0]!.tEnd / 2;
    const frame = sample(tl, play, mid);
    expect(frame.holderId).toBe('g');
    expect(frame.ball).toEqual(frame.players.g);
  });

  it('pendant la passe, la balle vole en ligne droite entre les positions d’arrivée', () => {
    const play = fourSteps();
    const tl = buildTimeline(play, OPTS);
    const s3 = tl.stepBounds[2]!;
    const half = sample(tl, play, (s3.phaseAEnd + s3.tEnd) / 2);
    expect(half.holderId).toBeNull();
    close(half.ball, P((0.7 + 0.2) / 2, (0.6 + 0.2) / 2));
  });

  it('le receveur devient porteur après la passe (changement de porteur)', () => {
    const play = fourSteps();
    const tl = buildTimeline(play, OPTS);
    expect(sample(tl, play, tl.stepBounds[2]!.tStart - 0.01).holderId).toBe('g');
    const after = sample(tl, play, tl.stepBounds[3]!.tStart + 0.01);
    expect(after.holderId).toBe('sg');
    expect(after.ball).toEqual(after.players.sg);
    expect(tl.ball.map((b) => b.kind)).toEqual(['carried', 'flight', 'carried']);
  });

  it('sans porteur, pas de balle', () => {
    const play = unwrap(
      setBallHolder(add(base(), act('m', 'move', 'c', 1, P(0.5, 0.4), P(0.5, 0.1))), null),
    );
    expect(sample(buildTimeline(play, OPTS), play, 0.3).ball).toBeNull();
  });
});

describe('Phases et curseur (règles 17 et 22)', () => {
  it('phase A pendant les courbes, B pendant la passe, done ensuite', () => {
    const play = add(
      base(),
      act('m', 'move', 'sg', 1, P(0.1, 0.6), P(0.2, 0.3)),
      pass('p', 'g', 'sg', 1),
    );
    const tl = buildTimeline(play, OPTS);
    const b = tl.stepBounds[0]!;
    expect(b.tEnd - b.phaseAEnd).toBeCloseTo(OPTS.passDuration);
    expect(cursorAt(tl, 0.1)).toEqual({ step: 1, phase: 'A', index: 0 });
    // Règle 22 : la barre d'un écran n'apparaît qu'une fois la phase A finie.
    expect(cursorAt(tl, b.phaseAEnd + 0.01)?.phase).toBe('B');
    expect(cursorAt(tl, b.tEnd)?.phase).toBe('done');
  });
});

describe('Règle 15 : la lecture ne modifie jamais le Play', () => {
  it('buildTimeline et sample laissent l’ardoise intacte', () => {
    const play = fourSteps();
    const snapshot = structuredClone(play);
    const tl = buildTimeline(play, OPTS);
    for (let t = 0; t <= tl.duration; t += 0.1) sample(tl, play, t);
    expect(play).toEqual(snapshot);
  });
});

describe('Règle 24 : une incohérence interrompt la lecture', () => {
  it("la timeline s'arrête avant l'étape incohérente et la signale", () => {
    const play = add(fourSteps(), pass('p5', 'sg', 'c', 5));
    // Sans la passe de l'étape 3, SG n'a jamais la balle : sa passe (devenue étape 4) est fausse.
    const broken = unwrap(removeAction(play, 'p3'));
    const tl = buildTimeline(broken, OPTS);
    expect(tl.issue).toEqual({ actionId: 'p5', step: 4, error: 'NOT_BALL_HOLDER' });
    expect(tl.stepBounds.map((b) => b.step)).toEqual([1, 2, 3]);
    expect(buildTimeline(play, OPTS).issue).toBeNull();
  });
});
