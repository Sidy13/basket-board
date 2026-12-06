// Placement d'une bulle d'aide à côté d'un élément (tutoriel). Pur : des rectangles en entrée,
// une position en sortie, sans toucher au DOM.

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

/**
 * Côté de l'élément où se pose la bulle ; « center » : pas d'élément, ou aucune place à côté ;
 * « inside » : posée dans l'élément, sans pointe (voir dockBubble).
 */
export type BubbleSide = 'bottom' | 'top' | 'right' | 'left' | 'center' | 'inside';

export interface BubblePlacement {
  x: number;
  y: number;
  side: BubbleSide;
  /** Position de la pointe le long du bord de la bulle (px depuis son coin haut gauche ou gauche). */
  arrow: number;
}

type EdgeSide = 'bottom' | 'top' | 'right' | 'left';
const ORDER: EdgeSide[] = ['bottom', 'top', 'right', 'left'];
/** Marge minimale entre la pointe et le coin de la bulle. */
const ARROW_INSET = 18;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/**
 * Pose la bulle du côté de l'élément où elle tient entièrement, dans l'ordre bas, haut, droite,
 * gauche. Elle reste dans l'écran, et la pointe vise le centre de l'élément. Sans élément (ou si
 * rien ne tient) elle est centrée dans l'écran, sans pointe.
 */
export function placeBubble(
  target: Box | null,
  bubble: Size,
  viewport: Size,
  gap = 14,
  margin = 10,
): BubblePlacement {
  const center: BubblePlacement = {
    x: Math.round((viewport.width - bubble.width) / 2),
    y: Math.round((viewport.height - bubble.height) / 2),
    side: 'center',
    arrow: 0,
  };
  if (!target) return center;

  const maxX = viewport.width - margin - bubble.width;
  const maxY = viewport.height - margin - bubble.height;
  const cx = target.x + target.width / 2;
  const cy = target.y + target.height / 2;
  const room = {
    bottom: viewport.height - margin - (target.y + target.height + gap),
    top: target.y - gap - margin,
    right: viewport.width - margin - (target.x + target.width + gap),
    left: target.x - gap - margin,
  };
  const fits = (side: EdgeSide) =>
    side === 'bottom' || side === 'top' ? room[side] >= bubble.height : room[side] >= bubble.width;

  const side = ORDER.find(fits);
  if (!side) return center;

  if (side === 'bottom' || side === 'top') {
    const x = clamp(Math.round(cx - bubble.width / 2), margin, Math.max(margin, maxX));
    const y = side === 'bottom' ? target.y + target.height + gap : target.y - gap - bubble.height;
    return {
      x,
      y: Math.round(y),
      side,
      arrow: clamp(cx - x, ARROW_INSET, bubble.width - ARROW_INSET),
    };
  }
  const y = clamp(Math.round(cy - bubble.height / 2), margin, Math.max(margin, maxY));
  const x = side === 'right' ? target.x + target.width + gap : target.x - gap - bubble.width;
  return {
    x: Math.round(x),
    y,
    side,
    arrow: clamp(cy - y, ARROW_INSET, bubble.height - ARROW_INSET),
  };
}

/**
 * Bulle posée **dans** un grand élément (le terrain), sans pointe : dans son coin haut gauche, ou
 * bas gauche au-dessus de `above` (la barre de lecture). Elle laisse voir le reste pendant que
 * le coach essaie.
 */
export function dockBubble(
  target: Box,
  bubble: Size,
  viewport: Size,
  above: Box | null,
  margin = 12,
  corner: 'top-left' | 'bottom-left' = 'bottom-left',
): BubblePlacement {
  const x = clamp(
    target.x + margin,
    margin,
    Math.max(margin, viewport.width - margin - bubble.width),
  );
  const bottom = above ? above.y : target.y + target.height;
  const wanted = corner === 'top-left' ? target.y + margin : bottom - margin - bubble.height;
  const y = clamp(wanted, margin, Math.max(margin, viewport.height - margin - bubble.height));
  return { x: Math.round(x), y: Math.round(y), side: 'inside', arrow: 0 };
}

const touches = (a: Box, b: Box) =>
  a.x <= b.x + b.width && b.x <= a.x + a.width && a.y <= b.y + b.height && b.y <= a.y + a.height;

/**
 * Réunit les rectangles qui se touchent : le voile est découpé avec la règle « pair-impair »,
 * où deux trous qui se recouvrent se reboucheraient.
 */
export function mergeBoxes(boxes: Box[]): Box[] {
  const out = [...boxes];
  for (let i = 0; i < out.length; i++) {
    for (let j = i + 1; j < out.length; j++) {
      if (!touches(out[i]!, out[j]!)) continue;
      const a = out[i]!;
      const b = out[j]!;
      const x = Math.min(a.x, b.x);
      const y = Math.min(a.y, b.y);
      out[i] = {
        x,
        y,
        width: Math.max(a.x + a.width, b.x + b.width) - x,
        height: Math.max(a.y + a.height, b.y + b.height) - y,
      };
      out.splice(j, 1);
      i = -1; // on repart : la réunion peut en toucher d'autres
      break;
    }
  }
  return out;
}
