import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './components/App';
import { initPwa } from './pwa/register';
import { initPersistence } from './store/libraryCommands';
import { openSharedLink } from './store/shareCommands';
import { initTutorial } from './store/tutorialCommands';
import '@fontsource-variable/archivo';
import './global.css';

const root = document.getElementById('root');
if (!root) throw new Error('Élément #root introuvable');

// Brouillon et préférences restaurés avant le premier rendu (CLAUDE.md 9, "Bibliothèque").
initPersistence();
initPwa();
// Premier lancement : le tutoriel s'ouvre (avant que le lien de partage éventuel soit consommé).
initTutorial();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Lien de partage (M7) : à l'ouverture, ou collé dans la barre d'adresse d'un onglet déjà ouvert.
void openSharedLink();
window.addEventListener('hashchange', () => void openSharedLink());
