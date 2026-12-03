import { describe, expect, it } from 'vitest';
import {
  addAction,
  addPlayer,
  clearBoard,
  removeActions,
  setActionsStep,
  setStepNote,
} from '../../src/domain/play';
import { contentKey, fromJSON, fromObject, toJSON } from '../../src/domain/serialization';
import { stepNote } from '../../src/domain/steps';
import type { Play, Point, Result } from '../../src/domain/types';
import { copyAs } from '../../src/persistence/library';
import { emptyPlay, NOW, player } from './fixtures';

const unwrap = (r: Result<Play>): Play => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const P = (x: number, y: number): Point => ({ x, y });

/** Trois étapes : un déplacement de SG, F puis C. */
function threeSteps(): Play {
  let play = emptyPlay();
  const who = [
    ['sg', 'SG', 0.2],
    ['f', 'F', 0.5],
    ['c', 'C', 0.8],
  ] as const;
  for (const [id, pos, x] of who) {
    play = unwrap(addPlayer(play, player(id, 'offense', pos, P(x, 0.7))));
  }
  who.forEach(([id, , x], i) => {
    play = unwrap(
      addAction(play, {
        id: `m-${id}`,
        type: 'move',
        playerId: id,
        step: i + 1,
        path: [P(x, 0.7), P(x, 0.4)],
      }),
    );
  });
  return play;
}

describe('Règle 46 : notes par étape', () => {
  it('écrit, remplace et efface la note d’une étape (texte vide = effacer)', () => {
    let play = unwrap(setStepNote(threeSteps(), 2, '  Le 3 coupe  '));
    expect(play.stepNotes).toEqual([{ step: 2, text: 'Le 3 coupe' }]);
    expect(stepNote(play, 2)).toBe('Le 3 coupe');
    expect(stepNote(play, 1)).toBeNull();
    play = unwrap(setStepNote(play, 2, 'Autre'));
    expect(play.stepNotes).toEqual([{ step: 2, text: 'Autre' }]);
    play = unwrap(setStepNote(play, 2, '   '));
    expect('stepNotes' in play).toBe(false);
  });

  it('garde les notes triées par étape et ne change rien si le texte est identique', () => {
    let play = unwrap(setStepNote(threeSteps(), 3, 'trois'));
    play = unwrap(setStepNote(play, 1, 'un'));
    expect(play.stepNotes?.map((n) => n.step)).toEqual([1, 3]);
    expect(unwrap(setStepNote(play, 1, 'un'))).toBe(play);
  });

  it('refuse une étape qui n’existe pas', () => {
    expect(setStepNote(threeSteps(), 4, 'x')).toEqual({ ok: false, error: 'INVALID_STEP' });
    expect(setStepNote(threeSteps(), 0, 'x')).toEqual({ ok: false, error: 'INVALID_STEP' });
    expect(setStepNote(emptyPlay(), 1, 'x')).toEqual({ ok: false, error: 'INVALID_STEP' });
  });

  it('supprimer une étape renumérote les notes des suivantes et efface la sienne', () => {
    let play = unwrap(setStepNote(threeSteps(), 1, 'un'));
    play = unwrap(setStepNote(play, 2, 'deux'));
    play = unwrap(setStepNote(play, 3, 'trois'));
    const next = unwrap(removeActions(play, ['m-f']));
    expect(next.stepNotes).toEqual([
      { step: 1, text: 'un' },
      { step: 2, text: 'trois' },
    ]);
  });

  it('supprimer la dernière étape efface sa note sans renumérotation', () => {
    const play = unwrap(setStepNote(unwrap(setStepNote(threeSteps(), 1, 'un')), 3, 'trois'));
    const next = unwrap(removeActions(play, ['m-c']));
    expect(next.stepNotes).toEqual([{ step: 1, text: 'un' }]);
    expect(unwrap(removeActions(next, ['m-sg', 'm-f'])).stepNotes).toBeUndefined();
  });

  it('changer l’étape d’une action garde la note du numéro final', () => {
    let play = unwrap(setStepNote(threeSteps(), 2, 'deux'));
    play = unwrap(setStepNote(play, 3, 'trois'));
    // L'action de l'étape 3 rejoint l'étape 1 : l'étape 3 disparaît avec sa note.
    const next = unwrap(setActionsStep(play, ['m-c'], 1));
    expect(next.stepNotes).toEqual([{ step: 2, text: 'deux' }]);
  });

  it('est un contenu modifiable (contentKey), sans changer la clé des ardoises sans note', () => {
    const play = threeSteps();
    const noted = unwrap(setStepNote(play, 1, 'un'));
    expect(contentKey(noted)).not.toBe(contentKey(play));
    expect(contentKey(unwrap(setStepNote(noted, 1, '')))).toBe(contentKey(play));
    expect(contentKey(play)).not.toContain('stepNotes');
  });

  it('voyage dans le JSON (forme canonique), la duplication et disparaît avec « Effacer tout »', () => {
    const play = unwrap(setStepNote(unwrap(setStepNote(threeSteps(), 3, 'trois')), 1, 'un'));
    expect(fromJSON(toJSON(play))).toEqual({ ok: true, value: play });
    expect(toJSON(play)).toContain(
      '"stepNotes":[{"step":1,"text":"un"},{"step":3,"text":"trois"}]',
    );
    expect(copyAs(play, 'copie', 'Copie', NOW).stepNotes).toEqual(play.stepNotes);
    expect('stepNotes' in clearBoard(play)).toBe(false);
  });

  it('un fichier mal formé est refusé, une note d’une étape inexistante est ignorée', () => {
    const raw = JSON.parse(toJSON(threeSteps()));
    const bad = (stepNotes: unknown) => fromObject({ ...raw, stepNotes });
    expect(bad('texte')).toEqual({ ok: false, error: 'INVALID_PLAY' });
    expect(bad([{ step: 1, text: 3 }])).toEqual({ ok: false, error: 'INVALID_PLAY' });
    expect(bad([{ step: 0, text: 'x' }])).toEqual({ ok: false, error: 'INVALID_PLAY' });
    expect(bad([{ step: 1.5, text: 'x' }])).toEqual({ ok: false, error: 'INVALID_PLAY' });
    expect(bad([{ step: 1, text: '  ' }])).toEqual({ ok: false, error: 'INVALID_PLAY' });
    expect(
      bad([
        { step: 1, text: 'a' },
        { step: 1, text: 'b' },
      ]),
    ).toEqual({
      ok: false,
      error: 'INVALID_PLAY',
    });
    const ignored = bad([{ step: 9, text: 'fantôme' }]);
    expect(ignored.ok && ignored.value.stepNotes).toBeUndefined();
  });
});
