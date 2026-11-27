import { describe, expect, it } from 'vitest';
import { POSITIONS } from '../../src/domain/types';
import { loadPrefs, savePrefs } from '../../src/persistence/draft';
import { PREFS_KEY, memoryStorage } from '../../src/persistence/localStorage';
import { isTokenStyle, positionNumber, tokenText } from '../../src/rendering/tokenText';

describe('Affichage des joueurs : postes, numéros ou croix (décision 2)', () => {
  it('les numéros suivent la correspondance des postes (G = 1 … C = 5)', () => {
    expect(POSITIONS.map(positionNumber)).toEqual([1, 2, 3, 4, 5]);
    expect(POSITIONS.map((p) => tokenText(p, 'numbers'))).toEqual(['1', '2', '3', '4', '5']);
  });

  it('postes : initiales ; croix : aucun texte', () => {
    expect(POSITIONS.map((p) => tokenText(p, 'labels'))).toEqual(['G', 'SG', 'F', 'PF', 'C']);
    expect(tokenText('PF', 'crosses')).toBe('');
  });

  it('le choix « numéros » est mémorisé, une valeur inconnue est ignorée', () => {
    const storage = memoryStorage();
    savePrefs(storage, { tokenStyle: 'numbers' });
    expect(loadPrefs(storage)).toEqual({ tokenStyle: 'numbers' });
    storage.setItem(PREFS_KEY, JSON.stringify({ tokenStyle: 'emojis' }));
    expect(loadPrefs(storage)).toEqual({});
    expect(isTokenStyle('crosses')).toBe(true);
    expect(isTokenStyle('emojis')).toBe(false);
  });
});
