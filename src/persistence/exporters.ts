// Exports de l'ardoise : JSON (import / export) et image PNG.
import { fromJSON, toJSON, type ParseResult } from '../domain/serialization';
import type { Play } from '../domain/types';

/** Nom de fichier lisible à partir du titre (accents retirés). */
export function fileName(title: string, ext: string): string {
  const base = title
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return `${base || 'systeme'}.${ext}`;
}

/**
 * Nom du fichier vidéo : « titre_with_curves.mp4 » avec les courbes, « titre_without_curves.mp4 »
 * sans, pour distinguer les deux exports d'un même système.
 */
export function videoFileName(title: string, ext: string, showCurves: boolean): string {
  const base = fileName(title, ext).slice(0, -(ext.length + 1));
  return `${base}_${showCurves ? 'with' : 'without'}_curves.${ext}`;
}

export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportJson(play: Play): void {
  download(new Blob([toJSON(play)], { type: 'application/json' }), fileName(play.title, 'json'));
}

export async function readJsonFile(file: File): Promise<ParseResult> {
  return fromJSON(await file.text());
}

/** Propriétés de style recopiées dans l'image (les classes CSS ne la suivent pas). */
const STYLE_PROPS = [
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-dasharray',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-opacity',
  'opacity',
  'display',
  'visibility',
  'font-family',
  'font-size',
  'font-weight',
  'text-anchor',
  'dominant-baseline',
] as const;

/** Pixels par mètre de l'image exportée. */
const PX_PER_METER = 64;

/**
 * Copie autonome du SVG du plateau : styles calculés recopiés en ligne, animations retirées.
 * Renvoie le texte SVG et ses dimensions en pixels.
 */
export function standaloneSvg(svg: SVGSVGElement): { text: string; width: number; height: number } {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const source = [svg, ...svg.querySelectorAll('*')];
  const target = [clone, ...clone.querySelectorAll('*')];
  source.forEach((el, i) => {
    const copy = target[i];
    if (!copy) return;
    const computed = getComputedStyle(el);
    const style = STYLE_PROPS.map((p) => `${p}:${computed.getPropertyValue(p)}`).join(';');
    copy.setAttribute('style', style);
    copy.removeAttribute('class');
  });
  const vb = svg.viewBox.baseVal;
  const width = Math.round(vb.width * PX_PER_METER);
  const height = Math.round(vb.height * PX_PER_METER);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  return { text: new XMLSerializer().serializeToString(clone), width, height };
}

export async function exportPng(
  svg: SVGSVGElement,
  title: string,
  background: string,
): Promise<void> {
  const { text, width, height } = standaloneSvg(svg);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(image, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Export PNG impossible');
  download(blob, fileName(title, 'png'));
}
