import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './components/App';
import { initPersistence } from './store/libraryCommands';
import './global.css';

const root = document.getElementById('root');
if (!root) throw new Error('Élément #root introuvable');

// Brouillon et préférences restaurés avant le premier rendu (CLAUDE.md 9, "Bibliothèque").
initPersistence();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
