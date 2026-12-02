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

// --- Fichier playbook (règles 42 à 44) ---------------------------------------------------
import {
  isPlaybookFile,
  planImport,
  playbookBundleFromObject,
  playbookBundleToJSON,
} from '../../src/domain/playbook';
import { parseImportFile } from '../../src/persistence/importFile';
import { addAction, addPlayer, setBallHolder } from '../../src/domain/play';
import { toJSON } from '../../src/domain/serialization';
import type { Play } from '../../src/domain/types';
import { emptyPlay, player } from './fixtures';

function system(id: string, title: string, endY = 0.5): Play {
  let play: Play = { ...emptyPlay(), id, title };
  const add = (r: ReturnType<typeof addPlayer>) => {
    if (!r.ok) throw new Error(r.error);
    play = r.value;
  };
  add(addPlayer(play, player(`${id}-g`, 'offense', 'G', { x: 0.5, y: 0.8 })));
  add(setBallHolder(play, `${id}-g`));
  add(
    addAction(play, {
      id: `${id}-a`,
      type: 'move',
      playerId: `${id}-g`,
      step: 1,
      path: [
        { x: 0.5, y: 0.8 },
        { x: 0.6, y: endY },
      ],
    }),
  );
  return play;
}

describe('Règle 42 : un fichier playbook contient le titre et tous ses systèmes, dans l’ordre', () => {
  const plays = [system('a', 'Horns'), system('b', 'Flex')];

  it('se relit à l’identique, systèmes dans le même ordre', () => {
    const json = playbookBundleToJSON('Attaque U15', plays);
    const r = playbookBundleFromObject(JSON.parse(json));
    expect(r).toEqual({ ok: true, value: { title: 'Attaque U15', plays } });
    expect(JSON.parse(json).plays.map((p: Play) => p.id)).toEqual(['a', 'b']);
  });

  it('chaque système est écrit sous sa forme canonique (octet pour octet)', () => {
    const json = playbookBundleToJSON('X', plays);
    expect(json).toContain(toJSON(plays[0]!));
    expect(json).toContain(toJSON(plays[1]!));
  });

  it('se distingue d’un système', () => {
    expect(isPlaybookFile(JSON.parse(playbookBundleToJSON('X', plays)))).toBe(true);
    expect(isPlaybookFile(JSON.parse(toJSON(plays[0]!)))).toBe(false);
    expect(isPlaybookFile(null)).toBe(false);
  });

  it('refuse tout le fichier si un système est invalide, sans rien importer', () => {
    const raw = JSON.parse(playbookBundleToJSON('X', plays));
    raw.plays[1].players = 'oups';
    expect(playbookBundleFromObject(raw)).toEqual({ ok: false, error: 'INVALID_PLAY' });
    raw.plays[1] = { ...raw.plays[0], schemaVersion: 9 };
    expect(playbookBundleFromObject(raw)).toEqual({ ok: false, error: 'UNKNOWN_VERSION' });
  });

  it('refuse un titre vide, des systèmes en double ou une version inconnue', () => {
    const base = JSON.parse(playbookBundleToJSON('X', plays));
    expect(playbookBundleFromObject({ ...base, title: '  ' })).toEqual({
      ok: false,
      error: 'INVALID_PLAYBOOK',
    });
    expect(playbookBundleFromObject({ ...base, plays: [base.plays[0], base.plays[0]] })).toEqual({
      ok: false,
      error: 'INVALID_PLAYBOOK',
    });
    expect(playbookBundleFromObject({ ...base, schemaVersion: 2 })).toEqual({
      ok: false,
      error: 'UNKNOWN_VERSION',
    });
    expect(playbookBundleFromObject({ ...base, plays: 'non' })).toEqual({
      ok: false,
      error: 'INVALID_PLAYBOOK',
    });
  });
});

describe('Règle 43 : importer n’écrase jamais un système existant', () => {
  const ids = ['n1', 'n2', 'n3'];
  const fresh = () => {
    const queue = [...ids];
    return () => queue.shift()!;
  };

  it('un id libre est ajouté tel quel', () => {
    const plan = planImport([system('a', 'Horns')], new Map(), fresh());
    expect(plan.playIds).toEqual(['a']);
    expect(plan.toSave.map((p) => p.id)).toEqual(['a']);
  });

  it('un système identique déjà présent est réutilisé, sans écriture', () => {
    const horns = system('a', 'Horns');
    const plan = planImport([horns, system('b', 'Flex')], new Map([['a', horns]]), fresh());
    expect(plan.playIds).toEqual(['a', 'b']);
    expect(plan.toSave.map((p) => p.id)).toEqual(['b']);
  });

  it('un même id avec un contenu différent reçoit un nouvel id, l’existant reste intact', () => {
    const mine = system('a', 'Horns', 0.5);
    const theirs = { ...system('a', 'Horns', 0.3) };
    const plan = planImport([theirs], new Map([['a', mine]]), fresh());
    expect(plan.playIds).toEqual(['n1']);
    expect(plan.toSave).toHaveLength(1);
    expect(plan.toSave[0]).toMatchObject({ id: 'n1', title: 'Horns' });
  });

  it('un nouvel id déjà pris est écarté', () => {
    const mine = system('a', 'Horns', 0.5);
    const taken = system('n1', 'Autre');
    const plan = planImport(
      [system('a', 'Horns', 0.3)],
      new Map([
        ['a', mine],
        ['n1', taken],
      ]),
      fresh(),
    );
    expect(plan.playIds).toEqual(['n2']);
  });
});

describe('Import d’un fichier : système ou playbook (règles 36, 42 et 44)', () => {
  it('reconnaît un playbook et un système', () => {
    const plays = [system('a', 'Horns')];
    const pb = parseImportFile(playbookBundleToJSON('U15', plays));
    expect(pb).toEqual({ ok: true, kind: 'playbook', bundle: { title: 'U15', plays } });
    expect(parseImportFile(toJSON(plays[0]!))).toEqual({
      ok: true,
      kind: 'play',
      play: plays[0],
    });
  });

  it('signale un fichier illisible, d’une version inconnue ou invalide', () => {
    expect(parseImportFile('{pas du json')).toEqual({ ok: false, error: 'INVALID_JSON' });
    expect(parseImportFile('{"schemaVersion":9}')).toEqual({ ok: false, error: 'UNKNOWN_VERSION' });
    expect(parseImportFile('[1,2]')).toEqual({ ok: false, error: 'INVALID_PLAY' });
    expect(parseImportFile('{"format":"basket-board-playbook","schemaVersion":1}')).toEqual({
      ok: false,
      error: 'INVALID_PLAYBOOK',
    });
  });
});
