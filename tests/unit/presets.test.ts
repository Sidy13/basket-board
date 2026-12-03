import { describe, expect, it } from 'vitest';
import {
  buildPresetPlays,
  findPreset,
  presetPlayIds,
  PRESET_PLAYBOOKS,
  type PresetPlaybook,
} from '../../src/content/presets';
import { clearBoard } from '../../src/domain/play';
import { passEndpoints, positionAt } from '../../src/domain/positions';
import { possessionIssues } from '../../src/domain/possession';
import { validatePlay } from '../../src/domain/rules';
import { fromJSON, toJSON } from '../../src/domain/serialization';
import { buildTimeline, DEFAULT_PLAYBACK_OPTIONS } from '../../src/domain/timeline';
import { normalizedToMeters } from '../../src/domain/court';
import { isPathAction, type Play, type Point, type Position } from '../../src/domain/types';
import { dist } from '../../src/rendering/geometry';
import { COURT_METERS } from '../../src/domain/court';
import { NOW } from './fixtures';

const NUMBER: Record<Position, number> = { G: 1, SG: 2, F: 3, PF: 4, C: 5 };
const CLEARANCE = 0.9;

const meters = (p: Point) => normalizedToMeters(p, 'half');

/** Distance d'un point à un segment, en mètres. */
function distToSegment(p: Point, a: Point, b: Point): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const len2 = abx * abx + aby * aby;
  const t =
    len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2));
  return dist(p, { x: a.x + t * abx, y: a.y + t * aby });
}

const distToPolyline = (p: Point, path: Point[]) =>
  Math.min(...path.slice(1).map((q, i) => distToSegment(p, path[i]!, q)));

/** Pour un joueur, sa position (en mètres) à la fin de l'étape `step`. */
function at(play: Play, id: string, step: number): Point {
  const pos = positionAt(play, id, step);
  if (!pos) throw new Error(`Position introuvable : ${id}`);
  return meters(pos);
}

describe.each(PRESET_PLAYBOOKS)('Playbook prêt à l’emploi « $title »', (preset: PresetPlaybook) => {
  const plays = buildPresetPlays(preset, NOW);
  const focusId = `o-${preset.focus}`;
  const label = `Déplacement du ${NUMBER[preset.focus]} :`;

  it('contient au moins huit systèmes, avec des id stables et un titre', () => {
    expect(plays.length).toBeGreaterThanOrEqual(8);
    expect(plays.map((p) => p.id)).toEqual(presetPlayIds(preset));
    expect(new Set(plays.map((p) => p.id)).size).toBe(plays.length);
    for (const p of plays) expect(p.title.trim()).not.toBe('');
    expect(preset.description.length).toBeGreaterThan(20);
  });

  it('chaque système respecte les règles métier (section 4) et sa possession est cohérente', () => {
    for (const p of plays) {
      expect(validatePlay(p), p.title).toEqual([]);
      expect(possessionIssues(p), p.title).toEqual([]);
    }
  });

  it('chaque système se rejoue en entier (règle 24 : aucune interruption)', () => {
    for (const p of plays) {
      const tl = buildTimeline(p, DEFAULT_PLAYBACK_OPTIONS);
      expect(tl.issue, p.title).toBeNull();
      expect(tl.duration, p.title).toBeGreaterThan(0);
    }
  });

  it('place cinq attaquants et cinq défenseurs, le poste étudié bouge sans dribbler', () => {
    for (const p of plays) {
      expect(p.players.filter((x) => x.teamId === 'offense')).toHaveLength(5);
      expect(p.players.filter((x) => x.teamId === 'defense')).toHaveLength(5);
      expect(
        p.actions.some((a) => a.playerId === focusId && a.type !== 'pass'),
        p.title,
      ).toBe(true);
      const dribbles = p.actions.filter((a) => a.playerId === focusId && a.type === 'dribble');
      expect(dribbles, p.title).toEqual([]);
      expect(p.initialBallHolderId).not.toBeNull();
    }
  });

  it('le titre porte le numéro du système, et le dernier est « n/n »', () => {
    plays.forEach((p, i) => {
      expect(p.title, p.title).toContain(`${i + 1}/${plays.length}`);
    });
  });

  it('aucun jeton ne chevauche un autre au départ ni à la fin d’une étape (lisibilité)', () => {
    for (const p of plays) {
      const last = Math.max(0, ...p.actions.map((a) => a.step));
      for (let step = 0; step <= last; step++) {
        const pts = p.players.map((x) => ({
          id: x.id,
          ...(step === 0 ? meters(x.start) : at(p, x.id, step)),
        }));
        for (let i = 0; i < pts.length; i++) {
          for (let j = i + 1; j < pts.length; j++) {
            expect(
              dist(pts[i]!, pts[j]!),
              `${p.title}, étape ${step} : ${pts[i]!.id} / ${pts[j]!.id}`,
            ).toBeGreaterThan(step === 0 ? 1.1 : 0.9);
          }
        }
      }
    }
  });

  it('les jetons restent sur le terrain', () => {
    const { w, h } = COURT_METERS.half;
    for (const p of plays) {
      for (const pl of p.players) {
        const m = meters(pl.start);
        expect(m.x, `${p.title} ${pl.id}`).toBeGreaterThan(0.5);
        expect(m.x, `${p.title} ${pl.id}`).toBeLessThan(w - 0.5);
        expect(m.y, `${p.title} ${pl.id}`).toBeGreaterThan(0.5);
        expect(m.y, `${p.title} ${pl.id}`).toBeLessThan(h);
      }
    }
  });

  it('une passe ne traverse pas un autre joueur, et une course ne frôle pas un joueur immobile', () => {
    for (const p of plays) {
      for (const a of p.actions) {
        if (a.type === 'pass') {
          const ends = passEndpoints(p, a);
          expect(ends, p.title).not.toBeNull();
          const from = meters(ends!.from);
          const to = meters(ends!.to);
          for (const pl of p.players) {
            if (pl.id === a.playerId || pl.id === a.toPlayerId) continue;
            expect(
              distToSegment(at(p, pl.id, a.step), from, to),
              `${p.title}, passe étape ${a.step} près de ${pl.id}`,
            ).toBeGreaterThanOrEqual(CLEARANCE);
          }
        } else if (a.type !== 'shot') {
          const path = a.path.map(meters);
          const movers = new Set(
            p.actions.filter((x) => x.step === a.step && isPathAction(x)).map((x) => x.playerId),
          );
          for (const pl of p.players) {
            if (movers.has(pl.id)) continue;
            if (a.type === 'screen' && pl.id === a.targetPlayerId) continue;
            expect(
              distToPolyline(at(p, pl.id, a.step), path),
              `${p.title}, ${a.playerId} étape ${a.step} près de ${pl.id}`,
            ).toBeGreaterThanOrEqual(CLEARANCE);
          }
        }
      }
    }
  });

  it('chaque système a une explication écrite qui survit à un export puis à un import', () => {
    for (const p of plays) {
      expect(p.notes, p.title).toMatch(/Situation :/);
      expect(p.notes, p.title).toMatch(/Lecture :/);
      expect(p.notes, p.title).toContain(label);
      expect(p.notes, p.title).toMatch(/À éviter :/);
      const back = fromJSON(toJSON(p));
      expect(back.ok).toBe(true);
      if (back.ok) {
        expect(back.value.notes).toBe(p.notes);
        expect(toJSON(back.value)).toBe(toJSON(p));
      }
    }
  });

  it('les textes n’utilisent pas de tiret cadratin', () => {
    expect(`${preset.title}${preset.description}`).not.toMatch(/[–—]/);
    for (const p of plays) expect(`${p.title}${p.notes}`).not.toMatch(/[–—]/);
  });
});

describe('Playbooks prêts à l’emploi : le catalogue', () => {
  it('propose un playbook par poste, avec des identifiants distincts', () => {
    expect(PRESET_PLAYBOOKS.map((p) => p.focus).sort()).toEqual(['C', 'F', 'G', 'PF', 'SG']);
    expect(new Set(PRESET_PLAYBOOKS.map((p) => p.slug)).size).toBe(PRESET_PLAYBOOKS.length);
    const ids = PRESET_PLAYBOOKS.flatMap(presetPlayIds);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('Notes d’un système (règle 40)', () => {
  const plays = buildPresetPlays(PRESET_PLAYBOOKS[0]!, NOW);

  it('effacer le tableau efface aussi les notes, qui ne comptent pas dans le contenu tactique', () => {
    const p = plays[0]!;
    expect(clearBoard(p).notes).toBeUndefined();
    const withoutNotes = { ...p };
    delete withoutNotes.notes;
    expect(fromJSON(toJSON(withoutNotes)).ok).toBe(true);
  });

  it('refuse des notes qui ne sont pas du texte', () => {
    const raw = JSON.parse(toJSON(plays[0]!)) as Record<string, unknown>;
    raw.notes = 42;
    expect(fromJSON(JSON.stringify(raw))).toEqual({ ok: false, error: 'INVALID_PLAY' });
  });
});

describe('Installation d’un playbook prêt à l’emploi (règles 38 et 39)', () => {
  it('crée les systèmes et le playbook, sans réécrire un système déjà modifié, ni réinstaller', async () => {
    const { installPreset } = await import('../../src/store/presetCommands');
    const { library, playbookStore, useLibraryStore } =
      await import('../../src/store/libraryStore');
    const preset = findPreset('pf-offball')!;
    const plays = buildPresetPlays(preset, NOW);
    const ids = presetPlayIds(preset);

    // Un système déjà présent (modifié par le coach) n'est pas écrasé.
    library.save({ ...plays[0]!, title: 'Ma version' });
    installPreset(preset.slug);
    expect(library.list().filter((i) => ids.includes(i.id))).toHaveLength(ids.length);
    const kept = library.get(ids[0]!);
    expect(kept.ok && kept.value.title).toBe('Ma version');
    const pb = playbookStore.get(`preset-${preset.slug}`);
    expect(pb?.playIds).toEqual(ids);
    expect(useLibraryStore.getState().editingPlaybookId).toBe(pb?.id);

    // Règle 39 : le playbook existe déjà, rien ne change.
    const before = playbookStore.get(pb!.id)!.updatedAt;
    installPreset(preset.slug);
    expect(playbookStore.get(pb!.id)!.updatedAt).toBe(before);
    expect(playbookStore.list()).toHaveLength(1);
  });
});
