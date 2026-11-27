// Playbook « Arrière sans balle » : huit situations où le 2 (SG) joue sans le ballon.
// Repère de chaque système (demi-terrain, en mètres) : x de 0 à 15 (gauche à droite), y de 0
// (ligne de fond, côté panier) à 14 (ligne médiane). Panier en (7,5 ; 1,575).
// Les défenseurs ne bougent pas : leur attitude de départ fait partie de la lecture.
import type { PlaySpec } from './builder';
import {
  BLOCK_L,
  CORNER_L,
  CORNER_R,
  ELBOW_L,
  ELBOW_R,
  TOP,
  WING_L,
  WING_R,
  guarded,
} from './spots';

export const SG_OFFBALL_SLUG = 'sg-offball';

const N = 8;
const title = (n: number, name: string) => `2 sans balle ${n}/${N} · ${name}`;

const curl: PlaySpec = {
  slug: 'curl-pin-down',
  title: title(1, 'Pin-down : enrouler vers le panier (curl)'),
  notes: [
    'Situation : le 4 descend poser un écran vers le bas (pin-down) pour le 2, qui part du bas de la raquette. Le meneur tient la balle au sommet.',
    "Lecture : le défenseur du 2 passe par-dessus l'écran pour rester collé à lui, côté extérieur. Le chemin vers le panier est alors ouvert.",
    "Déplacement du 2 : 1) rester collé à l'écran, épaule contre le 4. 2) Monter, puis enrouler autour de l'écran et plonger vers le coude, en gardant le défenseur dans le dos. 3) Recevoir la balle en mouvement, face au panier, et attaquer ou tirer.",
    "À éviter : s'ouvrir trop large avant l'écran : le défenseur passe devant. Ou enrouler trop tôt, avant que l'écran soit posé.",
  ].join('\n'),
  offense: { G: TOP, SG: [5.4, 2.0], F: WING_R, PF: [4.4, 8.6], C: CORNER_R },
  defense: {
    G: [8.6, 8.4],
    SG: [6.1, 3.0],
    F: [11.4, 6.0],
    PF: [3.0, 8.4],
    C: [12.5, 2.7],
  },
  ball: 'G',
  steps: [
    {
      moves: [
        {
          who: 'PF',
          kind: 'screen',
          target: 'SG',
          via: [
            [4.7, 6.6],
            [4.7, 4.4],
          ],
        },
      ],
    },
    {
      moves: [
        {
          who: 'SG',
          via: [
            [3.6, 3.2],
            [3.6, 5.2],
            [5.0, 6.3],
            [6.6, 5.2],
          ],
        },
      ],
      pass: { from: 'G', to: 'SG' },
    },
  ],
};

const fade: PlaySpec = {
  slug: 'fade-pin-down',
  title: title(2, 'Pin-down : s’écarter vers le coin (fade)'),
  notes: [
    'Situation : même pin-down que le système précédent, mais le défenseur du 2 le suit dans le dos (trail), à une longueur de bras.',
    "Lecture : un défenseur qui suit derrière ne peut pas gêner un tir en sortie d'écran. Enrouler le fermerait : il faut s'écarter.",
    "Déplacement du 2 : 1) passer l'écran en le frôlant. 2) Au lieu d'enrouler, sortir vers l'aile et le coin, pour s'écarter du défenseur. 3) Recevoir les pieds prêts, épaules face au panier, et tirer sans dribble.",
    "Si le défenseur passe devant l'écran : enrouler tout de suite vers le panier (système précédent).",
    'À éviter : enrouler quand le défenseur est derrière : il reste collé. Et se retourner dos au panier : on perd du temps et du tir.',
  ].join('\n'),
  offense: { G: TOP, SG: [5.4, 2.0], F: WING_R, PF: [4.4, 8.6], C: CORNER_R },
  defense: {
    G: [7.5, 8.2],
    SG: [6.1, 3.0],
    F: [11.4, 6.0],
    PF: [3.0, 8.4],
    C: [12.5, 2.7],
  },
  ball: 'G',
  steps: [
    {
      moves: [
        {
          who: 'PF',
          kind: 'screen',
          target: 'SG',
          via: [
            [4.7, 6.6],
            [4.7, 4.4],
          ],
        },
      ],
    },
    {
      moves: [
        {
          who: 'SG',
          via: [
            [4.0, 3.4],
            [3.0, 4.6],
            [1.6, 5.4],
          ],
        },
      ],
      pass: { from: 'G', to: 'SG' },
    },
  ],
};

const backdoor: PlaySpec = {
  slug: 'backdoor',
  title: title(3, 'Coupe backdoor contre le déni'),
  notes: [
    "Situation : le 2 est sur l'aile et le meneur a la balle au sommet. Le défenseur du 2 est sur la ligne de passe, bras tendu, pour empêcher la réception.",
    "Lecture : sa main est dans la ligne de passe, son poids sur l'avant : il ne peut pas suivre une coupe dans son dos.",
    "Déplacement du 2 : 1) rester sur l'aile une demi-seconde pour fixer le défenseur. 2) Couper derrière lui, côté panier, main haute. 3) Recevoir la balle près du cercle et finir.",
    'À éviter : couper avant que le meneur ait vu le déni, ou couper devant le défenseur : il intercepte.',
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: CORNER_R },
  defense: guarded(
    { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: CORNER_R },
    { G: [6.4, 8.6], SG: [11.0, 7.6] },
  ),
  ball: 'G',
  steps: [
    {
      moves: [
        {
          who: 'SG',
          via: [
            [12.6, 5.2],
            [10.6, 3.2],
            [8.7, 2.2],
          ],
        },
      ],
      pass: { from: 'G', to: 'SG' },
    },
  ],
};

const cornerDrift: PlaySpec = {
  slug: 'drift-vers-le-coin',
  title: title(4, 'Glisser vers le coin sur un drive'),
  notes: [
    "Situation : le meneur attaque le cercle depuis le sommet, côté droit. Le 2 est sur l'aile droite et son défenseur est au-dessus de lui, côté panier.",
    "Lecture : le défenseur du 2 est tenté de lâcher pour aider. Si le 2 reste sur l'aile, il se trouve dans la zone d'aide. Le coin est la place la plus éloignée de l'aide.",
    'Déplacement du 2 : 1) pendant le drive, descendre le long de la ligne de touche vers le coin, en restant derrière la ligne à trois points. 2) Arrêter les pieds au moment où le meneur lève la tête. 3) Tirer à la réception.',
    "À éviter : descendre trop tôt : le défenseur s'en rend compte et suit. Ou rester à l'aile en regardant le drive.",
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: ELBOW_L },
  defense: guarded({ G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: ELBOW_L }),
  ball: 'G',
  steps: [
    {
      moves: [
        {
          who: 'G',
          via: [
            [9.2, 8.2],
            [9.8, 5.2],
          ],
        },
        {
          who: 'SG',
          via: [
            [13.4, 5.0],
            [14.1, 1.9],
          ],
        },
      ],
      pass: { from: 'G', to: 'SG' },
    },
  ],
};

const backScreen: PlaySpec = {
  slug: 'ecran-aveugle',
  title: title(5, 'Coupe sur écran aveugle (back screen)'),
  notes: [
    "Situation : le défenseur du 2 le dénie sur l'aile. Le pivot, au coude, vient poser un écran derrière lui, côté panier.",
    'Lecture : en cherchant à suivre la coupe, le défenseur rencontre le pivot. Le 2 gagne deux pas.',
    "Déplacement du 2 : 1) laisser le pivot arriver derrière le défenseur. 2) Couper vers le panier en frôlant l'écran, épaule contre épaule. 3) Recevoir la balle devant le cercle.",
    "Si le défenseur passe devant l'écran : le pivot s'ouvre vers le ballon (pop) pour recevoir à son tour.",
    "À éviter : partir avant l'écran, ou couper trop large : le défenseur passe sans gêne.",
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: ELBOW_R },
  defense: guarded(
    { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: ELBOW_R },
    { G: [6.4, 8.6], SG: [11.0, 7.6], C: [9.6, 4.6] },
  ),
  ball: 'G',
  steps: [
    {
      moves: [{ who: 'C', kind: 'screen', target: 'SG', via: [[11.0, 6.6]] }],
    },
    {
      moves: [
        {
          who: 'SG',
          via: [
            [11.9, 5.7],
            [10.4, 3.6],
            [8.9, 2.2],
          ],
        },
      ],
      pass: { from: 'G', to: 'SG' },
    },
  ],
};

const zipper: PlaySpec = {
  slug: 'zipper',
  title: title(6, 'Monter la raquette sur un écran (zipper)'),
  notes: [
    "Situation : le 2 part du bas de la raquette. Le pivot, au coude, lui pose un écran pour le laisser monter vers l'aile, face au ballon.",
    'Lecture : le défenseur du 2 reste dans son dos et doit contourner le pivot pour le suivre.',
    "Déplacement du 2 : 1) monter en ligne droite le long de la raquette, en frôlant le pivot. 2) Arriver sur l'aile les mains ouvertes, déjà face au panier. 3) Recevoir et tirer, ou attaquer le défenseur qui arrive en retard.",
    "À éviter : prendre un angle vers l'extérieur trop tôt : le défenseur passe par la raquette.",
  ].join('\n'),
  offense: { G: TOP, SG: [5.0, 2.4], F: WING_R, PF: CORNER_R, C: ELBOW_L },
  defense: guarded(
    { G: TOP, SG: [5.0, 2.4], F: WING_R, PF: CORNER_R, C: ELBOW_L },
    { SG: [5.8, 3.4], C: [6.2, 5.4] },
  ),
  ball: 'G',
  steps: [
    { moves: [{ who: 'C', kind: 'screen', target: 'SG', via: [[5.0, 5.2]] }] },
    {
      moves: [
        {
          who: 'SG',
          via: [
            [4.4, 4.0],
            [3.9, 5.6],
            [3.0, 7.0],
          ],
        },
      ],
      pass: { from: 'G', to: 'SG' },
    },
  ],
};

const stagger: PlaySpec = {
  slug: 'double-ecran',
  title: title(7, 'Double écran décalé (stagger)'),
  notes: [
    "Situation : deux grands, le 4 et le 5, posent deux écrans à la suite, l'un derrière l'autre. Le 2 part de la ligne de fond.",
    "Lecture : le défenseur du 2 doit passer deux obstacles. Il choisit presque toujours de suivre derrière : le 2 reçoit libre à l'aile.",
    "Déplacement du 2 : 1) attendre que les deux écrans soient posés. 2) Remonter en frôlant le premier puis le second, sans écart. 3) Recevoir à l'aile, déjà de face, et tirer.",
    "À éviter : partir avant les deux écrans, ou s'écarter du deuxième : le défenseur le franchit et revient dans la ligne de tir.",
  ].join('\n'),
  offense: { G: TOP, SG: [5.6, 2.0], F: WING_R, PF: [4.7, 5.0], C: [4.7, 6.8] },
  defense: guarded(
    { G: TOP, SG: [5.6, 2.0], F: WING_R, PF: [4.7, 5.0], C: [4.7, 6.8] },
    { SG: [6.5, 2.8], PF: [5.6, 4.2], C: [5.5, 6.0] },
  ),
  ball: 'G',
  steps: [
    {
      moves: [
        { who: 'PF', kind: 'screen', target: 'SG', via: [[4.4, 4.4]] },
        { who: 'C', kind: 'screen', target: 'SG', via: [[4.4, 6.0]] },
      ],
    },
    {
      moves: [
        {
          who: 'SG',
          via: [
            [3.5, 3.4],
            [3.3, 5.2],
            [3.0, 6.6],
            [2.7, 7.6],
          ],
        },
      ],
      pass: { from: 'G', to: 'SG' },
    },
  ],
};

const doubleTeam: PlaySpec = {
  slug: 'sortie-sur-double',
  title: title(8, 'Se libérer quand le poste est doublé'),
  notes: [
    'Situation : le pivot a la balle au poste bas, côté gauche. Le défenseur du 2 quitte son joueur pour doubler le pivot.',
    "Lecture : si le défenseur du 2 double, le 2 est libre, mais la passe doit trouver un chemin sans défenseur. C'est le 2 qui choisit l'angle.",
    "Déplacement du 2 : 1) dès que le défenseur monte, se décaler vers l'angle opposé à la double, à trois points. 2) Montrer une cible nette au pivot. 3) Tirer à la réception, ou rejouer rapidement vers un coéquipier démarqué.",
    'À éviter : rester dans le même alignement que la double : la passe est interceptée. Ou arriver trop près du pivot : on peut doubler les deux.',
  ].join('\n'),
  offense: { G: TOP, SG: WING_L, F: WING_R, PF: CORNER_R, C: BLOCK_L },
  defense: guarded(
    { G: TOP, SG: WING_L, F: WING_R, PF: CORNER_R, C: BLOCK_L },
    { SG: [6.0, 4.2], C: [4.6, 2.0] },
  ),
  ball: 'C',
  steps: [
    {
      moves: [
        {
          who: 'SG',
          via: [
            [3.2, 6.2],
            [1.9, 5.5],
          ],
        },
      ],
      pass: { from: 'C', to: 'SG' },
    },
  ],
};

export const SG_OFFBALL_SPECS: readonly PlaySpec[] = [
  curl,
  fade,
  backdoor,
  cornerDrift,
  backScreen,
  zipper,
  stagger,
  doubleTeam,
];
