import { describe, expect, it } from 'vitest';
import { dockBubble, mergeBoxes, placeBubble } from '../../src/rendering/bubble';

const view = { width: 1000, height: 700 };
const bubble = { width: 300, height: 140 };

describe('placeBubble (tutoriel)', () => {
  it('sans élément : centrée, sans pointe', () => {
    expect(placeBubble(null, bubble, view)).toEqual({ x: 350, y: 280, side: 'center', arrow: 0 });
  });

  it('sous un bouton du haut, la pointe vise son centre', () => {
    const save = { x: 400, y: 10, width: 100, height: 30 };
    const p = placeBubble(save, bubble, view);
    expect(p.side).toBe('bottom');
    expect(p.y).toBe(54);
    // Centre du bouton : 450 ; la bulle commence à 300, la pointe est à 150 de son bord.
    expect(p.x + p.arrow).toBe(450);
  });

  it('reste dans l’écran et garde la pointe sur l’élément près d’un bord', () => {
    const help = { x: 960, y: 10, width: 30, height: 30 };
    const p = placeBubble(help, bubble, view);
    expect(p.x + bubble.width).toBeLessThanOrEqual(view.width - 10);
    expect(p.arrow).toBeGreaterThanOrEqual(18);
    expect(p.arrow).toBeLessThanOrEqual(bubble.width - 18);
    expect(p.x + p.arrow).toBeGreaterThan(960);
  });

  it('au-dessus d’un élément du bas quand il n’y a pas de place dessous', () => {
    const bar = { x: 200, y: 640, width: 600, height: 50 };
    const p = placeBubble(bar, bubble, view);
    expect(p.side).toBe('top');
    expect(p.y + bubble.height).toBe(640 - 14);
  });

  it('à droite d’une colonne haute à gauche, à gauche d’une colonne à droite', () => {
    const left = { x: 0, y: 60, width: 204, height: 620 };
    const right = { x: 782, y: 60, width: 218, height: 620 };
    expect(placeBubble(left, bubble, view).side).toBe('right');
    expect(placeBubble(left, bubble, view).x).toBe(218);
    expect(placeBubble(right, bubble, view).side).toBe('left');
    expect(placeBubble(right, bubble, view).x + bubble.width).toBe(782 - 14);
  });

  it('centrée quand l’élément occupe tout l’écran', () => {
    const all = { x: 0, y: 0, width: 1000, height: 700 };
    expect(placeBubble(all, bubble, view).side).toBe('center');
  });
});

describe('dockBubble (tutoriel, lecture)', () => {
  const board = { x: 210, y: 100, width: 590, height: 600 };
  const bar = { x: 210, y: 650, width: 590, height: 50 };

  it('se pose dans le coin bas gauche du terrain, au-dessus de la barre de lecture', () => {
    const p = dockBubble(board, bubble, view, bar);
    expect(p.side).toBe('inside');
    expect(p.x).toBe(222);
    expect(p.y + bubble.height).toBe(650 - 12);
  });

  it('reste dans l’écran, même si le terrain dépasse', () => {
    const p = dockBubble({ x: 800, y: 0, width: 400, height: 900 }, bubble, view, null);
    expect(p.x + bubble.width).toBeLessThanOrEqual(view.width - 12);
    expect(p.y).toBeGreaterThanOrEqual(12);
    expect(p.y + bubble.height).toBeLessThanOrEqual(view.height - 12);
  });

  it('peut aussi se poser dans le coin haut gauche', () => {
    const p = dockBubble(board, bubble, view, null, 12, 'top-left');
    expect(p).toMatchObject({ x: 222, y: 112, side: 'inside' });
  });
});

describe('mergeBoxes (zones éclairées du tutoriel)', () => {
  it('réunit les rectangles qui se touchent ou se recouvrent', () => {
    const a = { x: 0, y: 0, width: 100, height: 100 };
    const b = { x: 90, y: 20, width: 100, height: 50 };
    expect(mergeBoxes([a, b])).toEqual([{ x: 0, y: 0, width: 190, height: 100 }]);
  });

  it('laisse à part les rectangles éloignés', () => {
    const a = { x: 0, y: 0, width: 50, height: 50 };
    const b = { x: 200, y: 0, width: 50, height: 50 };
    expect(mergeBoxes([a, b])).toEqual([a, b]);
  });

  it('réunit en chaîne : A touche B, B touche C', () => {
    const a = { x: 0, y: 0, width: 50, height: 50 };
    const b = { x: 40, y: 0, width: 50, height: 50 };
    const c = { x: 80, y: 0, width: 50, height: 50 };
    expect(mergeBoxes([a, c, b])).toEqual([{ x: 0, y: 0, width: 130, height: 50 }]);
  });
});
