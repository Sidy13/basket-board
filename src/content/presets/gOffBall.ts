// Playbook « Meneur sans balle » : huit situations où le 1 (G) joue sans le ballon.
// Repère de chaque système (demi-terrain, en mètres) : x de 0 à 15 (gauche à droite), y de 0
// (ligne de fond, côté panier) à 14 (ligne médiane). Panier en (7,5 ; 1,575).
// Les défenseurs ne bougent pas : leur attitude de départ fait partie de la lecture.
import type { PlaySpec } from './builder';
import {
  CORNER_L,
  CORNER_R,
  ELBOW_L,
  ELBOW_R,
  BLOCK_L,
  SLOT_R,
  TOP,
  WING_L,
  WING_R,
  guarded,
} from './spots';

export const G_OFFBALL_SLUG = 'g-offball';

const N = 8;
const title = (n: number, name: string) => `1 sans balle ${n}/${N} · ${name}`;

const giveAndGo: PlaySpec = {
  slug: 'passe-et-coupe',
  title: title(1, 'Passe et coupe (give and go)'),
  notes: [
    "Situation : le 1 passe à l'ailier sur l'aile. Son défenseur est juste en dessous de lui, côté panier, et regarde le ballon.",
    "Lecture : un défenseur qui suit la balle des yeux ne voit plus son joueur. C'est le moment de le battre.",
    "Déplacement du 1 : 1) passer, sans attendre. 2) Couper tout de suite vers le panier par l'intérieur, dans le dos du défenseur, main cible. 3) Recevoir la passe de retour sur la ligne de coupe, devant le panier.",
    'Si la passe ne vient pas : finir la coupe, puis sortir côté faible pour occuper la place libre.',
    'À éviter : regarder le passeur après la passe, ou couper en ligne droite devant le défenseur : il suit et ferme la ligne.',
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_R, C: CORNER_L },
  defense: guarded(
    { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_R, C: CORNER_L },
    { SG: [13.2, 5.8] },
  ),
  ball: 'G',
  steps: [
    { pass: { from: 'G', to: 'SG' } },
    {
      moves: [
        {
          who: 'G',
          via: [
            [9.3, 8.5],
            [8.9, 5.0],
            [8.2, 2.6],
          ],
        },
      ],
      pass: { from: 'SG', to: 'G' },
    },
  ],
};

const ucla: PlaySpec = {
  slug: 'coupe-ucla',
  title: title(2, 'Coupe UCLA'),
  notes: [
    "Situation : le pivot est au poste haut, côté ballon. Le 1 passe à l'ailier sur l'aile.",
    "Lecture : le défenseur du 1 veut le suivre par le chemin le plus court. Le pivot s'avance pour lui fermer ce chemin.",
    "Déplacement du 1 : 1) passer à l'aile. 2) Attendre une demi-seconde que le pivot ait posé son écran. 3) Couper en frôlant l'écran, épaule contre épaule, puis plonger vers le panier et demander la balle.",
    "Si le défenseur passe devant l'écran : couper derrière lui. S'il passe derrière : s'arrêter et tirer en sortie.",
    "À éviter : partir avant que l'écran soit posé, ou s'écarter de l'écran : le défenseur passe sans gêne.",
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_R, C: ELBOW_L },
  defense: guarded(
    { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_R, C: ELBOW_L },
    { F: [1.8, 6.0], C: [6.6, 5.4] },
  ),
  ball: 'G',
  steps: [
    { pass: { from: 'G', to: 'F' } },
    {
      moves: [
        { who: 'C', kind: 'screen', target: 'G', via: [[6.1, 6.7]] },
        {
          who: 'G',
          via: [
            [5.4, 8.0],
            [4.5, 6.1],
            [5.4, 3.6],
            [6.3, 2.4],
          ],
        },
      ],
      pass: { from: 'F', to: 'G' },
    },
  ],
};

const driveRelocate: PlaySpec = {
  slug: 'relocation-sur-drive',
  title: title(3, "Se décaler sur le drive d'un partenaire"),
  notes: [
    "Situation : l'ailier a la balle sur l'aile et attaque le cercle vers le centre. Le défenseur du 1, au sommet, est tenté de venir aider.",
    'Lecture : si le défenseur du 1 monte vers le drive, le 1 ne doit pas rester dans sa ligne : il doit se rendre disponible pour la passe de sortie.',
    "Déplacement du 1 : 1) pendant le drive, glisser de quelques mètres vers l'aile libre, à trois points, en gardant un angle ouvert sur le porteur. 2) Mains prêtes, pieds orientés vers le panier. 3) Tirer à la réception, ou attaquer le défenseur qui arrive en retard.",
    "À éviter : rester au sommet, aligné avec le drive et son propre défenseur : la passe devient difficile et l'aide ne coûte rien.",
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: ELBOW_L },
  defense: guarded(
    { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: ELBOW_L },
    { SG: [13.0, 5.9] },
  ),
  ball: 'SG',
  steps: [
    {
      moves: [
        {
          who: 'SG',
          via: [
            [10.8, 5.4],
            [9.4, 3.6],
          ],
        },
        {
          who: 'G',
          via: [
            [9.2, 9.0],
            [SLOT_R[0], SLOT_R[1] + 0.2],
          ],
        },
      ],
      pass: { from: 'SG', to: 'G' },
    },
  ],
};

const backdoor: PlaySpec = {
  slug: 'backdoor',
  title: title(4, 'Coupe backdoor contre le déni'),
  notes: [
    "Situation : le ballon est sur l'aile gauche. Le défenseur du 1 se met sur la ligne de passe, bras tendu, pour empêcher la réception.",
    'Lecture : un défenseur qui a la main dans la ligne de passe est mal placé pour suivre une coupe dans son dos.',
    "Déplacement du 1 : 1) appeler le ballon en s'écartant d'un pas vers l'extérieur, pour que le défenseur monte encore. 2) Couper aussitôt vers le panier, dans son dos, côté opposé au ballon. 3) Garder la main haute : la passe arrive par-dessus.",
    'À éviter : couper sans avoir vu le déni, ou couper devant le défenseur : il intercepte.',
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: CORNER_R },
  defense: guarded(
    { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: CORNER_R },
    { G: [6.3, 8.8], F: [1.8, 6.0] },
  ),
  ball: 'F',
  steps: [
    {
      moves: [
        {
          who: 'G',
          via: [
            [8.6, 8.5],
            [8.5, 5.6],
            [7.9, 3.0],
          ],
        },
      ],
      pass: { from: 'F', to: 'G' },
    },
  ],
};

const pinDown: PlaySpec = {
  slug: 'sortie-de-pin-down',
  title: title(5, 'Sortie de pin-down'),
  notes: [
    "Situation : le 1 part du bas de la raquette. Le 4 descend lui poser un écran vers le bas (pin-down) pendant que l'arrière tient la balle au sommet.",
    "Lecture : si le défenseur du 1 le suit dans le dos (trail), le 1 reçoit en sortie d'écran. S'il passe devant l'écran, le 1 enroule et plonge vers le panier.",
    "Déplacement du 1 : 1) rester collé à l'écran, épaule contre le 4, sans lui laisser d'espace. 2) Sortir en courbe vers l'aile et se présenter les mains ouvertes. 3) Tirer, ou rendre la balle au 4 qui sort.",
    "À éviter : partir trop tôt, ou s'écarter de l'écran : le défenseur passe entre les deux.",
  ].join('\n'),
  offense: { G: [5.4, 2.0], SG: TOP, F: WING_R, PF: [4.4, 8.6], C: CORNER_R },
  defense: {
    G: [6.1, 3.0],
    SG: [7.5, 8.2],
    F: [11.4, 6.0],
    PF: [3.0, 8.4],
    C: [12.5, 2.7],
  },
  ball: 'SG',
  steps: [
    {
      moves: [
        {
          who: 'PF',
          kind: 'screen',
          target: 'G',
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
          who: 'G',
          via: [
            [3.9, 3.4],
            [3.4, 5.2],
            [2.9, 6.9],
          ],
        },
      ],
      pass: { from: 'SG', to: 'G' },
    },
    {
      moves: [
        {
          who: 'PF',
          via: [
            [5.2, 6.8],
            [4.4, 8.4],
          ],
        },
      ],
      pass: { from: 'G', to: 'PF' },
    },
  ],
};

const ghostScreen: PlaySpec = {
  slug: 'ecran-fantome',
  title: title(6, 'Écran fantôme (ghost screen)'),
  notes: [
    "Situation : l'arrière a la balle sur l'aile et le 1 est au sommet. Le défenseur de l'arrière est prêt à passer sous un écran ou par-dessus.",
    "Lecture : le défenseur du 1 se prépare à aider ou à suivre l'écran. Si le 1 feinte l'écran et sort, personne ne l'a pris en charge.",
    "Déplacement du 1 : 1) partir comme pour poser un écran sur le défenseur du porteur. 2) Avant le contact, s'écarter et ouvrir vers l'extérieur, à trois points. 3) Montrer une cible nette : le porteur sert aussitôt.",
    'À éviter : partir trop tard : le contact a lieu et le 1 devient un vrai écran. Ou sortir trop loin, hors de portée de la passe.',
  ].join('\n'),
  offense: { G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: CORNER_R },
  defense: guarded({ G: TOP, SG: WING_R, F: WING_L, PF: CORNER_L, C: CORNER_R }),
  ball: 'SG',
  steps: [
    {
      moves: [
        {
          who: 'G',
          via: [
            [9.4, 8.4],
            [10.9, 7.9],
            [11.5, 9.0],
          ],
        },
      ],
      pass: { from: 'SG', to: 'G' },
    },
  ],
};

const handoff: PlaySpec = {
  slug: 'remise-main-a-main',
  title: title(7, 'Coupe sur remise (handoff)'),
  notes: [
    'Situation : le pivot a la balle au coude, côté droit. Le 1 est au sommet, sans ballon.',
    'Lecture : le pivot est un bon écran. Son défenseur reste bas pour protéger le cercle : celui du 1 doit contourner le pivot pour suivre.',
    "Déplacement du 1 : 1) partir en courbe vers le coude, en frôlant le pivot, épaule contre lui. 2) Prendre la balle de sa main, sans arrêt. 3) Attaquer tout de suite l'espace libre ou tirer si le défenseur est passé derrière.",
    "À éviter : s'arrêter avant le pivot : le défenseur passe devant. Ou couper trop large : la remise devient une passe longue.",
  ].join('\n'),
  offense: { G: TOP, SG: CORNER_R, F: WING_L, PF: CORNER_L, C: ELBOW_R },
  defense: guarded(
    { G: TOP, SG: CORNER_R, F: WING_L, PF: CORNER_L, C: ELBOW_R },
    { C: [9.7, 4.5] },
  ),
  ball: 'C',
  steps: [
    {
      moves: [
        {
          who: 'G',
          via: [
            [9.3, 8.0],
            [11.0, 6.4],
          ],
        },
      ],
      pass: { from: 'C', to: 'G' },
    },
  ],
};

const scissors: PlaySpec = {
  slug: 'coupe-apres-passe-au-poste',
  title: title(8, 'Coupe après une passe au poste (scissors)'),
  notes: [
    "Situation : le 1 a la balle sur l'aile gauche et la donne au pivot au poste bas.",
    'Lecture : le défenseur du 1 regarde le pivot. Le défenseur du pivot est derrière lui : le passage au-dessus du poste est libre.',
    'Déplacement du 1 : 1) passer dans le poste, à deux mains. 2) Couper par-dessus le pivot, aussi près que possible de lui, épaule contre le dos du défenseur du pivot. 3) Recevoir la remise sur la ligne de coupe.',
    'Si le défenseur du 1 suit la coupe : le pivot fait demi-tour et attaque seul.',
    "À éviter : couper derrière le pivot, du côté de son défenseur : la coupe est gênée au lieu d'être aidée.",
  ].join('\n'),
  offense: { G: WING_L, SG: TOP, F: WING_R, PF: CORNER_R, C: BLOCK_L },
  defense: guarded(
    { G: WING_L, SG: TOP, F: WING_R, PF: CORNER_R, C: BLOCK_L },
    { G: [1.8, 6.0], C: [4.6, 2.2] },
  ),
  ball: 'G',
  steps: [
    { pass: { from: 'G', to: 'C' } },
    {
      moves: [
        {
          who: 'G',
          via: [
            [4.4, 6.2],
            [6.6, 5.0],
            [8.2, 3.4],
          ],
        },
      ],
      pass: { from: 'C', to: 'G' },
    },
  ],
};

export const G_OFFBALL_SPECS: readonly PlaySpec[] = [
  giveAndGo,
  ucla,
  driveRelocate,
  backdoor,
  pinDown,
  ghostScreen,
  handoff,
  scissors,
];
