// Tutoriel de premier lancement : on retient qu'il a été vu (clé séparée des préférences d'affichage).
import { INDEX_KEY, TUTORIAL_KEY, type KeyValueStorage } from './localStorage';

export function isTutorialDone(storage: KeyValueStorage): boolean {
  return storage.getItem(TUTORIAL_KEY) !== null;
}

export function markTutorialDone(storage: KeyValueStorage): void {
  storage.setItem(TUTORIAL_KEY, 'done');
}

/**
 * Premier lancement : l'appareil n'a rien enregistré du tout (ni brouillon, ni système, ni
 * « tutoriel vu »). L'index de la bibliothèque, écrit à vide au démarrage, ne compte pas.
 * Un coach qui utilisait déjà l'application avant le tutoriel n'a pas à le subir.
 */
export function isFirstLaunch(storage: KeyValueStorage): boolean {
  return storage.keys().every((k) => k === INDEX_KEY);
}
