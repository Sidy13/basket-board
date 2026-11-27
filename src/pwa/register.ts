// Application installable et hors ligne (M7, CLAUDE.md 9 « PWA et partage ») :
// service worker (build de production seulement), état du réseau, installation, stockage durable.
import { t } from '../i18n';
import { openDialog } from '../store/dialogStore';
import { useUiStore } from '../store/uiStore';
import { usePwaStore, type BeforeInstallPromptEvent } from './pwaStore';

function isStandalone(): boolean {
  const legacy = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return legacy || window.matchMedia('(display-mode: standalone)').matches;
}

/** iPadOS se présente comme un Mac : on le reconnaît à l'écran tactile. */
function isIos(): boolean {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  );
}

export function initPwa(): void {
  const set = usePwaStore.setState;
  window.addEventListener('online', () => set({ online: true }));
  window.addEventListener('offline', () => set({ online: false }));
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    set({ installPrompt: e as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => set({ installPrompt: null, iosHint: false }));
  set({ online: navigator.onLine, iosHint: isIos() && !isStandalone() });

  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  // Une page déjà contrôlée qui change de service worker vient de recevoir une mise à jour.
  const hadController = navigator.serviceWorker.controller !== null;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) useUiStore.getState().notify('pwa.updated', undefined, 'info');
  });
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((e: unknown) => {
    // L'ardoise reste utilisable en ligne ; seul le mode hors ligne manque.
    console.warn('Service worker non enregistré', e);
  });
}

/** Bouton « Installer » : invitation du navigateur, ou explication du geste sur iPad. */
export async function install(): Promise<void> {
  const { installPrompt, iosHint } = usePwaStore.getState();
  if (installPrompt) {
    await installPrompt.prompt();
    await installPrompt.userChoice;
    usePwaStore.setState({ installPrompt: null });
    return;
  }
  if (iosHint) {
    await openDialog({
      title: t('pwa.iosTitle'),
      message: t('pwa.iosMessage'),
      choices: [{ id: 'ok', label: t('pwa.iosOk'), tone: 'primary' }],
    });
  }
}

let persistAsked = false;

/**
 * Demande un stockage durable (le navigateur ne vide pas la bibliothèque pour faire de la place).
 * Appelé au premier enregistrement d'un système, une seule fois par session.
 */
export function requestPersistentStorage(): void {
  if (persistAsked || typeof navigator === 'undefined' || !navigator.storage?.persist) return;
  persistAsked = true;
  void navigator.storage.persist().catch(() => false);
}
