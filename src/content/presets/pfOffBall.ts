// Playbook « Ailier fort sans balle » : dix situations où le 4 (PF) joue sans le ballon.
// Repère de chaque système (demi-terrain, en mètres) : x de 0 à 15 (gauche à droite), y de 0
// (ligne de fond, côté panier) à 14 (ligne médiane). Panier en (7,5 ; 1,575).
// Les défenseurs ne bougent pas sauf quand leur réaction est le sujet (duck-in).
import type { PlaySpec } from './builder';

export const PF_OFFBALL_SLUG = 'pf-offball';

const N = 10;
const title = (n: number, name: string) => `4 sans balle ${n}/${N} · ${name}`;

const pickAndPop: PlaySpec = {
  slug: 'pick-and-pop',
  title: title(1, 'Pick and pop'),
  notes: [
    'Situation : écran haut pour le meneur. Le défenseur du 4 reste bas en « drop » : il protège le cercle et laisse le tir extérieur.',
    "Lecture : tant que son défenseur reste sous la ligne des lancers francs, le 4 est ouvert dès qu'il sort derrière la ligne à 3 points.",
    "Déplacement du 4 : 1) monter poser l'écran sur le défenseur du meneur, pieds fixes, contact franc. 2) Dès que le meneur est passé, ouvrir vers la balle et sortir en arrière (pop), mains cible. 3) Recevoir et tirer, ou attaquer le close-out.",
    "À éviter : sortir avant d'avoir touché le défenseur (écran manqué), ou sortir trop près du porteur : on rapproche le défenseur au lieu de l'éloigner.",
  ].join('\n'),
  offense: {
    G: [7.5, 9.4],
    SG: [12.4, 6.9],
    F: [14.1, 1.7],
    PF: [2.6, 6.9],
    C: [0.9, 1.7],
  },
  defense: {
    G: [7.5, 8.2],
    SG: [11.4, 6.0],
    F: [12.4, 2.7],
    PF: [7.2, 4.4],
    C: [2.6, 2.6],
  },
  ball: 'G',
  steps: [
    {
      moves: [
        {
          who: 'PF',
          kind: 'screen',
          target: 'G',
          via: [
            [4.2, 8.5],
            [6.3, 8.9],
          ],
        },
      ],
    },
    {
      moves: [
        {
          who: 'G',
          via: [
            [6.3, 10.2],
            [5.0, 9.3],
            [4.6, 8.2],
          ],
        },
        {
          who: 'PF',
          via: [
            [7.4, 9.9],
            [8.4, 10.3],
          ],
        },
      ],
      pass: { from: 'G', to: 'PF' },
    },
  ],
};

const shortRoll: PlaySpec = {
  slug: 'short-roll',
  title: title(2, 'Short roll'),
  notes: [
    'Situation : même écran haut, mais le défenseur du 4 monte agressivement (hedge) pour arrêter le meneur.',
    "Lecture : son défenseur est haut et dans le dos de l'écran : l'espace libre est entre la ligne des lancers francs et le cercle.",
    "Déplacement du 4 : poser l'écran, puis plonger vite derrière le défenseur qui monte, jusqu'à la ligne des lancers francs (short roll). Le meneur recule et attend que le hedge s'ouvre avant de passer.",
    "Ensuite : 4 contre 3. Lire le premier défenseur qui aide : s'il vient sur le 4, servir le coin ou le pivot ; sinon finir ou lancer un floater.",
    "À éviter : rouler jusqu'au cercle (le défenseur qui revient se retrouve devant) ou s'arrêter dans le dos du meneur.",
  ].join('\n'),
  offense: {
    G: [7.5, 9.4],
    SG: [12.4, 6.9],
    F: [14.1, 1.7],
    PF: [2.6, 6.9],
    C: [0.9, 1.7],
  },
  defense: {
    G: [5.3, 8.0],
    SG: [11.4, 6.0],
    F: [12.4, 2.7],
    PF: [6.0, 10.4],
    C: [2.6, 2.6],
  },
  ball: 'G',
  steps: [
    {
      moves: [
        {
          who: 'PF',
          kind: 'screen',
          target: 'G',
          via: [
            [4.2, 8.5],
            [6.3, 8.9],
          ],
        },
      ],
    },
    {
      moves: [
        { who: 'G', via: [[8.4, 10.4]] },
        {
          who: 'PF',
          via: [
            [6.9, 7.3],
            [7.6, 5.9],
          ],
        },
      ],
      pass: { from: 'G', to: 'PF' },
    },
  ],
};

const backdoor: PlaySpec = {
  slug: 'backdoor',
  title: title(3, 'Coupe backdoor (dans le dos du défenseur)'),
  notes: [
    "Situation : le défenseur du 4 est en déni : il se place sur la ligne de passe, bras dans l'ouverture, pour empêcher la réception sur l'aile.",
    'Lecture : un défenseur qui a la main dans la ligne de passe est mal placé pour suivre une coupe vers le panier.',
    "Déplacement du 4 : 1) reculer d'un pas vers l'extérieur pour appeler le déni. 2) Couper dans le dos du défenseur vers le cercle, main haute. Le passeur lit le déni et sert sans attendre, par-dessus.",
    'À éviter : couper sans que le passeur ait vu le déni, ou couper devant le défenseur (il intercepte).',
  ].join('\n'),
  offense: {
    G: [7.5, 9.4],
    SG: [2.6, 6.9],
    F: [0.9, 1.7],
    PF: [12.4, 6.9],
    C: [14.1, 1.7],
  },
  defense: {
    G: [6.4, 8.4],
    SG: [3.7, 6.0],
    F: [2.6, 2.6],
    PF: [11.3, 7.6],
    C: [12.5, 2.7],
  },
  ball: 'G',
  steps: [
    { moves: [{ who: 'PF', via: [[13.3, 7.9]] }] },
    {
      moves: [
        {
          who: 'PF',
          via: [
            [12.7, 5.5],
            [10.8, 3.6],
            [8.8, 2.4],
          ],
        },
      ],
      pass: { from: 'G', to: 'PF' },
    },
  ],
};

const giveAndGo: PlaySpec = {
  slug: 'passe-et-coupe',
  title: title(4, 'Passe et coupe (give and go)'),
  notes: [
    "Situation : le 4 a la balle sur l'aile et la renvoie au meneur au sommet.",
    'Lecture : après la passe, son défenseur se tourne vers la balle et perd le 4 de vue.',
    'Déplacement du 4 : passer, puis couper tout de suite vers le panier dans le dos du défenseur, main cible. Le meneur rend la balle sur la ligne de coupe, devant le 4.',
    'Si la passe ne vient pas : continuer la coupe, puis sortir vers le coin faible pour remplir la place libre (fill).',
    "À éviter : regarder la balle après la passe, ou rester sur l'aile : la défense se remet en place sans effort.",
  ].join('\n'),
  offense: {
    G: [7.5, 9.4],
    SG: [2.6, 6.9],
    F: [0.9, 1.7],
    PF: [12.4, 6.9],
    C: [14.1, 1.7],
  },
  defense: {
    G: [6.4, 8.5],
    SG: [3.7, 6.0],
    F: [2.6, 2.6],
    PF: [11.0, 6.3],
    C: [12.5, 2.7],
  },
  ball: 'PF',
  steps: [
    { pass: { from: 'PF', to: 'G' } },
    {
      moves: [
        {
          who: 'PF',
          via: [
            [11.9, 5.0],
            [9.9, 3.2],
            [8.7, 2.3],
          ],
        },
      ],
      pass: { from: 'G', to: 'PF' },
    },
  ],
};

const drift: PlaySpec = {
  slug: 'drift',
  title: title(5, 'Drift : glisser vers le coin'),
  notes: [
    "Situation : le meneur attaque du sommet vers l'aile du 4 (drive central côté fort). Le défenseur du 4 est prêt à aider.",
    "Lecture : le drive arrive sur la position du 4. S'il reste sur l'aile, il gêne la ligne de drive et la passe vers lui traverse la zone d'aide.",
    "Déplacement du 4 : drift. Il glisse le long de la ligne à 3 points vers le coin, derrière la ligne. Il libère l'espace du drive, ouvre un angle de passe (kick out) et éloigne son défenseur de la raquette.",
    "À éviter : monter vers le porteur (on referme l'espace) ou descendre sur la ligne de drive.",
  ].join('\n'),
  offense: {
    G: [7.5, 9.4],
    SG: [2.6, 6.9],
    F: [0.9, 1.7],
    PF: [12.4, 6.9],
    C: [5.5, 2.2],
  },
  defense: {
    G: [8.2, 8.1],
    SG: [3.7, 6.0],
    F: [2.6, 2.6],
    PF: [10.6, 4.4],
    C: [6.3, 3.5],
  },
  ball: 'G',
  steps: [
    {
      moves: [
        {
          who: 'G',
          via: [
            [9.4, 9.0],
            [10.9, 7.9],
            [10.4, 6.3],
          ],
        },
        {
          who: 'PF',
          via: [
            [13.4, 4.5],
            [14.1, 1.9],
          ],
        },
      ],
    },
    { pass: { from: 'G', to: 'PF' } },
  ],
};

const lift: PlaySpec = {
  slug: 'lift',
  title: title(6, 'Lift : remonter du coin'),
  notes: [
    "Situation : l'ailier côté fort attaque la ligne de fond. Le 4 est dans le coin de ce côté.",
    "Lecture : le drive baseline arrive sur le coin. Rester dans le coin, c'est gêner la ligne de drive et offrir une passe que le défenseur en aide ferme facilement.",
    "Déplacement du 4 : lift. Il remonte le long de la ligne de touche vers l'aile que le porteur vient de quitter, pour offrir un angle de passe dégagé. Il reçoit en mouvement, prêt à tirer ou à attaquer le close-out.",
    "À éviter : rester dans le coin, ou monter trop tard : la passe de sortie est alors lue par l'aide.",
  ].join('\n'),
  offense: {
    G: [7.5, 9.4],
    SG: [2.6, 6.9],
    F: [12.4, 6.9],
    PF: [14.1, 1.7],
    C: [5.5, 2.2],
  },
  defense: {
    G: [7.5, 8.2],
    SG: [3.7, 6.0],
    F: [11.2, 7.9],
    PF: [10.3, 2.6],
    C: [6.3, 3.5],
  },
  ball: 'F',
  steps: [
    {
      moves: [
        {
          who: 'F',
          via: [
            [12.0, 5.2],
            [11.5, 3.4],
          ],
        },
        {
          who: 'PF',
          via: [
            [13.6, 4.4],
            [12.6, 6.9],
          ],
        },
      ],
    },
    { pass: { from: 'F', to: 'PF' } },
  ],
};

const dunker: PlaySpec = {
  slug: 'dunker',
  title: title(7, 'Dunker spot depuis l’aile faible'),
  notes: [
    "Situation : l'ailier côté fort attaque la ligne de fond. Le 4 est sur l'aile opposée (côté faible) et son défenseur regarde la balle.",
    'Lecture : le défenseur du pivot quitte le coin pour stopper le drive. Le dunker spot (ligne de fond, juste hors de la raquette, côté faible) reste libre.',
    "Déplacement du 4 : descendre de l'aile faible vers la ligne de fond (sink) et s'arrêter dans le dunker spot, hors de la raquette (règle des 3 secondes), mains cible. Il finit au cercle sur la passe du porteur.",
    "À éviter : descendre trop tôt (son défenseur le suit) ou entrer dans la raquette : l'espace du drive se ferme.",
  ].join('\n'),
  offense: {
    G: [7.5, 9.4],
    SG: [14.1, 1.7],
    F: [12.4, 6.9],
    PF: [2.6, 6.9],
    C: [0.9, 1.7],
  },
  defense: {
    G: [7.5, 8.2],
    SG: [12.4, 2.9],
    F: [11.3, 7.9],
    PF: [3.6, 6.0],
    C: [7.2, 4.0],
  },
  ball: 'F',
  steps: [
    {
      moves: [
        {
          who: 'F',
          via: [
            [11.9, 5.3],
            [10.6, 3.9],
            [9.0, 3.0],
          ],
        },
        {
          who: 'PF',
          via: [
            [3.0, 4.2],
            [4.4, 1.2],
          ],
        },
      ],
    },
    { pass: { from: 'F', to: 'PF' } },
  ],
};

const flash: PlaySpec = {
  slug: 'flash',
  title: title(8, 'Flash au poste haut'),
  notes: [
    "Situation : balle sur l'aile, défense en aide dans la raquette. Le défenseur du 4 est décollé côté faible.",
    'Lecture : la ligne des lancers francs est entre le ballon et les défenseurs en aide : un joueur qui y arrive reçoit face au panier avec du temps.',
    "Déplacement du 4 : flash. Depuis le côté faible, couper vers la balle jusqu'au milieu de la ligne des lancers francs, recevoir en équilibre, face au panier. Il voit tout le terrain : tirer, attaquer, ou servir un coupeur.",
    "Ici : le 4 reçoit, puis sert l'arrière qui coupe au cercle (passe et coupe depuis le poste haut).",
    "À éviter : rester planté à l'aile faible, ou recevoir sans voir la défense.",
  ].join('\n'),
  offense: {
    G: [12.4, 6.9],
    SG: [7.5, 9.4],
    F: [14.1, 1.7],
    PF: [4.4, 8.6],
    C: [0.9, 1.7],
  },
  defense: {
    G: [11.5, 8.0],
    SG: [7.5, 8.2],
    F: [12.5, 2.7],
    PF: [5.3, 5.6],
    C: [2.6, 2.6],
  },
  ball: 'G',
  steps: [
    {
      moves: [
        {
          who: 'PF',
          via: [
            [5.8, 7.2],
            [7.4, 6.2],
          ],
        },
      ],
      pass: { from: 'G', to: 'PF' },
    },
    {
      moves: [
        {
          who: 'SG',
          via: [
            [9.0, 7.6],
            [8.6, 4.0],
            [8.0, 2.4],
          ],
        },
      ],
      pass: { from: 'PF', to: 'SG' },
    },
  ],
};

const duckIn: PlaySpec = {
  slug: 'duck-in',
  title: title(9, 'Duck-in contre un petit (switch)'),
  notes: [
    "Situation : après un switch, un petit défenseur (l'arrière) se retrouve sur le 4.",
    "Lecture : un mismatch se joue vite dans la raquette, avant que la défense ne revienne en arrière (switch retour) ou n'envoie de l'aide.",
    "Déplacement du 4 : duck-in. Descendre tout de suite de l'aile vers le bloc proche, plaquer le défenseur dans le dos (seal) en le gardant du côté haut, bras en cible, et recevoir près du cercle pour finir ou ressortir.",
    "À éviter : appeler la balle trop haut, hors de la raquette : on perd l'avantage de taille.",
  ].join('\n'),
  offense: {
    G: [7.5, 9.4],
    SG: [12.4, 6.9],
    F: [14.1, 1.7],
    PF: [2.6, 6.9],
    C: [0.9, 1.7],
  },
  defense: {
    G: [8.5, 8.2],
    SG: [3.6, 6.0],
    F: [12.5, 2.7],
    PF: [11.4, 6.0],
    C: [2.6, 2.6],
  },
  ball: 'G',
  steps: [
    {
      moves: [
        {
          who: 'PF',
          via: [
            [3.5, 4.6],
            [5.2, 2.7],
          ],
        },
        {
          who: 'SG',
          side: 'defense',
          via: [
            [4.0, 4.6],
            [4.4, 4.2],
          ],
        },
      ],
      pass: { from: 'G', to: 'PF' },
    },
  ],
};

const pinDown: PlaySpec = {
  slug: 'pin-down',
  title: title(10, 'Écran vers le bas puis sortie (pin-down)'),
  notes: [
    "Situation : jeu de base pour libérer un tireur. Le 4 pose un écran vers le bas (pin-down) pour l'arrière.",
    "Lecture : si le défenseur de l'arrière le suit dans le dos (trail), l'arrière reçoit en sortie d'écran. Si les deux défenseurs switchent, le 4 plonge au cercle (slip) contre un petit.",
    "Déplacement du 4 : 1) descendre poser l'écran à la hauteur de la raquette, dos au défenseur de l'arrière, bien large. 2) Tenir l'écran jusqu'au passage de l'arrière. 3) Sortir vers l'extérieur pour offrir une deuxième option si l'arrière ne tire pas.",
    "À éviter : bouger avant que l'arrière soit passé, ou poser l'écran trop haut : le défenseur passe devant.",
  ].join('\n'),
  offense: {
    G: [7.5, 9.4],
    SG: [5.4, 2.0],
    F: [12.4, 6.9],
    PF: [4.4, 8.6],
    C: [14.1, 1.7],
  },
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
            [3.9, 3.4],
            [3.4, 5.2],
            [2.9, 6.9],
          ],
        },
      ],
      pass: { from: 'G', to: 'SG' },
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
      pass: { from: 'SG', to: 'PF' },
    },
  ],
};

export const PF_OFFBALL_SPECS: readonly PlaySpec[] = [
  pickAndPop,
  shortRoll,
  backdoor,
  giveAndGo,
  drift,
  lift,
  dunker,
  flash,
  duckIn,
  pinDown,
];
