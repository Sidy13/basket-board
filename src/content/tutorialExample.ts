// « Exemple Tuto » : le petit système affiché pendant le tutoriel, pour que les étapes, la
// lecture et la palette montrent quelque chose. Il n'entre jamais dans la bibliothèque.
// Construit comme les playbooks prêts à l'emploi : mêmes opérations du domaine, mêmes règles.
import type { Play } from '../domain/types';
import { buildPlay, type PlaySpec } from './presets/builder';
import { CORNER_L, ELBOW_R, TOP, WING_L, WING_R, guarded } from './presets/spots';

export const TUTORIAL_EXAMPLE_TITLE = 'Exemple Tuto';
export const TUTORIAL_EXAMPLE_ID = 'tutorial-example';

const OFFENSE = { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: ELBOW_R } as const;

const SPEC: PlaySpec = {
  slug: 'exemple',
  title: TUTORIAL_EXAMPLE_TITLE,
  notes:
    'Exemple pour le tutoriel : le meneur dribble pendant que l’ailier coupe (étape 1), le pivot pose un écran (étape 2), le meneur passe à l’arrière (étape 3), puis l’arrière tire (étape 4).',
  offense: OFFENSE,
  defense: guarded(OFFENSE),
  ball: 'G',
  steps: [
    {
      moves: [
        { who: 'G', via: [[9.0, 8.7]] },
        {
          who: 'F',
          via: [
            [3.4, 5.2],
            [4.6, 3.6],
          ],
        },
      ],
      note: 'Le meneur dribble vers le côté, l’ailier coupe vers le cercle.',
    },
    {
      moves: [{ who: 'C', kind: 'screen', target: 'G', via: [[10.2, 7.4]] }],
      note: 'Le pivot pose un écran sur le défenseur du meneur.',
    },
    { pass: { from: 'G', to: 'SG' }, note: 'Passe à l’arrière, libéré par l’écran.' },
    { shot: 'SG', note: 'L’arrière tire.' },
  ],
};

export function buildTutorialExample(nowIso: string): Play {
  return { ...buildPlay('tutorial', SPEC, nowIso), id: TUTORIAL_EXAMPLE_ID };
}
