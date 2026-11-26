// Géométrie FIBA d'une moitié de terrain, en mètres (CLAUDE.md 7.1).
// Repère local : u = largeur (0..15), v = profondeur depuis la ligne de fond (0..14).

export const FIBA = {
  width: 15,
  halfLength: 14,
  basketFromBaseline: 1.575,
  rimRadius: 0.225,
  backboardFromBaseline: 1.2,
  backboardWidth: 1.8,
  laneWidth: 4.9,
  freeThrowFromBaseline: 5.8,
  freeThrowRadius: 1.8,
  threePointRadius: 6.75,
  threePointCornerFromSideline: 0.9,
  noChargeRadius: 1.25,
  centerCircleRadius: 1.8,
} as const;

const f = (n: number) => Number(n.toFixed(3));

/** Chemins SVG (attribut d) d'une moitié de terrain, panier en v = 0. */
export function halfCourtPaths(): string[] {
  const cx = FIBA.width / 2;
  const by = FIBA.basketFromBaseline;
  const laneL = cx - FIBA.laneWidth / 2;
  const laneR = cx + FIBA.laneWidth / 2;
  const ft = FIBA.freeThrowFromBaseline;
  const r3 = FIBA.threePointRadius;
  const cornerL = FIBA.threePointCornerFromSideline;
  const cornerR = FIBA.width - cornerL;
  const dx = cx - cornerL;
  const cornerY = by + Math.sqrt(r3 * r3 - dx * dx);
  const ftr = FIBA.freeThrowRadius;
  const nc = FIBA.noChargeRadius;
  const bb = FIBA.backboardFromBaseline;
  const hl = FIBA.halfLength;
  const cc = FIBA.centerCircleRadius;

  return [
    // Raquette
    `M ${f(laneL)} 0 V ${ft} H ${f(laneR)} V 0`,
    // Cercle de lancer franc (moitié extérieure pleine)
    `M ${f(cx - ftr)} ${ft} A ${ftr} ${ftr} 0 0 0 ${f(cx + ftr)} ${ft}`,
    // Ligne à 3 points : corners + arc
    `M ${cornerL} 0 V ${f(cornerY)} A ${r3} ${r3} 0 0 0 ${f(cornerR)} ${f(cornerY)} V 0`,
    // Zone de non-charge
    `M ${f(cx - nc)} ${f(bb)} V ${f(by)} A ${nc} ${nc} 0 0 0 ${f(cx + nc)} ${f(by)} V ${f(bb)}`,
    // Planche
    `M ${f(cx - FIBA.backboardWidth / 2)} ${bb} H ${f(cx + FIBA.backboardWidth / 2)}`,
    // Cercle central (moitié de ce côté)
    `M ${f(cx - cc)} ${hl} A ${cc} ${cc} 0 0 1 ${f(cx + cc)} ${hl}`,
  ];
}

export function freeThrowDashedArc(): string {
  const cx = FIBA.width / 2;
  const r = FIBA.freeThrowRadius;
  const ft = FIBA.freeThrowFromBaseline;
  return `M ${f(cx - r)} ${ft} A ${r} ${r} 0 0 1 ${f(cx + r)} ${ft}`;
}

/**
 * Transformations SVG pour poser une moitié (repère u, v) dans le terrain affiché.
 * Terrain complet horizontal : moitié gauche (u, v) -> (v, 15 - u), moitié droite -> (28 - v, u).
 */
export const HALF_TRANSFORMS = {
  half: [''],
  full: ['matrix(0,-1,1,0,0,15)', 'matrix(0,1,-1,0,28,0)'],
} as const;
