// Accès au SVG du plateau depuis l'extérieur (glisser-déposer depuis la palette).
import type { Point } from '../domain/types';

type ClientToNormalized = (clientX: number, clientY: number) => Point | null;

let handler: ClientToNormalized | null = null;

export function registerBoard(fn: ClientToNormalized | null): void {
  handler = fn;
}

let svgElement: SVGSVGElement | null = null;

/** SVG du plateau (export PNG). */
export function registerBoardSvg(svg: SVGSVGElement | null): void {
  svgElement = svg;
}

export function boardSvg(): SVGSVGElement | null {
  return svgElement;
}

/** Point normalisé sous le pointeur, ou null si le plateau n'est pas monté. */
export function clientToNormalized(clientX: number, clientY: number): Point | null {
  return handler ? handler(clientX, clientY) : null;
}
