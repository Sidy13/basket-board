// Playbook « Ailier sans balle » : huit situations où le 3 (F) joue sans le ballon.
// Repère de chaque système (demi-terrain, en mètres) : x de 0 à 15 (gauche à droite), y de 0
// (ligne de fond, côté panier) à 14 (ligne médiane). Panier en (7,5 ; 1,575).
// Les défenseurs ne bougent pas : leur attitude de départ fait partie de la lecture.
import type { PlaySpec } from './builder';
import {
  BLOCK_R,
  CORNER_L,
  CORNER_R,
  ELBOW_L,
  ELBOW_R,
  HIGH_POST,
  SLOT_L,
  SLOT_R,
  TOP,
  WING_L,
  WING_R,
  guarded,
} from './spots';

export const F_OFFBALL_SLUG = 'f-offball';

const N = 8;
const title = (n: number, name: string) => `3 sans balle ${n}/${N} · ${name}`;

const baselineSneak: PlaySpec = {
  slug: 'coupe-ligne-de-fond',
  title: title(1, 'Coupe le long de la ligne de fond (baseline)'),
  notes: [
    "Situation : l'arrière drive sur la ligne de fond, côté droit. Le 3 est dans le coin gauche, côté faible. Son défenseur se rapproche de la raquette pour aider.",
    "Lecture : un défenseur qui a les yeux sur le porteur ne regarde plus le 3. La ligne de fond est un couloir libre jusqu'au cercle.",
    "Déplacement du 3 : 1) attendre que le drive attire l'aide. 2) Glisser le long de la ligne de fond, en restant derrière le défenseur, vers le bloc faible. 3) Montrer la main et recevoir tout près du cercle.",
    "À éviter : couper trop tôt, devant l'aide : on l'attire sur soi. Ou s'arrêter loin du cercle : le défenseur revient.",
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: CORNER_L, PF: ELBOW_R, C: ELBOW_L },
  defense: guarded(
    { G: TOP, SG: WING_R, F: CORNER_L, PF: ELBOW_R, C: ELBOW_L },
    { F: [2.4, 3.0], SG: [11.4, 6.0] },
  ),
  ball: 'SG',
  steps: [
    {
      moves: [
        {
          who: 'SG',
          via: [
            [13.3, 5.0],
            [12.8, 3.0],
          ],
        },
        {
          who: 'F',
          via: [
            [3.0, 1.0],
            [5.8, 1.2],
          ],
        },
      ],
      pass: { from: 'SG', to: 'F' },
    },
  ],
};

const vCut: PlaySpec = {
  slug: 'v-cut',
  title: title(2, 'Coupe en V pour recevoir'),
  notes: [
    'Situation : le meneur a la balle au sommet. Le défenseur du 3 est sur la ligne de passe, côté ballon, et ne le laisse pas recevoir.',
    'Lecture : tant que le défenseur est collé à lui, le 3 ne peut pas recevoir. Il faut le déplacer.',
    "Déplacement du 3 : 1) faire un pas vers le panier, pour que le défenseur le suive. 2) Changer de direction d'un coup et ressortir vers l'aile, main cible tendue. 3) Recevoir face au panier.",
    'À éviter : faire le V trop près du défenseur : il reste collé. Ou ressortir sans changer de vitesse : le défenseur suit.',
  ].join('\n'),
  offense: { G: TOP, SG: WING_L, F: WING_R, PF: CORNER_L, C: CORNER_R },
  defense: guarded(
    { G: TOP, SG: WING_L, F: WING_R, PF: CORNER_L, C: CORNER_R },
    { G: [6.4, 8.6], F: [11.3, 7.0] },
  ),
  ball: 'G',
  steps: [
    {
      moves: [
        {
          who: 'F',
          via: [
            [11.4, 5.6],
            [13.0, 7.6],
          ],
        },
      ],
      pass: { from: 'G', to: 'F' },
    },
  ],
};

const cornerBackCut: PlaySpec = {
  slug: 'coupe-du-coin',
  title: title(3, 'Coupe dans le dos depuis le coin'),
  notes: [
    "Situation : le 3 est dans le coin droit, l'arrière a la balle sur l'aile du même côté. Le défenseur du 3 est devant lui et le dénie.",
    'Lecture : un défenseur qui nie le coin laisse le dos libre : la ligne de fond mène droit au cercle.',
    'Déplacement du 3 : 1) rester un instant dans le coin, mains ouvertes. 2) Couper derrière le défenseur, en longeant la ligne de fond. 3) Recevoir sous le cercle et finir de la main forte.',
    "À éviter : couper avant que l'arrière ait vu le déni. Ou couper devant le défenseur : il suit et intercepte.",
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: CORNER_R, PF: ELBOW_L, C: CORNER_L },
  defense: guarded(
    { G: TOP, SG: WING_R, F: CORNER_R, PF: ELBOW_L, C: CORNER_L },
    { SG: [13.2, 5.8], F: [13.0, 2.9] },
  ),
  ball: 'SG',
  steps: [
    {
      moves: [
        {
          who: 'F',
          via: [
            [12.2, 1.3],
            [9.6, 1.4],
          ],
        },
      ],
      pass: { from: 'SG', to: 'F' },
    },
  ],
};

const roll: PlaySpec = {
  slug: 'rouler-vers-le-cercle',
  title: title(4, 'Écran sur le ballon puis roulement (roll)'),
  notes: [
    'Situation : le 3 pose un écran sur le défenseur du meneur, au sommet. Le défenseur du 3 reste bas pour protéger le cercle.',
    "Lecture : le défenseur du meneur est bloqué, celui du 3 est dans la raquette : l'espace est entre la ligne des lancers francs et le cercle.",
    "Déplacement du 3 : 1) poser l'écran, pieds fixes, contact franc. 2) Dès que le meneur est passé, ouvrir vers le ballon et rouler vers le cercle, mains cible. 3) Finir de suite ou renvoyer vers l'extérieur si l'aide arrive.",
    "À éviter : partir avant que le meneur soit passé : l'écran est manqué. Ou rouler dos au ballon : on ne voit plus la passe.",
  ].join('\n'),
  offense: { G: TOP, SG: WING_L, F: SLOT_R, PF: CORNER_L, C: CORNER_R },
  defense: guarded({ G: TOP, SG: WING_L, F: SLOT_R, PF: CORNER_L, C: CORNER_R }, { F: [6.8, 3.8] }),
  ball: 'G',
  steps: [
    {
      moves: [
        {
          who: 'F',
          kind: 'screen',
          target: 'G',
          via: [
            [9.6, 8.7],
            [8.9, 8.6],
          ],
        },
      ],
    },
    {
      moves: [
        {
          who: 'G',
          via: [
            [8.8, 10.2],
            [10.6, 9.4],
          ],
        },
        {
          who: 'F',
          via: [
            [8.7, 6.4],
            [8.2, 3.4],
          ],
        },
      ],
      pass: { from: 'G', to: 'F' },
    },
  ],
};

const dive: PlaySpec = {
  slug: 'plongee-sur-poste-haut',
  title: title(5, 'Plongée pendant que le ballon entre au poste haut'),
  notes: [
    "Situation : le meneur passe au pivot au poste haut. Le 3, sur l'aile, est devant son défenseur, qui regarde le pivot.",
    "Lecture : quand le ballon entre au poste haut, la défense ferme le centre et oublie l'aile. Le chemin vers le cercle est libre.",
    'Déplacement du 3 : 1) attendre que la balle soit dans les mains du pivot. 2) Couper vers le cercle en frôlant le pivot, épaule contre lui, dans le dos de son défenseur. 3) Recevoir la remise près du cercle et finir.',
    "Si le pivot ne peut pas passer : sortir en V vers l'aile pour offrir un renvoi.",
    "À éviter : partir avant la passe : on ferme l'espace du pivot. Ou couper trop loin du pivot : l'écran n'a plus d'effet.",
  ].join('\n'),
  offense: { G: TOP, SG: WING_L, F: WING_R, PF: CORNER_L, C: HIGH_POST },
  defense: guarded(
    { G: TOP, SG: WING_L, F: WING_R, PF: CORNER_L, C: HIGH_POST },
    { G: [6.4, 8.6], F: [12.2, 5.6], C: [6.5, 4.8] },
  ),
  ball: 'G',
  steps: [
    { pass: { from: 'G', to: 'C' } },
    {
      moves: [
        {
          who: 'F',
          via: [
            [10.6, 6.2],
            [8.6, 5.0],
            [8.3, 2.9],
          ],
        },
      ],
      pass: { from: 'C', to: 'F' },
    },
  ],
};

const cornerLift: PlaySpec = {
  slug: 'sortie-du-coin',
  title: title(6, 'Sortir du coin vers l’aile (lift)'),
  notes: [
    'Situation : le meneur a la balle au sommet. Le 3 est dans le coin droit, son défenseur est assis entre lui et le panier.',
    "Lecture : en gardant le coin, le défenseur reste dans la zone d'aide. En sortant vers l'aile, le 3 l'oblige à choisir entre le suivre et aider.",
    "Déplacement du 3 : 1) quitter le coin dès que le meneur regarde dans sa direction. 2) Monter vers l'aile, derrière la ligne à trois points. 3) Recevoir, pieds en place, et tirer ou attaquer le défenseur qui sort.",
    'À éviter : monter trop tôt : le défenseur reste avec lui. Ou monter dans la ligne de passe du meneur : on ferme sa vue.',
  ].join('\n'),
  offense: { G: TOP, SG: WING_L, F: CORNER_R, PF: CORNER_L, C: ELBOW_L },
  defense: guarded({ G: TOP, SG: WING_L, F: CORNER_R, PF: CORNER_L, C: ELBOW_L }),
  ball: 'G',
  steps: [
    {
      moves: [
        {
          who: 'F',
          via: [
            [13.6, 4.0],
            [12.6, 6.6],
          ],
        },
      ],
      pass: { from: 'G', to: 'F' },
    },
  ],
};

const arcSlide: PlaySpec = {
  slug: 'glisser-sur-l-arc',
  title: title(7, 'Se décaler sur l’arc quand le meneur drive à gauche'),
  notes: [
    "Situation : le meneur attaque le cercle par la gauche. Le 3 est sur l'aile droite, côté faible. Son défenseur s'enfonce dans la raquette pour aider.",
    "Lecture : plus le défenseur du 3 aide, plus la distance de retour est longue. La passe de sortie arrive sur l'arc.",
    "Déplacement du 3 : 1) rester à trois points quand le drive part. 2) Glisser de quelques mètres sur l'arc vers le sommet, pour ouvrir l'angle de passe. 3) Recevoir prêt à tirer, le défenseur en train de sortir.",
    "À éviter : s'approcher du drive ou de la raquette : on offre au défenseur un deuxième joueur à garder.",
  ].join('\n'),
  offense: { G: TOP, SG: CORNER_L, F: WING_R, PF: CORNER_R, C: BLOCK_R },
  defense: guarded({ G: TOP, SG: CORNER_L, F: WING_R, PF: CORNER_R, C: BLOCK_R }),
  ball: 'G',
  steps: [
    {
      moves: [
        {
          who: 'G',
          via: [
            [5.4, 7.6],
            [4.0, 5.2],
          ],
        },
        {
          who: 'F',
          via: [
            [11.4, 7.9],
            [SLOT_R[0] + 0.2, SLOT_R[1] + 0.2],
          ],
        },
      ],
      pass: { from: 'G', to: 'F' },
    },
  ],
};

const pickAndPop: PlaySpec = {
  slug: 'ecran-sur-le-ballon-pop',
  title: title(8, 'Écran sur le ballon puis sortie (pop)'),
  notes: [
    'Situation : le 3 pose un écran sur le défenseur du meneur, mais son propre défenseur est collé à lui.',
    "Lecture : un défenseur collé suit son joueur partout. Rouler vers le cercle le laisse dans la raquette : il vaut mieux s'écarter.",
    "Déplacement du 3 : 1) poser l'écran. 2) Ouvrir vers le ballon et sortir en arrière, à trois points, mains cible. 3) Recevoir et tirer sans dribble, ou rendre la balle au meneur.",
    "À éviter : s'arrêter dans le dos du meneur, aligné avec lui : la passe devient difficile.",
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: SLOT_L, PF: CORNER_R, C: CORNER_L },
  defense: guarded({ G: TOP, SG: WING_R, F: SLOT_L, PF: CORNER_R, C: CORNER_L }),
  ball: 'G',
  steps: [
    {
      moves: [
        {
          who: 'F',
          kind: 'screen',
          target: 'G',
          via: [
            [5.4, 9.0],
            [6.4, 8.8],
          ],
        },
      ],
    },
    {
      moves: [
        {
          who: 'G',
          via: [
            [6.2, 10.2],
            [4.4, 9.4],
          ],
        },
        {
          who: 'F',
          via: [
            [7.2, 9.8],
            [8.2, 9.6],
          ],
        },
      ],
      pass: { from: 'G', to: 'F' },
    },
  ],
};

export const F_OFFBALL_SPECS: readonly PlaySpec[] = [
  baselineSneak,
  vCut,
  cornerBackCut,
  roll,
  dive,
  cornerLift,
  arcSlide,
  pickAndPop,
];
