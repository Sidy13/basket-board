import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { finalHolder, possessionIssues } from '../domain/possession';
import { clampPoint } from '../domain/rules';
import { lastPosition } from '../domain/positions';
import { sample } from '../domain/timeline';
import { clampStepView, holderInView, isActionVisible, movedBefore } from '../domain/stepView';
import type { Point, TeamId } from '../domain/types';
import { registerFrameRenderer } from '../playback/engine';
import { usePlaybackStore } from '../playback/playbackStore';
import { actionShape, PLAYBACK_BAR_WIDTH } from '../rendering/actionShapes';
import { registerBoard, registerBoardSvg } from '../rendering/boardHandle';
import {
  clientToMeters,
  COURT_SIZE,
  isInsideCourt,
  TOKEN_RADIUS,
  toMeters,
  toNormalized,
  viewBox,
} from '../rendering/coords';
import { processStroke } from '../rendering/stroke';
import {
  ballActionError,
  commitPass,
  commitShot,
  commitPath,
  drawingAnchor,
  pickAction,
  placeFromPalette,
  report,
  setScreenBarAngle,
  viewStepBusy,
} from '../store/commands';
import { usePlayStore } from '../store/playStore';
import { useStrokeStore } from '../store/strokeStore';
import { isPathTool, useUiStore, type PathTool } from '../store/uiStore';
import { t } from '../i18n';
import { ActionPath } from './ActionPath';
import { Ball, BALL_OFFSET } from './Ball';
import { Court } from './Court';
import { GhostToken } from './GhostToken';
import { PlayerToken } from './PlayerToken';
import { ScreenHandle } from './ScreenHandle';
import { StepBadge } from './StepBadge';
import { StrokePreview } from './StrokePreview';
import styles from './Board.module.css';

/** Distance minimale (px) entre deux points capturés (CLAUDE.md 9). */
const MIN_SAMPLE_PX = 2;
/** En dessous, un appui-relâcher sur le porteur est un tap (passe en deux touches). */
const TAP_PX = 8;
const round = (n: number) => Math.round(n * 10000) / 10000;

interface StrokeGesture {
  kind: 'path';
  tool: PathTool;
  pointerId: number;
  playerId: string;
  lastX: number;
  lastY: number;
  points: Point[];
}

interface PassGesture {
  kind: 'pass';
  pointerId: number;
  fromId: string;
  /** Position de l'émetteur, en mètres. */
  from: Point;
  downX: number;
  downY: number;
}

/** Joueur (jeton ou fantôme) sous le point écran donné. */
function playerAt(clientX: number, clientY: number): string | null {
  for (const el of document.elementsFromPoint(clientX, clientY)) {
    const host = el.closest('[data-player-id],[data-ghost-id]');
    if (host) return host.getAttribute('data-player-id') ?? host.getAttribute('data-ghost-id');
  }
  return null;
}

export function Board() {
  const svgRef = useRef<SVGSVGElement>(null);
  const gesture = useRef<StrokeGesture | PassGesture | null>(null);
  const play = usePlayStore((s) => s.play);
  const courtType = play.court.type;
  const selectedId = useUiStore((s) => s.selectedPlayerId);
  const selectedActionIds = useUiStore((s) => s.selectedActionIds);
  const armed = useUiStore((s) => s.armed);
  const tool = useUiStore((s) => s.tool);
  const passFrom = useUiStore((s) => s.passFrom);
  const tokenStyle = useUiStore((s) => s.tokenStyle);
  const select = useUiStore((s) => s.select);
  const status = usePlaybackStore((s) => s.status);
  const cursor = usePlaybackStore((s) => s.cursor);
  const showPaths = usePlaybackStore((s) => s.showPaths);
  /** Règle 23 : pendant la lecture, le plateau est en lecture seule. */
  const playing = status !== 'idle';
  const drawing = !playing && tool !== 'select';
  const stepView = useUiStore((s) => s.stepView);
  /** Vue par étape de la mise en place ; la lecture l'ignore. */
  const view = playing ? 'all' : clampStepView(play, stepView);
  /** Une seule étape affichée : les joueurs sont montrés là où ils sont à son début. */
  const isolated = typeof view === 'number' ? view : null;
  const ballRef = useRef<SVGGElement>(null);

  const toNormalizedPoint = useCallback(
    (clientX: number, clientY: number): Point | null => {
      const svg = svgRef.current;
      const m = svg && clientToMeters(svg, clientX, clientY);
      return m ? toNormalized(m, courtType) : null;
    },
    [courtType],
  );

  useEffect(() => {
    registerBoard(toNormalizedPoint);
    registerBoardSvg(svgRef.current);
    return () => {
      registerBoard(null);
      registerBoardSvg(null);
    };
  }, [toNormalizedPoint]);

  const teamOf = useMemo(() => {
    const map = new Map<string, TeamId>();
    for (const p of play.players) map.set(p.id, p.teamId);
    return map;
  }, [play.players]);

  /**
   * Jetons en pointillés. Vue complète : fins de parcours (poignées pour le tracé suivant).
   * Vue d'une étape : joueurs déjà déplacés, à leur position au début de l'étape.
   */
  const ghosts = useMemo(() => {
    if (view === 'none') return [];
    const moved =
      isolated !== null
        ? movedBefore(play, isolated)
        : play.players.flatMap((p) => {
            const at = lastPosition(play, p.id);
            return at && (at.x !== p.start.x || at.y !== p.start.y) ? [{ playerId: p.id, at }] : [];
          });
    return moved.flatMap(({ playerId, at }) => {
      const player = play.players.find((p) => p.id === playerId);
      return player ? [{ player, at: toMeters(at, courtType) }] : [];
    });
  }, [play, courtType, view, isolated]);
  const ghostIds = useMemo(() => new Set(ghosts.map((g) => g.player.id)), [ghosts]);

  /** Barre d'écran en cours de rotation : aperçu local, le store n'est écrit qu'au relâchement. */
  const [barPreview, setBarPreview] = useState<{ id: string; angle: number } | null>(null);

  const shapes = useMemo(
    () =>
      play.actions.flatMap((action) => {
        const shown =
          action.type === 'screen' && action.id === barPreview?.id
            ? { ...action, barAngle: barPreview.angle }
            : action;
        const shape = actionShape(play, shown, courtType, playing ? PLAYBACK_BAR_WIDTH : undefined);
        return shape ? [{ action, shape }] : [];
      }),
    [play, courtType, barPreview, playing],
  );

  /** Écran seul sélectionné et affiché : il reçoit la poignée de rotation. */
  const turnable = useMemo(() => {
    if (playing || selectedActionIds.length !== 1) return null;
    const action = play.actions.find((a) => a.id === selectedActionIds[0]);
    if (!action || action.type !== 'screen' || !isActionVisible(action, view)) return null;
    return { action, path: action.path.map((p) => toMeters(p, courtType)) };
  }, [playing, selectedActionIds, play.actions, view, courtType]);

  /** Lecture : uniquement les courbes de l'étape en cours (décision 13). */
  const visibleShapes = playing
    ? showPaths
      ? shapes.filter(({ action }) => action.step === cursor?.step)
      : []
    : shapes.filter(({ action }) => isActionVisible(action, view));

  /** Règle 24 : actions incohérentes, signalées à l'écran. */
  const invalidIds = useMemo(() => new Set(possessionIssues(play).map((i) => i.actionId)), [play]);
  const endHolder = useMemo(() => finalHolder(play), [play]);
  const startHolder = play.initialBallHolderId;
  const viewHolder = useMemo(
    () => (isolated !== null ? holderInView(play, isolated) : null),
    [play, isolated],
  );

  /** Ballon porté par le jeton plein d'un joueur, selon la vue. */
  const tokenBall = (id: string) => {
    if (playing) return null;
    if (isolated !== null) return id === viewHolder ? 'initial' : null;
    if (id === startHolder) return 'initial';
    return view === 'all' && id === endHolder && !ghostIds.has(id) ? 'final' : null;
  };

  // setStepView annule la passe en attente : l'ancre suit toujours la vue affichée.
  const passFromAt = useMemo(() => {
    const p = passFrom && drawingAnchor(play, passFrom);
    return p ? toMeters(p, courtType) : null;
  }, [passFrom, play, courtType]);

  // --- Lecture animée ---------------------------------------------------------------
  // Les jetons sont déplacés directement dans le DOM à chaque frame (CLAUDE.md 9, performance).
  // React ne réécrit pas leur transform tant que leurs props ne changent pas ; à la sortie de la
  // lecture, on remet les valeurs d'origine (règle 23 : retour aux positions initiales).
  useEffect(() => {
    const svg = svgRef.current;
    const ballEl = ballRef.current;
    if (!playing || !svg) return;
    const tokens = new Map<string, { el: Element; original: string | null }>();
    for (const el of svg.querySelectorAll('[data-player-id]')) {
      const id = el.getAttribute('data-player-id');
      if (id) tokens.set(id, { el, original: el.getAttribute('transform') });
    }
    registerFrameRenderer((time) => {
      const { timeline, play: played } = usePlaybackStore.getState();
      if (!timeline || !played) return;
      const frame = sample(timeline, played, time);
      for (const [id, { el }] of tokens) {
        const p = frame.players[id];
        if (!p) continue;
        const m = toMeters(p, courtType);
        el.setAttribute('transform', `translate(${m.x} ${m.y})`);
      }
      if (ballEl) {
        if (frame.ball) {
          const m = toMeters(frame.ball, courtType);
          // Le ballon porte son décalage « à la main » : on le retire à mesure qu'il arrive au panier.
          const away = (1 - frame.ballOffset) * BALL_OFFSET;
          ballEl.setAttribute('transform', `translate(${m.x - away} ${m.y + away})`);
          ballEl.style.display = '';
        } else ballEl.style.display = 'none';
      }
    }, usePlaybackStore.getState().t);
    return () => {
      registerFrameRenderer(null);
      for (const { el, original } of tokens.values()) {
        if (original !== null) el.setAttribute('transform', original);
      }
    };
  }, [playing, courtType]);

  // --- Gestes des outils ------------------------------------------------------------

  const beginCapture = (e: PointerEvent<SVGElement>): boolean => {
    const svg = svgRef.current;
    if (!svg) return false;
    svg.setPointerCapture(e.pointerId);
    return true;
  };

  const startStroke = (e: PointerEvent<SVGElement>, playerId: string, pathTool: PathTool) => {
    const busy = viewStepBusy(pathTool, playerId);
    if (busy !== null) {
      select(playerId);
      useUiStore.getState().notify('info.viewStepBusy', { step: busy });
      return;
    }
    const anchor = drawingAnchor(usePlayStore.getState().play, playerId);
    if (!anchor || !beginCapture(e)) return;
    const start = toMeters(anchor, courtType);
    gesture.current = {
      kind: 'path',
      tool: pathTool,
      pointerId: e.pointerId,
      playerId,
      lastX: e.clientX,
      lastY: e.clientY,
      points: [start],
    };
    useStrokeStore.getState().begin([start], teamOf.get(playerId) ?? null, 'path');
  };

  /** Passe (CLAUDE.md 8.3) : glisser du porteur vers le receveur, ou toucher l'un puis l'autre. */
  const startPass = (e: PointerEvent<SVGElement>, playerId: string) => {
    const ui = useUiStore.getState();
    if (ui.passFrom) {
      const from = ui.passFrom;
      ui.setPassFrom(null);
      if (from !== playerId) commitPass(from, playerId);
      return;
    }
    const error = ballActionError('pass', playerId);
    if (error) {
      ui.notify(`error.${error}`);
      return;
    }
    const anchor = drawingAnchor(usePlayStore.getState().play, playerId);
    if (!anchor || !beginCapture(e)) return;
    const from = toMeters(anchor, courtType);
    gesture.current = {
      kind: 'pass',
      pointerId: e.pointerId,
      fromId: playerId,
      from,
      downX: e.clientX,
      downY: e.clientY,
    };
    useStrokeStore.getState().begin([from, from], teamOf.get(playerId) ?? null, 'pass');
  };

  /** Appui sur un jeton ou un fantôme avec un outil autre que Sélection. */
  const onToolStart = (e: PointerEvent<SVGElement>, playerId: string) => {
    const ui = useUiStore.getState();
    if (ui.tool === 'shot') {
      // Un tir n'a pas de tracé : toucher le tireur suffit.
      const error = ballActionError('shot', playerId);
      if (error) ui.notify(`error.${error}`);
      else commitShot(playerId);
      return;
    }
    if (ui.tool === 'pass') {
      startPass(e, playerId);
      return;
    }
    if (!isPathTool(ui.tool)) return;
    startStroke(e, playerId, ui.tool);
  };
  // Référence stable pour ne pas re-rendre les jetons (memo) à chaque rendu du plateau.
  const toolStartRef = useRef(onToolStart);
  useEffect(() => {
    toolStartRef.current = onToolStart;
  });
  const stableToolStart = useCallback(
    (e: PointerEvent<SVGElement>, playerId: string) => toolStartRef.current(e, playerId),
    [],
  );

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    const svg = svgRef.current;
    if (!g || !svg || g.pointerId !== e.pointerId) return;
    const m = clientToMeters(svg, e.clientX, e.clientY);
    if (!m) return;
    if (g.kind === 'pass') {
      useStrokeStore.getState().setPoints([g.from, m]);
      return;
    }
    if (Math.hypot(e.clientX - g.lastX, e.clientY - g.lastY) < MIN_SAMPLE_PX) return;
    const { w, h } = COURT_SIZE[courtType];
    g.points.push({ x: Math.min(w, Math.max(0, m.x)), y: Math.min(h, Math.max(0, m.y)) });
    g.lastX = e.clientX;
    g.lastY = e.clientY;
    useStrokeStore.getState().setPoints([...g.points]);
  };

  const endPass = (g: PassGesture, e: PointerEvent<SVGSVGElement>) => {
    const target = playerAt(e.clientX, e.clientY);
    if (target && target !== g.fromId) {
      commitPass(g.fromId, target);
      return;
    }
    if (Math.hypot(e.clientX - g.downX, e.clientY - g.downY) < TAP_PX) {
      const ui = useUiStore.getState();
      ui.setPassFrom(g.fromId);
      ui.notify('info.pickReceiver', undefined, 'info');
    }
  };

  const endStroke = (g: StrokeGesture) => {
    const path = processStroke(g.points);
    if (!path) {
      // Geste trop court : c'est un tap, on sélectionne le joueur.
      select(g.playerId);
      return;
    }
    const normalized = path.map((p) => {
      const n = clampPoint(toNormalized(p, courtType));
      return { x: round(n.x), y: round(n.y) };
    });
    commitPath(g.tool, g.playerId, normalized);
  };

  const endGesture = (e: PointerEvent<SVGSVGElement>, commit: boolean) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;
    gesture.current = null;
    useStrokeStore.getState().clear();
    if (!commit) return;
    if (g.kind === 'pass') endPass(g, e);
    else endStroke(g);
  };

  // --- Fond du terrain ---------------------------------------------------------------

  const onBackgroundDown = (e: PointerEvent<SVGSVGElement>) => {
    if (playing) return;
    const ui = useUiStore.getState();
    if (ui.passFrom) {
      ui.setPassFrom(null);
      return;
    }
    if (!armed) {
      select(null);
      return;
    }
    const p = toNormalizedPoint(e.clientX, e.clientY);
    if (p && isInsideCourt(p)) placeFromPalette(armed, p);
  };

  const onMove = useCallback(
    (id: string, to: Point) => report(usePlayStore.getState().movePlayer(id, to)),
    [],
  );

  const ghostLayer =
    !playing &&
    ghosts.map(({ player, at }) => (
      <GhostToken
        key={player.id}
        player={player}
        at={at}
        interactive={drawing}
        tokenStyle={tokenStyle}
        ball={
          isolated !== null
            ? player.id === viewHolder
              ? 'initial'
              : null
            : player.id === endHolder
              ? 'final'
              : null
        }
        solid={isolated !== null}
        selected={isolated !== null && player.id === selectedId}
        onSelect={isolated !== null ? select : undefined}
        onToolStart={stableToolStart}
      />
    ));

  return (
    <svg
      ref={svgRef}
      className={`${styles.board} ${armed ? styles.armed : ''} ${playing ? styles.readOnly : ''}`}
      viewBox={viewBox(courtType)}
      preserveAspectRatio="xMidYMid meet"
      onPointerDown={onBackgroundDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => endGesture(e, true)}
      onPointerCancel={(e) => endGesture(e, false)}
      role="img"
      aria-label={t('board.aria')}
    >
      <Court type={courtType} />
      {isolated === null && ghostLayer}
      {visibleShapes.map(({ action, shape }) => (
        <ActionPath
          key={action.id}
          actionId={action.id}
          type={action.type}
          shape={shape}
          teamId={teamOf.get(action.playerId) ?? 'offense'}
          selected={selectedActionIds.includes(action.id)}
          invalid={invalidIds.has(action.id)}
          interactive={!drawing && !playing}
          hideBar={playing && cursor?.phase === 'A' && action.type === 'screen'}
          onSelect={pickAction}
        />
      ))}
      {passFromAt && !playing && (
        <circle
          className={styles.passFrom}
          cx={passFromAt.x}
          cy={passFromAt.y}
          r={TOKEN_RADIUS + 0.25}
          data-pass-from={passFrom}
        />
      )}
      {isolated !== null && ghostLayer}
      {play.players
        // En vue d'une étape, un joueur déjà déplacé n'apparaît qu'à sa position du moment.
        .filter((p) => isolated === null || !ghostIds.has(p.id))
        .map((p) => (
          <PlayerToken
            key={p.id}
            player={p}
            courtType={courtType}
            selected={!playing && p.id === selectedId}
            tokenStyle={tokenStyle}
            ball={tokenBall(p.id)}
            drawing={drawing}
            onSelect={select}
            onMove={onMove}
            onToolStart={stableToolStart}
          />
        ))}
      {visibleShapes.map(({ action, shape }) => (
        <StepBadge
          key={action.id}
          actionId={action.id}
          step={action.step}
          at={shape.badge}
          selected={selectedActionIds.includes(action.id)}
          invalid={invalidIds.has(action.id)}
          onSelect={pickAction}
        />
      ))}
      {turnable && (
        <ScreenHandle
          key={turnable.action.id}
          path={turnable.path}
          angle={
            barPreview?.id === turnable.action.id
              ? barPreview.angle
              : (turnable.action.barAngle ?? 0)
          }
          onPreview={(angle) =>
            setBarPreview(angle === null ? null : { id: turnable.action.id, angle })
          }
          onCommit={(angle) => setScreenBarAngle(turnable.action.id, angle)}
        />
      )}
      {playing && (
        <g ref={ballRef} className={styles.playbackBall} data-playback-ball="">
          <Ball />
        </g>
      )}
      <StrokePreview />
    </svg>
  );
}
