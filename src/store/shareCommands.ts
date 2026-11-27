// Partage par lien (M7, règles 36 et 37) : créer le lien de l'ardoise courante, ouvrir un lien reçu.
import { t } from '../i18n';
import { usePlaybackStore } from '../playback/playbackStore';
import { decodeShare, encodeShare, LONG_LINK, sharePayload, shareUrl } from '../persistence/share';
import { openDialog, type DialogChoice } from './dialogStore';
import { confirmLeave, loadIntoBoard } from './libraryCommands';
import { useLibraryStore } from './libraryStore';
import { usePlayStore } from './playStore';
import { useUiStore } from './uiStore';

const notify = (...args: Parameters<ReturnType<typeof useUiStore.getState>['notify']>) =>
  useUiStore.getState().notify(...args);

/** Affiche le lien de l'ardoise courante : le copier, ou l'envoyer (feuille de partage du système). */
export async function shareCurrent(): Promise<void> {
  const play = usePlayStore.getState().play;
  if (play.players.length === 0) {
    notify('share.empty');
    return;
  }
  const url = shareUrl(window.location.href, await encodeShare(play));
  const canSend = typeof navigator.share === 'function';
  const choices: DialogChoice[] = [
    { id: 'copy', label: t('share.copy'), tone: 'primary' },
    ...(canSend ? [{ id: 'send', label: t('share.send') }] : []),
    { id: 'close', label: t('share.close') },
  ];
  const r = await openDialog({
    title: t('share.title'),
    message: t(url.length > LONG_LINK ? 'share.long' : 'share.message'),
    input: { label: t('share.linkLabel'), value: url, readOnly: true },
    choices,
  });
  if (r.choice === 'copy') {
    try {
      await navigator.clipboard.writeText(url);
      notify('share.copied', undefined, 'info');
    } catch {
      notify('share.copyFailed');
    }
  } else if (r.choice === 'send') {
    try {
      await navigator.share({ title: play.title || t('library.untitled'), url });
    } catch (e) {
      // Le coach a fermé la feuille de partage : ce n'est pas une erreur.
      if (!(e instanceof DOMException && e.name === 'AbortError')) notify('share.sendFailed');
    }
  }
}

/**
 * Ouvre l'ardoise contenue dans l'adresse (#play=...), comme un brouillon non enregistré :
 * rien n'est écrit dans la bibliothèque sans « Enregistrer » (règle 37).
 * Le fragment est retiré de l'adresse : un rechargement ne rouvre pas le lien.
 */
export async function openSharedLink(hash = window.location.hash): Promise<boolean> {
  const payload = sharePayload(hash);
  if (payload === null) return false;
  const { pathname, search } = window.location;
  window.history.replaceState(window.history.state, '', `${pathname}${search}`);
  const r = await decodeShare(payload);
  if (!r.ok) {
    notify(`share.error.${r.error}`);
    return false;
  }
  usePlaybackStore.getState().stop();
  if (!(await confirmLeave())) return false;
  loadIntoBoard(r.value, null);
  useLibraryStore.getState().setPanelOpen(false);
  notify('share.opened', { title: r.value.title || t('library.untitled') }, 'info');
  return true;
}
