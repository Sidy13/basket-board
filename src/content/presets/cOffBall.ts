// Playbook « Pivot sans balle » : huit situations où le 5 (C) joue sans le ballon.
// Repère de chaque système (demi-terrain, en mètres) : x de 0 à 15 (gauche à droite), y de 0
// (ligne de fond, côté panier) à 14 (ligne médiane). Panier en (7,5 ; 1,575).
// Les défenseurs ne bougent pas : leur attitude de départ fait partie de la lecture.
import type { PlaySpec } from './builder';
import {
  BLOCK_L,
  BLOCK_R,
  CORNER_L,
  CORNER_R,
  ELBOW_R,
  HIGH_POST,
  TOP,
  WING_L,
  WING_R,
  guarded,
} from './spots';

export const C_OFFBALL_SLUG = 'c-offball';

const N = 8;
const title = (n: number, name: string) => `5 sans balle ${n}/${N} · ${name}`;

const sideRoll: PlaySpec = {
  slug: 'ecran-lateral-roll',
  title: title(1, 'Écran sur l’aile puis roulement (roll)'),
  notes: [
    "Situation : l'arrière a la balle sur l'aile droite. Le 5 vient lui poser un écran, à côté de son défenseur. Le défenseur du 5 reste bas, en retrait, pour protéger le cercle (drop).",
    "Lecture : le défenseur de l'arrière est bloqué par l'écran et celui du 5 est loin du porteur. L'espace libre est entre l'écran et le cercle.",
    "Déplacement du 5 : 1) poser l'écran, pieds fixes, bras serrés contre le torse. 2) Quand l'arrière est passé, ouvrir vers le ballon et rouler vers le cercle, en gardant les mains hautes. 3) Finir de suite, ou renvoyer vers l'extérieur si l'aide arrive.",
    "À éviter : partir avant le passage de l'arrière : l'écran est manqué. Ou rouler dos au ballon : on ne voit plus la passe.",
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: ELBOW_R },
  defense: guarded({ G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: ELBOW_R }, { C: [7.4, 3.8] }),
  ball: 'SG',
  steps: [
    { moves: [{ who: 'C', kind: 'screen', target: 'SG', via: [[10.9, 6.8]] }] },
    {
      moves: [
        {
          who: 'SG',
          via: [
            [11.8, 8.0],
            [10.0, 7.8],
          ],
        },
        {
          who: 'C',
          via: [
            [10.2, 5.0],
            [9.2, 3.4],
            [8.6, 2.3],
          ],
        },
      ],
      pass: { from: 'SG', to: 'C' },
    },
  ],
};

const pop: PlaySpec = {
  slug: 'ecran-haut-pop',
  title: title(2, 'Écran au sommet puis sortie (pop)'),
  notes: [
    'Situation : le 5 pose un écran sur le défenseur du meneur, au sommet. Le défenseur du 5 est un grand qui reste bas, sous la ligne des lancers francs.',
    "Lecture : tant que le défenseur du 5 reste bas, la sortie à trois points est ouverte et il n'arrive pas à fermer.",
    "Déplacement du 5 : 1) poser l'écran, pieds fixes. 2) Dès que le meneur est passé, ouvrir vers lui et sortir en arrière, en restant derrière la ligne à trois points. 3) Montrer une cible et tirer à la réception, sans dribble.",
    "À éviter : sortir trop près du meneur : on ramène son défenseur au lieu de l'éloigner. Ou sortir avant que l'écran soit posé.",
  ].join('\n'),
  offense: { G: TOP, SG: WING_L, F: CORNER_R, PF: CORNER_L, C: ELBOW_R },
  defense: guarded({ G: TOP, SG: WING_L, F: CORNER_R, PF: CORNER_L, C: ELBOW_R }),
  ball: 'G',
  steps: [
    {
      moves: [
        {
          who: 'C',
          kind: 'screen',
          target: 'G',
          via: [
            [9.2, 7.2],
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
          who: 'C',
          via: [
            [9.8, 7.7],
            [11.2, 8.0],
          ],
        },
      ],
      pass: { from: 'G', to: 'C' },
    },
  ],
};

const flash: PlaySpec = {
  slug: 'flash-poste-haut',
  title: title(3, 'Traverser vers le poste haut (flash)'),
  notes: [
    'Situation : le meneur a la balle au sommet. Le 5 est au bloc gauche, son défenseur est dans son dos, côté ligne de fond.',
    'Lecture : le centre de la raquette est libre au niveau de la ligne des lancers francs. Le défenseur du 5 est trop loin pour le gêner.',
    "Déplacement du 5 : 1) monter en diagonale vers le poste haut, en gardant la main cible tendue. 2) S'arrêter à deux pieds, face au panier. 3) Recevoir et lire : tirer, passer à un coupeur ou attaquer.",
    'À éviter : monter en ligne droite derrière son défenseur : la passe est interceptée. Ou arriver sans cible : le meneur ne voit pas où passer.',
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_R, C: BLOCK_L },
  defense: guarded(
    { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_R, C: BLOCK_L },
    { G: [8.6, 8.4], C: [4.6, 2.0] },
  ),
  ball: 'G',
  steps: [
    {
      moves: [
        {
          who: 'C',
          via: [
            [6.2, 4.6],
            [7.4, 5.9],
          ],
        },
      ],
      pass: { from: 'G', to: 'C' },
    },
  ],
};

const lob: PlaySpec = {
  slug: 'plongee-lob',
  title: title(4, 'Plongée pour un lob (alley-oop)'),
  notes: [
    "Situation : l'arrière a la balle sur l'aile droite. Le défenseur du 5, au poste haut, regarde la balle et s'est décalé de côté.",
    "Lecture : un défenseur qui regarde le ballon ne voit pas le 5 partir dans son dos. L'espace derrière lui est libre jusqu'au cercle.",
    "Déplacement du 5 : 1) faire un pas vers le ballon pour fixer son défenseur. 2) Plonger vers le cercle, dans son dos, bras haut. 3) Attraper la balle en l'air et finir sans poser le ballon.",
    'À éviter : plonger devant le défenseur, ou rester immobile et attendre la balle : le lob est lisible.',
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: HIGH_POST },
  defense: guarded(
    { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: HIGH_POST },
    { SG: [13.2, 5.8], C: [6.4, 4.8] },
  ),
  ball: 'SG',
  steps: [
    {
      moves: [
        {
          who: 'C',
          via: [
            [8.2, 4.8],
            [7.9, 2.6],
          ],
        },
      ],
      pass: { from: 'SG', to: 'C' },
    },
  ],
};

const highLow: PlaySpec = {
  slug: 'haut-bas',
  title: title(5, 'Passe haut-bas (high-low)'),
  notes: [
    'Situation : le 4 reçoit la balle au poste haut et le 5 est au bloc, côté gauche. Le défenseur du 4 reste juste devant lui.',
    'Lecture : si la défense colle le 4, la passe plongeante vers le bloc est la seule solution. Le défenseur du 5 est dans son dos et a du mal à le voir.',
    'Déplacement du 5 : 1) quand le 4 prend la balle, se coller contre son défenseur, dos à lui. 2) Ouvrir une main cible vers le 4. 3) Recevoir près du cercle et finir sans dribble.',
    'À éviter : se déplacer trop tôt : le défenseur se replace. Ou rester collé à la ligne de fond : la passe est coupée.',
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: WING_L, PF: HIGH_POST, C: BLOCK_L },
  defense: guarded(
    { G: TOP, SG: WING_R, F: WING_L, PF: HIGH_POST, C: BLOCK_L },
    { G: [8.6, 8.4], PF: [8.6, 4.8], C: [4.6, 2.0] },
  ),
  ball: 'G',
  steps: [
    { pass: { from: 'G', to: 'PF' } },
    { moves: [{ who: 'C', via: [[6.5, 2.5]] }], pass: { from: 'PF', to: 'C' } },
  ],
};

const crossLane: PlaySpec = {
  slug: 'traverser-la-raquette',
  title: title(6, 'Traverser la raquette vers le côté du ballon'),
  notes: [
    "Situation : l'arrière a la balle sur l'aile droite. Le 5 est au bloc gauche, côté faible, derrière son défenseur.",
    'Lecture : le défenseur du 5 doit choisir entre rester près du cercle et suivre. Le 5 gagne le bloc fort avant lui.',
    "Déplacement du 5 : 1) quitter le bloc faible dès que l'arrière regarde vers lui. 2) Traverser la raquette au-dessus de la ligne de fond, sans s'arrêter. 3) Atteindre le bloc fort et présenter une cible nette, à hauteur de la tête.",
    "À éviter : traverser sous le cercle : on se met dans le chemin des drives. Ou s'arrêter en milieu de raquette : le défenseur revient.",
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_R, C: BLOCK_L },
  defense: guarded(
    { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_R, C: BLOCK_L },
    { SG: [13.2, 5.8], C: [4.6, 2.0] },
  ),
  ball: 'SG',
  steps: [
    {
      moves: [
        {
          who: 'C',
          via: [
            [6.6, 4.4],
            [8.4, 4.0],
            [9.2, 3.0],
          ],
        },
      ],
      pass: { from: 'SG', to: 'C' },
    },
  ],
};

const dumpOff: PlaySpec = {
  slug: 'passe-de-sortie-ligne-de-fond',
  title: title(7, 'Glisser vers le coin quand le drive est stoppé'),
  notes: [
    "Situation : l'arrière drive sur la ligne de fond, côté droit. Le 5 est au bloc droit, devant son défenseur, qui vient d'aider.",
    "Lecture : si l'aide vient du bloc, le 5 se retrouve dans le chemin du porteur. En glissant le long de la ligne de fond, il lui offre une passe courte hors de portée de l'aide.",
    "Déplacement du 5 : 1) écarter son défenseur d'un pas pour dégager la raquette. 2) Glisser vers le coin, derrière le porteur, les mains ouvertes. 3) Recevoir la passe courte et finir, ou renvoyer à un coéquipier démarqué.",
    "À éviter : rester dans la raquette : le porteur et l'aide se gênent. Ou arriver en courant : la passe doit rester courte.",
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: BLOCK_R },
  defense: guarded({ G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: BLOCK_R }),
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
          who: 'C',
          via: [
            [10.4, 2.0],
            [11.4, 1.4],
          ],
        },
      ],
      pass: { from: 'SG', to: 'C' },
    },
  ],
};

const trailer: PlaySpec = {
  slug: 'suiveur',
  title: title(8, 'Suivre l’action au sommet (trailer)'),
  notes: [
    "Situation : l'arrière drive sur la ligne de fond. Le 5 est au poste haut. La défense s'enfonce pour fermer le cercle.",
    'Lecture : quand tout le monde défend la raquette, le sommet est vide. Un grand qui arrive derrière le drive peut recevoir et tirer.',
    'Déplacement du 5 : 1) quitter le poste haut dès que le drive part. 2) Reculer vers le sommet, derrière la ligne à trois points, sans se placer dans la ligne de passe. 3) Recevoir à deux pieds et tirer.',
    'À éviter : reculer trop tôt : on se place dans le chemin du drive. Ou rester sur la ligne des lancers francs : la passe doit survoler la tête de l’aide.',
  ].join('\n'),
  offense: { G: WING_L, SG: WING_R, F: CORNER_L, PF: CORNER_R, C: HIGH_POST },
  defense: guarded({ G: WING_L, SG: WING_R, F: CORNER_L, PF: CORNER_R, C: HIGH_POST }),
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
          who: 'C',
          via: [
            [7.5, 7.8],
            [7.6, 9.2],
          ],
        },
      ],
      pass: { from: 'SG', to: 'C' },
    },
  ],
};

export const C_OFFBALL_SPECS: readonly PlaySpec[] = [
  sideRoll,
  pop,
  flash,
  lob,
  highLow,
  crossLane,
  dumpOff,
  trailer,
];
