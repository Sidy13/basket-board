# Basket Board

L’ardoise tactique de basket.

Application web qui remplace l'ardoise du coach : placer les joueurs (G, SG, F, PF, C), dessiner
déplacements, passes et écrans numérotés par étape, puis **rejouer le système en animation**.

- Deux équipes, affichage en postes, numéros (1 à 5) ou croix
- Lecture animée étape par étape (pause, curseur, vitesse)
- Bibliothèque de systèmes et playbooks, export PNG, JSON, PDF et vidéo
- Partage d'un système par simple lien (sans compte ni serveur)
- Installable sur tablette et utilisable hors ligne

**En ligne :** https://sidy13.github.io/basket-board/

Les données (systèmes, playbooks) restent dans le navigateur de chaque appareil.

## Développement

```bash
npm install
npm run dev        # serveur de développement
npm run test       # tests unitaires (Vitest)
npm run test:e2e   # tests de bout en bout (Playwright)
npm run build      # build de production dans dist/
```

La documentation du projet (règles métier, architecture, décisions) est dans [CLAUDE.md](CLAUDE.md).
Chaque push sur `main` est mis en ligne automatiquement par GitHub Actions.
