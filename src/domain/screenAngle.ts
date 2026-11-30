// Orientation de la barre d'un écran (règle 41) : angle en degrés par rapport à la
// perpendiculaire à la fin de la courbe, positif dans le sens des aiguilles d'une montre.
// Mesuré par rapport à la courbe, il reste juste en changeant de terrain.

/** Ramène un angle entre -89 et 90 degrés entiers : une barre tournée de 180° est la même. */
export function normalizeBarAngle(degrees: number): number {
  const turned = ((Math.round(degrees) % 180) + 180) % 180;
  return turned > 90 ? turned - 180 : turned;
}

/** Valeur acceptée à la lecture d'un fichier. */
export const isBarAngle = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v > -90 && v <= 90;
