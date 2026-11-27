import { describe, expect, it } from 'vitest';
import {
  addPlays,
  createPlaybook,
  movePlay,
  playbookFromJSON,
  playbookToJSON,
  prunePlays,
  removePlay,
  renamePlaybook,
  type Playbook,
  type PlaybookResult,
} from '../../src/domain/playbook';
import { memoryStorage } from '../../src/persistence/localStorage';
import { createPlaybookStore, playbookKey } from '../../src/persistence/playbooks';
import { NOW } from './fixtures';

const LATER = '2026-12-01T10:00:00.000Z';
const unwrap = (r: PlaybookResult): Playbook => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const known = new Set(['horns', 'flex', 'box', 'elan']);
const withPlays = (...ids: string[]) =>
  unwrap(addPlays(unwrap(createPlaybook('pb', 'Attaque placée', NOW)), ids, known, NOW));

describe('Règle 32 : titre obligatoire, systèmes ordonnés et sans doublon', () => {
  it('le titre est obligatoire (après trim)', () => {
    expect(createPlaybook('pb', '   ', NOW)).toEqual({ ok: false, error: 'TITLE_REQUIRED' });
    expect(unwrap(createPlaybook('pb', '  U15  ', NOW)).title).toBe('U15');
    expect(renamePlaybook(withPlays(), '', LATER)).toEqual({ ok: false, error: 'TITLE_REQUIRED' });
    expect(unwrap(renamePlaybook(withPlays(), 'Zone', LATER))).toMatchObject({
      title: 'Zone',
      updatedAt: LATER,
    });
  });

  it('ajoute à la fin, sans doublon, et refuse un système inconnu', () => {
    const pb = withPlays('horns', 'flex');
    const next = unwrap(addPlays(pb, ['flex', 'box', 'box'], known, LATER));
    expect(next.playIds).toEqual(['horns', 'flex', 'box']);
    expect(next.updatedAt).toBe(LATER);
    expect(addPlays(pb, ['inconnu'], known, LATER)).toEqual({ ok: false, error: 'UNKNOWN_PLAY' });
    expect(unwrap(addPlays(pb, ['horns'], known, LATER))).toBe(pb);
  });
});

describe("Règle 35 : l'ordre du playbook est l'ordre des pages", () => {
  it('déplace un système vers le haut ou le bas', () => {
    const pb = withPlays('horns', 'flex', 'box');
    expect(unwrap(movePlay(pb, 2, 0, LATER)).playIds).toEqual(['box', 'horns', 'flex']);
    expect(unwrap(movePlay(pb, 0, 1, LATER)).playIds).toEqual(['flex', 'horns', 'box']);
    expect(movePlay(pb, 0, 3, LATER)).toEqual({ ok: false, error: 'INVALID_INDEX' });
    expect(movePlay(pb, -1, 0, LATER)).toEqual({ ok: false, error: 'INVALID_INDEX' });
  });
});

describe('Règles 33 et 34 : systèmes et playbooks restent indépendants', () => {
  it('retirer un système du playbook ne touche que le playbook', () => {
    const pb = withPlays('horns', 'flex');
    expect(removePlay(pb, 'horns', LATER).playIds).toEqual(['flex']);
    expect(removePlay(pb, 'absent', LATER)).toBe(pb);
  });

  it('un système supprimé de la bibliothèque disparaît des playbooks', () => {
    const pb = withPlays('horns', 'flex', 'box');
    expect(prunePlays(pb, new Set(['horns', 'box'])).playIds).toEqual(['horns', 'box']);
    expect(prunePlays(pb, known)).toBe(pb);
  });
});

describe('Sérialisation et stockage des playbooks', () => {
  it('aller-retour JSON sans perte, refus des données invalides', () => {
    const pb = withPlays('horns', 'flex');
    expect(playbookFromJSON(playbookToJSON(pb))).toEqual({ ok: true, value: pb });
    expect(playbookFromJSON('{oups')).toEqual({ ok: false, error: 'INVALID_JSON' });
    expect(playbookFromJSON(JSON.stringify({ ...pb, schemaVersion: 2 }))).toEqual({
      ok: false,
      error: 'UNKNOWN_VERSION',
    });
    expect(playbookFromJSON(JSON.stringify({ ...pb, playIds: ['a', 'a'] }))).toEqual({
      ok: false,
      error: 'INVALID_PLAYBOOK',
    });
  });

  it('liste par date décroissante, ignore une entrée illisible, supprime sans toucher aux autres', () => {
    const storage = memoryStorage();
    const store = createPlaybookStore(storage);
    const a = withPlays('horns');
    const b = { ...withPlays('flex'), id: 'pb2', title: 'Sorties', updatedAt: LATER };
    store.save(a);
    store.save(b);
    storage.setItem(playbookKey('casse'), '{oups');
    expect(store.list().map((p) => p.id)).toEqual(['pb2', 'pb']);
    store.remove('pb2');
    expect(store.get('pb')).toEqual(a);
    expect(store.get('pb2')).toBeNull();
  });
});
