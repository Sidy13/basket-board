import { describe, expect, it } from 'vitest';
import { createHistory, push, redo, undo } from '../../src/store/history';

describe('Historique undo / redo', () => {
  it('annule puis rétablit', () => {
    let h = createHistory('a');
    h = push(h, 'b');
    h = push(h, 'c');
    h = undo(h);
    expect(h.present).toBe('b');
    h = undo(h);
    expect(h.present).toBe('a');
    expect(undo(h)).toBe(h);
    h = redo(h);
    expect(h.present).toBe('b');
  });

  it('une nouvelle action efface le futur', () => {
    let h = push(push(createHistory('a'), 'b'), 'c');
    h = push(undo(h), 'x');
    expect(h.future).toEqual([]);
    expect(redo(h)).toBe(h);
    expect(h.past).toEqual(['a', 'b']);
  });

  it("n'empile pas un état identique", () => {
    const h = createHistory({ v: 1 });
    expect(push(h, h.present)).toBe(h);
  });

  it('limite la profondeur', () => {
    let h = createHistory(0);
    for (let i = 1; i <= 150; i++) h = push(h, i, 100);
    expect(h.past).toHaveLength(100);
    expect(h.past[0]).toBe(50);
  });
});
