import { describe, expect, it } from 'vitest';
import { addAction, addPlayer, setBallHolder } from '../../src/domain/play';
import {
  contentKey,
  fromJSON,
  fromObject,
  SCHEMA_VERSION,
  toJSON,
} from '../../src/domain/serialization';
import { buildTimeline, sample } from '../../src/domain/timeline';
import type { Play, Point, Result } from '../../src/domain/types';
import { loadDraft, loadPrefs, saveDraft, savePrefs } from '../../src/persistence/draft';
import {
  copyAs,
  createLibrary,
  duplicateTitles,
  matchesQuery,
  renamed,
} from '../../src/persistence/library';
import {
  DRAFT_KEY,
  INDEX_KEY,
  memoryStorage,
  playKey,
  StorageQuotaError,
} from '../../src/persistence/localStorage';
import { emptyPlay, NOW, player } from './fixtures';

const unwrap = (r: Result<Play>): Play => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const P = (x: number, y: number): Point => ({ x, y });

/** Un système complet : joueurs des deux équipes, balle, déplacements, passe, écran avec cible. */
function system(id = 'play-1', title = 'Horns'): Play {
  let play: Play = { ...emptyPlay(), id, title };
  play = unwrap(addPlayer(play, { ...player('g', 'offense', 'G', P(0.5, 0.85)), label: 'Léo' }));
  play = unwrap(addPlayer(play, player('sg', 'offense', 'SG', P(0.1, 0.55))));
  play = unwrap(addPlayer(play, player('c', 'offense', 'C', P(0.5, 0.4))));
  play = unwrap(addPlayer(play, player('dg', 'defense', 'G', P(0.2, 0.45))));
  play = unwrap(setBallHolder(play, 'g'));
  play = unwrap(
    addAction(play, {
      id: 'a1',
      type: 'move',
      playerId: 'g',
      step: 1,
      path: [P(0.5, 0.85), P(0.6, 0.7)],
    }),
  );
  play = unwrap(
    addAction(play, {
      id: 'a2',
      type: 'screen',
      playerId: 'c',
      step: 2,
      path: [P(0.5, 0.4), P(0.22, 0.44)],
      targetPlayerId: 'dg',
    }),
  );
  play = unwrap(
    addAction(play, { id: 'a3', type: 'pass', playerId: 'g', toPlayerId: 'sg', step: 3 }),
  );
  return play;
}

describe('Sérialisation versionnée', () => {
  it('aller-retour JSON sans perte (règle 26)', () => {
    const play = system();
    const back = fromJSON(toJSON(play));
    expect(back).toEqual({ ok: true, value: play });
    expect(JSON.parse(toJSON(play)).schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('un système rouvert se rejoue de la même façon (règle 26)', () => {
    const play = system();
    const back = unwrap(fromJSON(toJSON(play)) as Result<Play>);
    const a = buildTimeline(play);
    const b = buildTimeline(back);
    expect(b).toEqual(a);
    for (const t of [0, a.duration / 3, a.duration]) {
      expect(sample(b, back, t)).toEqual(sample(a, play, t));
    }
  });

  it('refuse un JSON corrompu, une version inconnue ou une ardoise invalide', () => {
    expect(fromJSON('{pas du json')).toEqual({ ok: false, error: 'INVALID_JSON' });
    expect(fromJSON(JSON.stringify({ ...system(), schemaVersion: 99 }))).toEqual({
      ok: false,
      error: 'UNKNOWN_VERSION',
    });
    expect(fromObject({ ...system(), schemaVersion: undefined })).toEqual({
      ok: false,
      error: 'UNKNOWN_VERSION',
    });
    const badRef = { ...system(), initialBallHolderId: 'inconnu' };
    expect(fromObject(badRef)).toEqual({ ok: false, error: 'INVALID_PLAY' });
    const outside = system();
    const g = outside.players[0]!;
    expect(
      fromObject({ ...outside, players: [{ ...g, start: P(2, 0) }, ...outside.players.slice(1)] }),
    ).toEqual({ ok: false, error: 'INVALID_PLAY' });
    const twoG = { ...system(), players: [...system().players, player('g2', 'offense', 'G')] };
    expect(fromObject(twoG)).toEqual({ ok: false, error: 'INVALID_PLAY' });
  });

  it('accepte une ardoise à la possession incohérente (signalée, pas bloquante)', () => {
    const play = { ...system(), initialBallHolderId: 'sg' };
    expect(fromObject(play).ok).toBe(true);
  });

  it("le texte JSON ne dépend pas de l'ordre des clés : réexport identique", () => {
    const play = system();
    const shuffled: Play = {
      ...play,
      actions: play.actions.map((a) => Object.fromEntries(Object.entries(a).reverse()) as typeof a),
    };
    expect(toJSON(shuffled)).toBe(toJSON(play));
    const back = fromJSON(toJSON(shuffled));
    expect(back.ok && toJSON(back.value)).toBe(toJSON(play));
    expect(contentKey(shuffled)).toBe(contentKey(play));
  });

  it('contentKey ignore id, titre et dates', () => {
    const play = system();
    expect(contentKey({ ...play, id: 'x', title: 'Autre', updatedAt: 'demain' })).toBe(
      contentKey(play),
    );
    expect(contentKey({ ...play, actions: play.actions.slice(1) })).not.toBe(contentKey(play));
  });
});

describe('Bibliothèque (règles 25 à 31)', () => {
  it('enregistre, liste par date décroissante et relit à l’identique', () => {
    const lib = createLibrary(memoryStorage());
    const a = { ...system('a', 'Horns'), updatedAt: '2026-11-01T10:00:00.000Z' };
    const b = { ...system('b', 'Flex'), updatedAt: '2026-11-03T10:00:00.000Z' };
    const c = { ...system('c', 'Box'), updatedAt: '2026-11-02T10:00:00.000Z' };
    for (const p of [a, b, c]) lib.save(p);
    expect(lib.list().map((i) => i.id)).toEqual(['b', 'c', 'a']);
    expect(lib.get('a')).toEqual({ ok: true, value: a });
    expect(lib.get('zz')).toEqual({ ok: false, error: 'NOT_FOUND' });
  });

  it('réenregistrer met à jour la même entrée, "enregistrer sous" en crée une nouvelle (règle 25)', () => {
    const lib = createLibrary(memoryStorage());
    const play = system('a');
    lib.save(play);
    lib.save({ ...play, actions: play.actions.slice(0, 1), updatedAt: '2026-12-01T00:00:00.000Z' });
    expect(lib.list()).toHaveLength(1);
    expect(lib.list()[0]!.summary?.updatedAt).toBe('2026-12-01T00:00:00.000Z');
    lib.save(copyAs(play, 'b', 'Horns 2', NOW));
    expect(
      lib
        .list()
        .map((i) => i.id)
        .sort(),
    ).toEqual(['a', 'b']);
  });

  it('renommer ou supprimer ne touche jamais un autre système (règle 27)', () => {
    const lib = createLibrary(memoryStorage());
    const a = system('a', 'Horns');
    const b = system('b', 'Flex');
    lib.save(a);
    lib.save(b);
    lib.save(renamed(a, 'Horns fort', '2026-12-01T00:00:00.000Z'));
    expect(lib.get('b')).toEqual({ ok: true, value: b });
    lib.remove('a');
    expect(lib.get('b')).toEqual({ ok: true, value: b });
    expect(lib.list().map((i) => i.id)).toEqual(['b']);
  });

  it('deux systèmes peuvent porter le même titre, signalés (règle 28)', () => {
    const lib = createLibrary(memoryStorage());
    lib.save(system('a', 'Horns'));
    lib.save(system('b', ' horns '));
    lib.save(system('c', 'Flex'));
    expect(duplicateTitles(lib.list())).toEqual(new Set(['horns']));
  });

  it('une entrée illisible est isolée sans casser la liste (règle 31)', () => {
    const storage = memoryStorage();
    const lib = createLibrary(storage);
    lib.save(system('a', 'Horns'));
    storage.setItem(playKey('broken'), '{pas du json');
    storage.setItem(playKey('future'), JSON.stringify({ ...system('future'), schemaVersion: 7 }));
    const items = lib.list();
    expect(items.find((i) => i.id === 'a')?.summary?.title).toBe('Horns');
    expect(items.find((i) => i.id === 'broken')).toEqual({
      id: 'broken',
      summary: null,
      error: 'INVALID_JSON',
    });
    expect(items.find((i) => i.id === 'future')?.error).toBe('UNKNOWN_VERSION');
    expect(lib.get('broken')).toEqual({ ok: false, error: 'INVALID_JSON' });
  });

  it("l'index est reconstruit s'il est absent ou corrompu", () => {
    const storage = memoryStorage();
    const lib = createLibrary(storage);
    lib.save(system('a', 'Horns'));
    lib.save(system('b', 'Flex'));
    storage.setItem(INDEX_KEY, 'corrompu');
    expect(
      lib
        .list()
        .map((i) => i.summary?.title)
        .sort(),
    ).toEqual(['Flex', 'Horns']);
    expect(JSON.parse(storage.getItem(INDEX_KEY)!)).toHaveLength(2);
    storage.removeItem(INDEX_KEY);
    expect(lib.list()).toHaveLength(2);
  });

  it('une entrée ne peut pas se faire passer pour une autre (id de la clé != id du système)', () => {
    const storage = memoryStorage();
    storage.setItem(playKey('a'), toJSON(system('b')));
    expect(createLibrary(storage).get('a')).toEqual({ ok: false, error: 'INVALID_PLAY' });
  });

  it('signale un stockage plein par une erreur dédiée, sans rien écrire à moitié', () => {
    const storage = memoryStorage(200);
    const lib = createLibrary(storage);
    expect(() => lib.save(system('a'))).toThrow(StorageQuotaError);
    expect(storage.getItem(playKey('a'))).toBeNull();
  });

  it('recherche insensible à la casse et aux accents', () => {
    expect(matchesQuery('Sortie de touche Élan', 'elan')).toBe(true);
    expect(matchesQuery('Horns', 'HOR')).toBe(true);
    expect(matchesQuery('Flex', 'horns')).toBe(false);
  });
});

describe('Brouillon et préférences', () => {
  it('le brouillon survit à un rechargement avec le système ouvert et son état enregistré', () => {
    const storage = memoryStorage();
    const play = system();
    saveDraft(storage, { play, openId: 'play-1', baseline: contentKey(play) });
    expect(loadDraft(storage)).toEqual({ play, openId: 'play-1', baseline: contentKey(play) });
  });

  it('un brouillon illisible est ignoré', () => {
    const storage = memoryStorage();
    storage.setItem(DRAFT_KEY, '{oups');
    expect(loadDraft(storage)).toBeNull();
    storage.setItem(DRAFT_KEY, JSON.stringify({ play: { schemaVersion: 3 } }));
    expect(loadDraft(storage)).toBeNull();
  });

  it("l'affichage des joueurs est mémorisé", () => {
    const storage = memoryStorage();
    expect(loadPrefs(storage)).toEqual({});
    savePrefs(storage, { tokenStyle: 'crosses' });
    expect(loadPrefs(storage)).toEqual({ tokenStyle: 'crosses' });
  });
});

describe('Nom du fichier vidéo', () => {
  it('distingue l’export avec et sans les courbes', async () => {
    const { videoFileName } = await import('../../src/persistence/exporters');
    expect(videoFileName('Horns Élan', 'mp4', true)).toBe('horns-elan_with_curves.mp4');
    expect(videoFileName('Horns Élan', 'webm', false)).toBe('horns-elan_without_curves.webm');
    expect(videoFileName('', 'mp4', true)).toBe('systeme_with_curves.mp4');
  });
});
