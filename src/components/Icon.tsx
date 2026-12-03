// Petites icônes au trait de l'interface (aucune dépendance). Toujours décoratives : le texte
// ou le nom accessible du bouton porte le sens.
const PATHS = {
  ball: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3v18M5.6 5.6c3.6 3.2 3.6 9.6 0 12.8M18.4 5.6c-3.6 3.2-3.6 9.6 0 12.8',
  save: 'M5 4h11l3 3v13H5ZM8 4v5h7V4M8 20v-6h8v6',
  library: 'M4 4h4v16H4ZM10 4h4v16h-4ZM16 5l3.6-1 3 15.500-3.600.8Z',
  select: 'M6 3l12 9-5.500.8L15.500 19l-2.600 1.2-3-6.200L6 18Z',
  move: 'M4 19C6 10 12 13 18 6M12.500 5.500H18.500V11.500',
  pass: 'M4 20L8 16M10.500 13.500l3-3M15.500 8.500L19 5M12.500 5H19v6.500',
  shot: 'M3 9.500h9V5l9 7-9 7v-4.500H3Z',
  screen: 'M5 20L15 9M10.500 5l8.500 8',
  undo: 'M9 5L4 10l5 5M4 10h10a6 6 0 0 1 0 12h-2',
  redo: 'M15 5l5 5-5 5M20 10H10a6 6 0 0 0 0 12h2',
  upload: 'M12 16V4M7 9l5-5 5 5M4 15v5h16v-5',
  eye: 'M2 12s3.500-6 10-6 10 6 10 6-3.500 6-10 6S2 12 2 12ZM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5Z',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.700.400-1 .900-1 1.700M12 17h.010',
  trash: 'M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5M14 11v5',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
