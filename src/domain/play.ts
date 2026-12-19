// Opérations pures sur une ardoise. Chaque fonction renvoie une nouvelle ardoise, jamais de mutation.
import { positionAt } from './positions';
import { holderAtStart, newPossessionIssue } from './possession';
import {
  checkAddAction,
  checkAddPlayer,
  checkBallHolder,
  clampPoint,
  isValidScreenTarget,
  isValidStep,
} from './rules';
import { normalizeBarAngle } from './screenAngle';
import { isStepTaken, normalizeSteps } from './steps';
import {
  fail,
  isPathAction,
  ok,
  type Action,
  type CourtType,
  type Play,
  type Player,
  type Point,
  type Position,
  type Result,
} from './types';

export function createEmptyPlay(id: string, nowIso: string, courtType: CourtType = 'half'): Play {
  return {
    schemaVersion: 1,
    id,
    title: '',
    court: { type: courtType, standard: 'FIBA' },
    players: [],
    initialBallHolderId: null,
    actions: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function addPlayer(play: Play, player: Player): Result<Play> {
  const error = checkAddPlayer(play, player);
  if (error) return fail(error);
  return ok({ ...play, players: [...play.players, player] });
}

/**
 * Raccroche chaque courbe à la position du joueur au début de son étape (règle 10) :
 * le premier point d'une courbe à l'étape n est la position du joueur à l'étape n - 1.
 * Appelé après toute opération qui déplace un joueur ou renumérote des étapes.
 */
export function reanchorPaths(play: Play): Play {
  let changed = false;
  const actions = play.actions.map((a) => {
    if (!isPathAction(a)) return a;
    const anchor = positionAt(play, a.playerId, a.step - 1);
    const first = a.path[0];
    if (!anchor || (first && first.x === anchor.x && first.y === anchor.y)) return a;
    changed = true;
    return { ...a, path: [anchor, ...a.path.slice(1)] };
  });
  return changed ? { ...play, actions } : play;
}

/**
 * Règle 7 (décision 19) : il n'y a pas d'outil Dribble. Un déplacement du porteur au début de
 * son étape est un dribble, tout autre déplacement est sans balle. Le type est recalculé après
 * chaque modification (passe ajoutée ou supprimée, porteur changé, renumérotation...).
 */
export function syncDribbles(play: Play): Play {
  let changed = false;
  const actions = play.actions.map((a): Action => {
    if (a.type !== 'move' && a.type !== 'dribble') return a;
    const type = holderAtStart(play, a.step) === a.playerId ? 'dribble' : 'move';
    if (type === a.type) return a;
    changed = true;
    return { ...a, type };
  });
  return changed ? { ...play, actions } : play;
}

/** Normalisation des étapes (règle 13), type des déplacements (règle 7), raccrochage des courbes. */
function finalize(play: Play): Play {
  return reanchorPaths(syncDribbles(normalizeSteps(play)));
}

/** Refuse un changement qui introduit une incohérence de possession (règles 6 à 9, 17). */
function guardPossession(before: Play, after: Play): Result<Play> {
  const issue = newPossessionIssue(before, after);
  return issue ? fail(issue.error) : ok(after);
}

/** Déplace la position initiale d'un joueur. Le point est ramené dans le terrain. */
export function movePlayer(play: Play, playerId: string, to: Point): Result<Play> {
  if (!play.players.some((p) => p.id === playerId)) return fail('UNKNOWN_PLAYER');
  const start = clampPoint(to);
  return ok(
    reanchorPaths({
      ...play,
      players: play.players.map((p) => (p.id === playerId ? { ...p, start } : p)),
    }),
  );
}

export function addAction(play: Play, action: Action): Result<Play> {
  const error = checkAddAction(play, action);
  if (error) return fail(error);
  return guardPossession(play, finalize({ ...play, actions: [...play.actions, action] }));
}

export function removeAction(play: Play, actionId: string): Result<Play> {
  return removeActions(play, [actionId]);
}

/** Supprime une ou plusieurs actions en une seule opération, puis normalise (règle 13). */
export function removeActions(play: Play, actionIds: readonly string[]): Result<Play> {
  const ids = new Set(actionIds);
  if (play.actions.filter((a) => ids.has(a.id)).length !== ids.size) return fail('UNKNOWN_ACTION');
  return ok(finalize({ ...play, actions: play.actions.filter((a) => !ids.has(a.id)) }));
}

/** Change le numéro d'étape d'une action (voir setActionsStep). */
export function setActionStep(play: Play, actionId: string, step: number): Result<Play> {
  return setActionsStep(play, [actionId], step);
}

/**
 * Place une ou plusieurs actions à la même étape, d'un seul coup : normaliser entre deux
 * déplacements changerait les numéros en cours de route. Tout ou rien : un conflit (règles 5
 * et 17) ou une incohérence de possession refuse l'ensemble.
 */
export function setActionsStep(
  play: Play,
  actionIds: readonly string[],
  step: number,
): Result<Play> {
  const ids = new Set(actionIds);
  if (play.actions.filter((a) => ids.has(a.id)).length !== ids.size) return fail('UNKNOWN_ACTION');
  if (!isValidStep(step)) return fail('INVALID_STEP');
  const moving = play.actions.filter((a) => ids.has(a.id) && a.step !== step);
  if (moving.length === 0) return ok(play);
  // Les actions déjà en place, puis celles qu'on ajoute une à une à l'étape visée.
  let target: Play = { ...play, actions: play.actions.filter((a) => !moving.includes(a)) };
  for (const action of moving) {
    if (isStepTaken(target, action.type, action.playerId, step)) {
      return fail(isPathAction(action) ? 'STEP_CONFLICT' : 'PASS_CONFLICT');
    }
    target = { ...target, actions: [...target.actions, { ...action, step }] };
  }
  return guardPossession(
    play,
    finalize({
      ...play,
      actions: play.actions.map((a) => (moving.includes(a) ? { ...a, step } : a)),
    }),
  );
}

/**
 * Règle 48 : insère une étape vide au numéro `step` (« Insérer une étape »). Les actions des étapes
 * >= step passent à l'étape suivante, notes comprises ; le numéro `step` reste libre pour y dessiner.
 * L'étape vide n'est pas stockée : elle disparaît à la prochaine normalisation (règle 13) si on n'y
 * met rien, et n'est jamais enregistrée (la forme canonique est normalisée).
 */
export function insertStep(play: Play, step: number): Result<Play> {
  if (!isValidStep(step)) return fail('INVALID_STEP');
  if (!play.actions.some((a) => a.step >= step)) return fail('INVALID_STEP');
  // Le numéro est déjà libre (étape vide en attente) : rien à décaler.
  if (!play.actions.some((a) => a.step === step)) return ok(play);
  return ok({
    ...play,
    actions: play.actions.map((a) => (a.step >= step ? { ...a, step: a.step + 1 } : a)),
    ...(play.stepNotes
      ? { stepNotes: play.stepNotes.map((n) => (n.step >= step ? { ...n, step: n.step + 1 } : n)) }
      : {}),
  });
}

/** Retire les étapes vides en attente (règle 13) : renumérote 1, 2, 3... */
export function removeEmptySteps(play: Play): Play {
  return normalizeSteps(play);
}

/**
 * Glisser-déposer d'une action (règle 47) : la place à l'étape `step`, à la position `index`
 * parmi les autres actions de cette étape (0 = en premier ; au-delà du nombre : en dernier).
 * Change l'étape et/ou l'ordre d'affichage. Même contrôles que setActionsStep : un conflit
 * (règles 5 et 17) ou une incohérence de possession refuse le déplacement.
 */
export function moveAction(
  play: Play,
  actionId: string,
  step: number,
  index: number,
): Result<Play> {
  const action = play.actions.find((a) => a.id === actionId);
  if (!action) return fail('UNKNOWN_ACTION');
  if (!isValidStep(step)) return fail('INVALID_STEP');
  const others = play.actions.filter((a) => a.id !== actionId);
  if (
    action.step !== step &&
    isStepTaken({ ...play, actions: others }, action.type, action.playerId, step)
  ) {
    return fail(isPathAction(action) ? 'STEP_CONFLICT' : 'PASS_CONFLICT');
  }
  const inStep = others.filter((a) => a.step === step);
  const at = Math.max(0, Math.min(Math.floor(index), inStep.length));
  // Position dans la liste globale : avant la première action restante de l'étape, ou après la dernière.
  const before = inStep[at];
  const position = before
    ? others.indexOf(before)
    : inStep.length > 0
      ? others.indexOf(inStep[inStep.length - 1]!) + 1
      : others.length;
  const actions = [...others.slice(0, position), { ...action, step }, ...others.slice(position)];
  if (
    actions.every(
      (a, i) =>
        a === play.actions[i] || (a.id === play.actions[i]?.id && a.step === play.actions[i]?.step),
    )
  ) {
    return ok(play);
  }
  return guardPossession(play, finalize({ ...play, actions }));
}

/**
 * Règle 6 : désigne le porteur initial (un attaquant), ou personne. Les déplacements sont
 * requalifiés (dribble ou non) ; les passes devenues incohérentes ne sont pas supprimées :
 * elles sont signalées par possessionIssues.
 */
export function setBallHolder(play: Play, playerId: string | null): Result<Play> {
  const error = checkBallHolder(play, playerId);
  if (error) return fail(error);
  if (play.initialBallHolderId === playerId) return ok(play);
  return ok(syncDribbles({ ...play, initialBallHolderId: playerId }));
}

/** Règle 11 : change ou retire la cible d'un écran. */
export function setScreenTarget(
  play: Play,
  actionId: string,
  targetId: string | null,
): Result<Play> {
  const action = play.actions.find((a) => a.id === actionId);
  if (!action || action.type !== 'screen') return fail('UNKNOWN_ACTION');
  if (targetId !== null && !isValidScreenTarget(play, action.playerId, targetId)) {
    return fail('INVALID_TARGET');
  }
  if ((action.targetPlayerId ?? null) === targetId) return ok(play);
  const updated = { ...action };
  if (targetId === null) delete updated.targetPlayerId;
  else updated.targetPlayerId = targetId;
  return ok({ ...play, actions: play.actions.map((a) => (a.id === actionId ? updated : a)) });
}

/** Règle 41 : tourne la barre d'un écran. Revenir à 0 retire le réglage. */
export function setScreenBarAngle(play: Play, actionId: string, degrees: number): Result<Play> {
  const action = play.actions.find((a) => a.id === actionId);
  if (!action || action.type !== 'screen') return fail('UNKNOWN_ACTION');
  if (!Number.isFinite(degrees)) return fail('INVALID_ANGLE');
  const angle = normalizeBarAngle(degrees);
  if ((action.barAngle ?? 0) === angle) return ok(play);
  const updated = { ...action };
  if (angle === 0) delete updated.barAngle;
  else updated.barAngle = angle;
  return ok({ ...play, actions: play.actions.map((a) => (a.id === actionId ? updated : a)) });
}

/**
 * Règle 46 : écrit (ou efface, si le texte est vide) la note d'une étape. L'étape doit exister :
 * une étape sans action disparaît à la normalisation, sa note avec elle.
 */
export function setStepNote(play: Play, step: number, text: string): Result<Play> {
  if (!isValidStep(step) || !play.actions.some((a) => a.step === step)) return fail('INVALID_STEP');
  const clean = text.trim();
  const current = play.stepNotes?.find((n) => n.step === step)?.text ?? '';
  if (clean === current) return ok(play);
  const others = (play.stepNotes ?? []).filter((n) => n.step !== step);
  const notes = (clean ? [...others, { step, text: clean }] : others).sort(
    (a, b) => a.step - b.step,
  );
  const { stepNotes, ...rest } = play;
  void stepNotes;
  return ok({ ...rest, ...(notes.length > 0 ? { stepNotes: notes } : {}) });
}

export function changePosition(play: Play, playerId: string, position: Position): Result<Play> {
  const player = play.players.find((p) => p.id === playerId);
  if (!player) return fail('UNKNOWN_PLAYER');
  if (player.position === position) return ok(play);
  const taken = play.players.some(
    (p) => p.teamId === player.teamId && p.position === position && p.id !== playerId,
  );
  if (taken) return fail('POSITION_TAKEN');
  return ok({
    ...play,
    players: play.players.map((p) => (p.id === playerId ? { ...p, position } : p)),
  });
}

/** Actions qui disparaîtraient avec le joueur (acteur ou receveur d'une passe). */
export function linkedActions(play: Play, playerId: string): Action[] {
  return play.actions.filter(
    (a) => a.playerId === playerId || (a.type === 'pass' && a.toPlayerId === playerId),
  );
}

/**
 * Règle 12 : supprimer un joueur supprime les actions qui lui sont liées.
 * Un écran qui le ciblait est conservé, seule la cible est retirée (elle est optionnelle, règle 11).
 */
export function removePlayer(play: Play, playerId: string): Result<Play> {
  if (!play.players.some((p) => p.id === playerId)) return fail('UNKNOWN_PLAYER');
  const removed = new Set(linkedActions(play, playerId).map((a) => a.id));
  const actions = play.actions
    .filter((a) => !removed.has(a.id))
    .map((a): Action => {
      if (a.type === 'screen' && a.targetPlayerId === playerId) {
        const copy = { ...a };
        delete copy.targetPlayerId;
        return copy;
      }
      return a;
    });
  return ok(
    finalize({
      ...play,
      players: play.players.filter((p) => p.id !== playerId),
      actions,
      initialBallHolderId: play.initialBallHolderId === playerId ? null : play.initialBallHolderId,
    }),
  );
}

export function clearBoard(play: Play): Play {
  // Les notes expliquent le schéma effacé : elles partent avec lui.
  const { notes, stepNotes, ...rest } = play;
  void notes;
  void stepNotes;
  return { ...rest, players: [], actions: [], initialBallHolderId: null };
}

// --- Changement de terrain -------------------------------------------------------------
//
// Demi-terrain : x = largeur (0..15 m), y = profondeur depuis la ligne de fond (0..14 m).
// Terrain complet : x = longueur (0..28 m), y = largeur (0..15 m), panier de gauche en x = 0.
// Le demi-terrain correspond à la moitié gauche du terrain complet, tournée d'un quart de tour
// (panier en haut -> panier à gauche) : full.x = half.y / 2, full.y = 1 - half.x.

export function halfToFull(p: Point): Point {
  return { x: p.y / 2, y: 1 - p.x };
}

/** Un point de la moitié droite est ramené sur la ligne médiane. */
export function fullToHalf(p: Point): { point: Point; clamped: boolean } {
  const y = p.x * 2;
  return { point: clampPoint({ x: 1 - p.y, y }), clamped: y > 1 };
}

/** Nombre de joueurs et de points de tracé qui seraient ramenés sur la ligne médiane. */
export function countClampedOnHalf(play: Play): number {
  if (play.court.type !== 'full') return 0;
  let n = 0;
  for (const p of play.players) if (fullToHalf(p.start).clamped) n++;
  for (const a of play.actions) {
    if (isPathAction(a) && a.path.some((pt) => fullToHalf(pt).clamped)) n++;
  }
  return n;
}

export function setCourtType(play: Play, type: CourtType): Play {
  if (play.court.type === type) return play;
  const convert = type === 'full' ? halfToFull : (p: Point) => fullToHalf(p).point;
  return {
    ...play,
    court: { ...play.court, type },
    players: play.players.map((p) => ({ ...p, start: convert(p.start) })),
    actions: play.actions.map((a) => (isPathAction(a) ? { ...a, path: a.path.map(convert) } : a)),
  };
}
