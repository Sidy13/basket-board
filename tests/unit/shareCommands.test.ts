import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPlayer } from '../../src/domain/play';
import type { Play } from '../../src/domain/types';
import { encodeShare } from '../../src/persistence/share';
import { isDirty, library, useLibraryStore } from '../../src/store/libraryStore';
import { usePlayStore } from '../../src/store/playStore';
import { openSharedLink } from '../../src/store/shareCommands';
import { useUiStore } from '../../src/store/uiStore';
import { emptyPlay, player } from './fixtures';

function shared(): Play {
  const r = addPlayer(
    { ...emptyPlay(), id: 'from-coach', title: 'Horns' },
    player('g', 'offense', 'G'),
  );
  if (!r.ok) throw new Error(r.error);
  return r.value;
}

/** Adresse du navigateur simulée (environnement de test sans DOM). */
function stubLocation(hash: string) {
  const location = { hash, pathname: '/app/', search: '' };
  const replaceState = vi.fn((_state: unknown, _title: string, url: string) => {
    location.hash = url.includes('#') ? url.slice(url.indexOf('#')) : '';
  });
  vi.stubGlobal('window', { location, history: { state: null, replaceState } });
  return { location, replaceState };
}

describe('Ouvrir un lien de partage (règles 36 et 37)', () => {
  beforeEach(() => {
    usePlayStore.getState().load(emptyPlay());
    useLibraryStore.setState({ openId: null, baseline: null });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('charge le système comme brouillon non enregistré, sans écrire dans la bibliothèque', async () => {
    const play = shared();
    const before = library.list().length;
    const { location, replaceState } = stubLocation(`#${await encodeShare(play)}`);
    expect(await openSharedLink()).toBe(true);
    expect(usePlayStore.getState().play).toEqual(play);
    expect(useLibraryStore.getState().openId).toBeNull();
    expect(isDirty(usePlayStore.getState().play, useLibraryStore.getState().baseline)).toBe(true);
    expect(library.list()).toHaveLength(before);
    // Le lien est consommé : un rechargement ne le rouvre pas.
    expect(replaceState).toHaveBeenCalledWith(null, '', '/app/');
    expect(location.hash).toBe('');
  });

  it("un lien abîmé est signalé et laisse l'ardoise intacte", async () => {
    const current = usePlayStore.getState().play;
    stubLocation('#play=z.abc');
    expect(await openSharedLink()).toBe(false);
    expect(usePlayStore.getState().play).toBe(current);
    expect(useUiStore.getState().message?.key).toBe('share.error.INVALID_LINK');
  });

  it("une adresse sans lien de partage n'a aucun effet", async () => {
    const { replaceState } = stubLocation('#autre');
    expect(await openSharedLink()).toBe(false);
    expect(replaceState).not.toHaveBeenCalled();
  });
});
