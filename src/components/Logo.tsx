// Logo de l'application : un ballon tracé à la craie, à main levée (trait irrégulier, double
// passage). Il ne contient pas le nom : le nom, quand il apparaît, est écrit à côté en texte.
// Même dessin que public/icons/icon.svg. Décoratif : le titre voisin porte le sens.
const OUTLINE =
  'M54.3 32.0 L54.5 34.3 L54.2 36.6 L53.6 38.8 L52.6 40.9 L51.5 42.8 L50.2 44.7 L48.8 46.5 L47.3 48.1 L45.6 49.6 L43.7 50.8 L41.6 51.7 L39.5 52.4 L37.3 52.7 L35.1 53.0 L33.0 53.2 L30.8 53.3 L28.6 53.4 L26.4 53.2 L24.2 52.8 L22.1 52.0 L20.1 50.8 L18.3 49.5 L16.6 48.0 L15.0 46.4 L13.5 44.7 L12.2 42.8 L11.1 40.8 L10.4 38.6 L10.1 36.3 L10.1 34.1 L10.3 31.8 L10.7 29.7 L11.2 27.5 L11.6 25.4 L12.3 23.3 L13.1 21.3 L14.2 19.4 L15.6 17.6 L17.1 16.1 L18.8 14.7 L20.6 13.3 L22.5 12.1 L24.5 11.0 L26.6 10.0 L28.8 9.4 L31.1 9.2 L33.4 9.4 L35.6 10.0 L37.8 10.7 L39.8 11.6 L41.8 12.6 L43.7 13.7 L45.5 14.9 L47.2 16.4 L48.7 18.1 L49.9 19.9 L50.9 21.9 L51.7 23.9 L52.5 25.9 L53.3 27.9';
const SECOND_PASS =
  'M49.8 43.2 L48.9 44.0 L47.9 44.7 L46.9 45.3 L45.9 45.9 L44.9 46.5 L44.0 47.2 L43.1 47.8 L42.2 48.6 L41.3 49.4 L40.4 50.2 L39.5 51.0 L38.5 51.8 L37.3 52.4 L36.2 52.9 L34.9 53.3 L33.7 53.5 L32.4 53.5 L31.1 53.4 L29.9 53.2 L28.7 52.9 L27.4 52.6 L26.2 52.2 L25.0 51.9 L23.8 51.5 L22.6 51.1 L21.4 50.6 L20.3 50.1 L19.2 49.3 L18.2 48.5 L17.4 47.5 L16.6 46.4 L16.1 45.3 L15.6 44.1 L15.3 42.8 L15.0 41.6 L14.8 40.4 L14.5 39.3 L14.2 38.2 L13.9 37.1 L13.5 36.0 L13.0 35.0 L12.6 33.9 L12.2 32.7 L11.9 31.6 L11.8 30.4 L11.7 29.1 L11.8 27.9 L12.1 26.7 L12.4 25.6 L12.8 24.4 L13.2 23.3 L13.7 22.2 L14.1 21.0 L14.6 19.9 L15.1 18.7 L15.6 17.5 L16.2 16.3 L16.8 15.2 L17.7 14.2 L18.6 13.2';
const SEAMS =
  'M10.5 33 Q32 29.5 53.5 31.5 M31 10.5 Q34 32 32.5 53.5 M16 15.5 Q24.5 32 15 48 M48.5 15 Q39 31 49 48.5';

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={OUTLINE} strokeWidth="3.4" />
      <path d={SECOND_PASS} strokeWidth="1.6" opacity="0.7" />
      <path d={SEAMS} strokeWidth="2.9" style={{ stroke: 'var(--accent)' }} />
    </svg>
  );
}
