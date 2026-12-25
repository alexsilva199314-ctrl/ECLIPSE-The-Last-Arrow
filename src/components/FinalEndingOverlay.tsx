import { useEffect, useRef, useState } from 'react';
import endingCatastropheTruthUrl from '../assets/images/ending_catastrophe_truth_1798036523191.jpg';
import endingDeadWorldUrl from '../assets/images/ending_dead_world_1798036522818.jpg';
import endingLastKingFinaleUrl from '../assets/images/ending_last_king_finale_1798114641585.jpg';
import endingThroneKingUrl from '../assets/images/ending_throne_king_1798036521844.jpg';
import {
  CinematicCameraController,
  clamp01,
  smootherstep,
} from '../game/ending/CinematicCameraController';
import {
  ENDING_COMPLETE_TIME,
  FinalEndingSequence,
  type EndingSnapshot,
} from '../game/ending/FinalEndingSequence';
import {
  COUNTRIES,
  formatRankingTime,
  getDefaultCountryForLocale,
} from '../game/ranking/countries';
import {
  PLAYER_NAME_MAX_LENGTH,
  sanitizeRankingInput,
  submitRankingEntry,
} from '../game/ranking/RankingService';
import type { Locale, Translations } from '../i18n';

interface FinalEndingOverlayProps {
  t: Translations;
  locale: Locale;
  isCJK: boolean;
  completionTimeSeconds: number;
  deaths: number;
  immortalUsed?: boolean;
  onEndingReachedComplete: () => void;
  onReturnToTitle: () => void;
  onNewJourney: () => void;
  onOpenRanking: (highlightEntryId?: string) => void;
  /** Replay mode triggered from the Encyclopedia (hides ranking form & returns cleanly to archive) */
  replayMode?: boolean;
  onCloseReplay?: () => void;
  /** Optional starting timestamp (seconds) for deterministic testing/inspection */
  initialTime?: number;
}

interface AshMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  warm: boolean;
}

function sceneBlend(t: number, start: number, end: number, fadeIn = 1.4, fadeOut = 1.4): number {
  if (t < start || t > end) return 0;
  const fi = smootherstep(start, start + fadeIn, t);
  const fo = 1 - smootherstep(end - fadeOut, end, t);
  return clamp01(Math.min(fi, fo));
}

export function FinalEndingOverlay({
  t,
  locale,
  isCJK,
  completionTimeSeconds,
  deaths,
  immortalUsed = false,
  onEndingReachedComplete,
  onReturnToTitle,
  onNewJourney,
  onOpenRanking,
  replayMode = false,
  onCloseReplay,
  initialTime = 0,
}: FinalEndingOverlayProps) {
  const particleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraRef = useRef(new CinematicCameraController());
  const seqRef = useRef(new FinalEndingSequence());
  const completeCbRef = useRef(onEndingReachedComplete);
  completeCbRef.current = replayMode ? () => {} : onEndingReachedComplete;

  const [playerName, setPlayerName] = useState<string>('');
  const [countryCode, setCountryCode] = useState<string>(() => getDefaultCountryForLocale(locale));
  const [submitting, setSubmitting] = useState(false);
  const [submittedEntryId, setSubmittedEntryId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [registerOpen, setRegisterOpen] = useState<boolean>(() =>
    typeof window === 'undefined' ? true : window.innerHeight >= 540
  );

  const recordedSeconds = Math.max(1, Math.round(completionTimeSeconds));

  const handleRankingSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (immortalUsed || submitting || submittedEntryId) return;

    const check = sanitizeRankingInput({
      playerName,
      countryCode,
      completionTimeSeconds: recordedSeconds,
      deaths,
    });
    if (!check.ok) {
      setSubmitError(t.ranking.invalidNameError);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const saved = await submitRankingEntry({
        playerName: check.data.playerName,
        countryCode: check.data.countryCode,
        completionTimeSeconds: recordedSeconds,
        deaths,
      });
      setSubmittedEntryId(saved.id);
    } catch {
      setSubmitError(t.ranking.submitError);
    } finally {
      setSubmitting(false);
    }
  };

  const [snapshot, setSnapshot] = useState<EndingSnapshot>(() => {
    seqRef.current.reset();
    if (initialTime > 0) {
      return seqRef.current.advance(initialTime, () => completeCbRef.current());
    }
    return seqRef.current.getSnapshot();
  });

  useEffect(() => {
    const cam = cameraRef.current;
    const seq = seqRef.current;
    cam.reset();
    seq.reset();

    if (initialTime > 0) {
      cam.setTime(initialTime);
      setSnapshot(seq.advance(initialTime, () => completeCbRef.current()));
    }

    const motes: AshMote[] = Array.from({ length: 84 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: -0.006 - Math.random() * 0.012,
      vy: 0.008 + Math.random() * 0.018,
      size: i % 5 === 0 ? 3 : i % 2 === 0 ? 2 : 1.5,
      alpha: 0.22 + Math.random() * 0.52,
      phase: Math.random() * Math.PI * 2,
      warm: i % 3 === 0,
    }));

    let rafId = 0;
    let lastNow = performance.now();
    let uiAccum = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;

      const pose = cam.advance(dt);
      const nextSnap = seq.advance(dt, () => completeCbRef.current());
      uiAccum += dt;
      if (uiAccum >= 0.042) {
        uiAccum = 0;
        setSnapshot(nextSnap);
      }

      const canvas = particleCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          const curT = nextSnap.elapsed;
          const isThroneWarm = curT < 10.6;
          const isTruth = curT >= 20.4 && curT < 29.8;
          const isFinale = curT >= 29.0;

          for (let i = 0; i < motes.length; i++) {
            const m = motes[i];
            const driftX = isThroneWarm ? Math.sin(curT * 0.8 + m.phase) * 0.006 : m.vx;
            const driftY = isThroneWarm ? -Math.abs(m.vy) * 0.65 : m.vy * (0.7 + pose.ashDrift * 0.6);
            m.x += driftX * dt;
            m.y += driftY * dt;
            if (m.x < -0.04) m.x = 1.04;
            if (m.x > 1.04) m.x = -0.04;
            if (m.y > 1.04) {
              m.y = -0.04;
              m.x = Math.random();
            }
            if (m.y < -0.04) {
              m.y = 1.04;
              m.x = Math.random();
            }

            const twinkle = 0.55 + Math.sin(curT * 2.1 + m.phase) * 0.45;
            if (isThroneWarm) {
              ctx.fillStyle = m.warm ? '#f7d586' : '#f0b86b';
            } else if (isTruth) {
              ctx.fillStyle = m.warm ? '#ffb45c' : '#e05358';
            } else if (isFinale) {
              const dx = m.x - 0.5;
              const dy = m.y - 0.52;
              const nearThrone = dx * dx + dy * dy < 0.06;
              ctx.fillStyle = nearThrone && m.warm ? '#e8c474' : '#9ca3ad';
            } else {
              ctx.fillStyle = m.warm ? '#b5aea2' : '#8a929c';
            }

            ctx.globalAlpha = m.alpha * twinkle * (isFinale ? 0.62 : 0.82);
            ctx.fillRect(Math.round(m.x * w), Math.round(m.y * h), Math.round(m.size), Math.round(m.size));
          }
          ctx.globalAlpha = 1;
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [initialTime]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (document.querySelector('[data-testid="ranking-modal"]')) {
        return;
      }
      if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') {
        if (snapshot.canSkipToFinale) {
          e.preventDefault();
          e.stopPropagation();
          cameraRef.current.setTime(ENDING_COMPLETE_TIME);
          const next = seqRef.current.skipToFinale(() => completeCbRef.current());
          setSnapshot(next);
        } else if (replayMode && e.code === 'Escape' && onCloseReplay) {
          e.preventDefault();
          e.stopPropagation();
          onCloseReplay();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [snapshot.canSkipToFinale, replayMode, onCloseReplay]);

  const elapsed = snapshot.elapsed;

  // === 4-SCENE TRUE ENDING CHOREOGRAPHY (4 100% UNIQUE BESPOKE PIXEL ART SCENES) ===
  const scene1Alpha = sceneBlend(elapsed, 0.0, 11.4, 1.4, 1.8);
  const scene1T = clamp01(elapsed / 11.4);
  const scene1Scale = 1.24 - scene1T * 0.14;

  const scene2Alpha = sceneBlend(elapsed, 9.8, 21.4, 1.8, 1.8);
  const scene2T = clamp01((elapsed - 9.8) / 11.6);
  const scene2Scale = 1.22 - scene2T * 0.19;
  const scene2PanY = (0.5 - scene2T) * 2.4;

  const scene3Alpha = sceneBlend(elapsed, 19.8, 30.2, 1.8, 1.8);
  const scene3T = clamp01((elapsed - 19.8) / 10.4);
  const scene3Scale = 1.04 + scene3T * 0.14;
  const scene3PanX = -1.2 + scene3T * 2.4;

  const scene4Alpha = smootherstep(28.6, 30.6, elapsed);
  const scene4T = clamp01((elapsed - 28.6) / 10.5);
  const scene4Scale = 1.1 - scene4T * 0.08;
  const scene4Drain = smootherstep(29.0, 35.2, elapsed);

  const activeSceneId =
    elapsed >= 28.6
      ? 'scene_04_last_king'
      : elapsed >= 19.8
        ? 'scene_03_truth'
        : elapsed >= 9.8
          ? 'scene_02_dead_world'
          : 'scene_01_throne';

  const activeLine =
    snapshot.activeLineIndex !== null
      ? t.ending.lines[snapshot.activeLineIndex] ?? null
      : null;

  return (
    <div
      data-testid="final-ending-overlay"
      data-ending-phase={snapshot.phase}
      data-ending-scene={activeSceneId}
      className="fixed inset-0 z-50 bg-[#040508] select-none overflow-hidden"
    >
      {/* Full-bleed animated 16-bit pixel-art cinematic layers */}
      <div className="absolute inset-0 bg-[#040508]">
        {/* SCENE 01 — THE THRONE */}
        {scene1Alpha > 0.004 && (
          <div className="absolute inset-0 will-change-transform" style={{ opacity: scene1Alpha }}>
            <img
              src={endingThroneKingUrl}
              alt="The hooded archer seated solemnly upon the enormous ancient throne"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover pixel-canvas"
              style={{
                imageRendering: 'pixelated',
                transformOrigin: '50% 54%',
                transform: `scale(${scene1Scale.toFixed(4)})`,
                filter: 'saturate(1.12) contrast(1.04)',
              }}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 68% 72% at 50% 54%, rgba(255,212,118,0.16) 0%, rgba(210,145,62,0.05) 48%, rgba(4,5,8,0.42) 100%)',
                opacity: 0.78 + Math.sin(elapsed * 3.1) * 0.18,
              }}
            />
          </div>
        )}

        {/* SCENE 02 — THE DEAD WORLD */}
        {scene2Alpha > 0.004 && (
          <div className="absolute inset-0 will-change-transform" style={{ opacity: scene2Alpha }}>
            <img
              src={endingDeadWorldUrl}
              alt="A vast desolate dead world with ruined cities, dried rivers, and fallen ancient guardians beneath an eclipse"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover pixel-canvas"
              style={{
                imageRendering: 'pixelated',
                transformOrigin: '50% 45%',
                transform: `scale(${scene2Scale.toFixed(4)}) translate3d(0, ${scene2PanY.toFixed(2)}%, 0)`,
                filter: 'saturate(0.84) contrast(1.05)',
              }}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(8,10,14,0.34) 0%, rgba(16,20,26,0.08) 42%, rgba(5,6,10,0.68) 100%)',
              }}
            />
          </div>
        )}

        {/* SCENE 03 — THE TRUTH */}
        {scene3Alpha > 0.004 && (
          <div className="absolute inset-0 will-change-transform" style={{ opacity: scene3Alpha }}>
            <img
              src={endingCatastropheTruthUrl}
              alt="Fragmented memory revealing the archer loosing the golden arrow beneath the crimson eclipse"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover pixel-canvas"
              style={{
                imageRendering: 'pixelated',
                transformOrigin: '45% 44%',
                transform: `scale(${scene3Scale.toFixed(4)}) translate3d(${scene3PanX.toFixed(2)}%, 0, 0)`,
              }}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 66% 24%, rgba(255,212,120,0.24) 0%, rgba(180,50,48,0.12) 34%, rgba(4,5,8,0.58) 84%)',
                opacity: 0.72 + Math.sin(elapsed * 4.2) * 0.22,
              }}
            />
          </div>
        )}

        {/* SCENE 04 — THE LAST KING (Unique pulled-back desolate cathedral finale artwork) */}
        {scene4Alpha > 0.004 && (
          <div
            className="absolute inset-0 flex items-center justify-center bg-[#040508]"
            style={{ opacity: scene4Alpha }}
          >
            <img
              src={endingLastKingFinaleUrl}
              alt="The Last King seated alone in the desolate gray cathedral hall as the final golden halo fades"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover pixel-canvas"
              style={{
                imageRendering: 'pixelated',
                transformOrigin: '50% 56%',
                transform: `scale(${scene4Scale.toFixed(4)})`,
                filter: `saturate(${(1 - scene4Drain * 0.55).toFixed(3)}) brightness(${(
                  0.96 -
                  scene4Drain * 0.24
                ).toFixed(3)}) contrast(1.06)`,
              }}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 30% 42% at 50% 56%, rgba(242,202,116,0.2) 0%, rgba(226,174,84,0.06) 38%, rgba(4,5,8,0.8) 78%)',
                opacity: 0.82 + Math.sin(elapsed * 1.4) * 0.14,
              }}
            />
          </div>
        )}

        {/* Live atmospheric ash & golden dust canvas */}
        <canvas
          ref={particleCanvasRef}
          width={640}
          height={360}
          className="pointer-events-none absolute inset-0 w-full h-full"
        />

        {/* Deep cinematic letterbox bars & solemn vignette */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 84% 78% at 50% 50%, rgba(0,0,0,0) 44%, rgba(3,4,8,0.78) 100%)',
          }}
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-12 sm:h-16 bg-gradient-to-b from-[#040508] via-[#040508]/85 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 sm:h-40 bg-gradient-to-t from-[#040508] via-[#040508]/88 to-transparent" />
      </div>

      {/* Subtle darkening veil for final revelation & title lockup */}
      <div
        className="pointer-events-none absolute inset-0 bg-[#040508]"
        style={{ opacity: snapshot.darkVeilAlpha * 0.72 }}
      />

      {/* POETIC REVELATION SUBTITLES */}
      {activeLine && snapshot.activeLineAlpha > 0.01 && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-10 sm:bottom-14 flex justify-center px-6 z-20"
          style={{ opacity: snapshot.activeLineAlpha }}
        >
          <p
            data-testid="ending-revelation-line"
            className={`max-w-2xl px-6 py-2 text-center font-display text-sm sm:text-lg ${
              isCJK ? 'tracking-[0.22em]' : 'tracking-[0.18em]'
            } text-[#fbf6ea] bg-[#040508]/55 drop-shadow-[0_2px_12px_rgba(0,0,0,1)] uppercase leading-relaxed`}
          >
            {activeLine}
          </p>
        </div>
      )}

      {/* FINAL PHRASE, TITLE LOCKUP, RANKING REGISTRATION & SOLEMN ACTIONS */}
      {(snapshot.titleAlpha > 0.01 || snapshot.finalLineAlpha > 0.01) && (
        <div
          className={`absolute inset-0 z-20 flex flex-col items-center justify-between py-6 sm:py-10 px-4 sm:px-6 text-center overflow-y-auto ${
            snapshot.actionsVisible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <div className="flex flex-col items-center shrink-0" style={{ opacity: snapshot.titleAlpha }}>
            <svg
              viewBox="0 0 360 128"
              className="w-[210px] sm:w-[310px] h-auto drop-shadow-[0_6px_26px_rgba(0,0,0,0.95)]"
              role="img"
              aria-label={t.metaTitle}
            >
              <circle cx="180" cy="36" r="21" fill="none" stroke="#d9bc7a" strokeWidth="0.9" opacity="0.45" />
              <circle cx="180" cy="36" r="15" fill="#e6c373" opacity="0.88" />
              <circle cx="180" cy="36" r="13" fill="#05060a" />
              <text
                x="180"
                y="88"
                textAnchor="middle"
                fill="#f2ebd9"
                fontFamily={isCJK ? '"Noto Serif SC", Cinzel, serif' : 'Cinzel, Georgia, serif'}
                fontSize={isCJK ? '36' : '38'}
                fontWeight="600"
                letterSpacing={isCJK ? '14' : '12'}
              >
                {t.gameTitle}
              </text>
              <line x1="100" y1="99" x2="260" y2="99" stroke="#b89b5e" strokeWidth="0.7" opacity="0.55" />
              <text
                x="180"
                y="117"
                textAnchor="middle"
                fill="#c8bfa9"
                fontFamily={isCJK ? '"Noto Sans SC", sans-serif' : 'Cinzel, Georgia, serif'}
                fontSize={isCJK ? '12' : '10.5'}
                letterSpacing={isCJK ? '6' : '4.5'}
              >
                {t.gameSubtitle}
              </text>
            </svg>
          </div>

          <div className="flex flex-col items-center gap-4 sm:gap-5 w-full max-w-md my-auto pt-3">
            <p
              data-testid="ending-final-phrase"
              style={{ opacity: snapshot.finalLineAlpha }}
              className={`max-w-2xl font-display text-sm sm:text-base ${
                isCJK ? 'tracking-[0.24em]' : 'tracking-[0.2em]'
              } text-[#f3ebd8] text-shadow-eclipse uppercase leading-relaxed`}
            >
              {t.ending.finalPhrase}
            </p>

            {snapshot.actionsVisible && replayMode && (
              <div className="pointer-events-auto flex items-center justify-center pt-2">
                <button
                  type="button"
                  data-testid="ending-replay-close"
                  onClick={() => (onCloseReplay ? onCloseReplay() : onReturnToTitle())}
                  className="px-6 py-2.5 font-display text-xs tracking-[0.2em] uppercase border border-[#e6c373]/80 bg-[#0b0e14]/90 text-[#fff3cf] hover:bg-[#e6c373]/22 transition-colors cursor-pointer"
                >
                  {t.encyclopedia.returnToEncyclopedia}
                </button>
              </div>
            )}

            {snapshot.actionsVisible && !replayMode && (
              <>
                {immortalUsed ? (
                  <div
                    data-testid="ending-ranking-immortal-blocked"
                    className="pointer-events-auto w-full border border-[#d6c39c]/32 bg-[#090d16]/90 px-4 sm:px-5 py-3.5 text-center space-y-2.5 shadow-[0_18px_46px_rgba(0,0,0,0.82)]"
                  >
                    <p className="text-xs text-[#e6c373] leading-relaxed">
                      {t.ranking.immortalBlockedNotice}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenRanking()}
                      className="px-4 py-2 font-display text-[11px] tracking-[0.16em] uppercase border border-[#d6c39c]/38 bg-[#101521] text-[#dfd6c3] hover:border-[#e6c373]/75 hover:text-[#fff2cc] transition-colors cursor-pointer"
                    >
                      {t.ranking.viewRanking}
                    </button>
                  </div>
                ) : !registerOpen && !submittedEntryId ? (
                  <div
                    data-testid="ending-ranking-collapsed"
                    className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5"
                  >
                    <button
                      type="button"
                      data-testid="open-ending-ranking-btn"
                      onClick={() => setRegisterOpen(true)}
                      className="px-4 py-2 font-display text-xs tracking-[0.18em] uppercase border border-[#e6c373]/85 bg-gradient-to-r from-[#e6c373]/22 to-[#161c2a] text-[#fff4d6] hover:border-[#fff0c2] hover:bg-[#e6c373]/30 transition-colors cursor-pointer flex items-center gap-2.5"
                    >
                      <span>{t.ranking.openRegisterButton}</span>
                      <span className="font-mono-hud text-[11px] text-[#ffe396]">
                        {formatRankingTime(recordedSeconds)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenRanking()}
                      className="px-3.5 py-2 font-display text-xs tracking-[0.16em] uppercase border border-[#d6c39c]/40 bg-[#101521]/90 text-[#dcd3c0] hover:border-[#e6c373]/75 hover:text-[#fff2cc] transition-colors cursor-pointer"
                    >
                      {t.ranking.viewRanking}
                    </button>
                  </div>
                ) : (
                <div
                  data-testid="ending-ranking-card"
                  className="pointer-events-auto w-full border border-[#d6c39c]/38 bg-[#090d16]/90 px-4 sm:px-5 py-3.5 sm:py-4 text-left shadow-[0_18px_46px_rgba(0,0,0,0.82)]"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-[#d6c39c]/18 pb-2.5 mb-3">
                    <span className="font-display text-xs tracking-[0.2em] uppercase text-[#f1e6cf]">
                      {t.ranking.registerTitle}
                    </span>
                    <div className="flex items-center gap-3 font-mono-hud text-xs">
                      <span className="text-[#ffe396]" title={t.ranking.completionTimeLabel}>
                        {formatRankingTime(recordedSeconds)}
                      </span>
                      <span className="text-[#8e8679]">
                        {t.status.deaths}: {deaths}
                      </span>
                    </div>
                  </div>

                  {submittedEntryId ? (
                    <div className="flex flex-col items-center gap-3 py-1 text-center">
                      <p
                        data-testid="ranking-submit-success"
                        className="text-xs sm:text-sm text-[#f4d78b]"
                      >
                        {t.ranking.submittedSuccess}
                      </p>
                      <button
                        type="button"
                        data-testid="ending-view-ranking-btn"
                        onClick={() => onOpenRanking(submittedEntryId)}
                        className="px-5 py-2 font-display text-xs tracking-[0.2em] uppercase border border-[#e6c373]/80 bg-[#e6c373]/16 text-[#fff4d4] hover:bg-[#e6c373]/28 transition-colors cursor-pointer"
                      >
                        {t.ranking.viewRanking}
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleRankingSubmit} className="flex flex-col gap-3">
                      <p className="text-[11px] text-[#a89f8d] leading-snug">
                        {t.ranking.anonymousNote}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label className="flex flex-col gap-1">
                          <span className="font-mono-hud text-[10px] tracking-[0.14em] uppercase text-[#a89f8d]">
                            {t.ranking.nameLabel}
                          </span>
                          <input
                            type="text"
                            data-testid="ranking-name-input"
                            value={playerName}
                            maxLength={PLAYER_NAME_MAX_LENGTH}
                            placeholder={t.ranking.namePlaceholder}
                            onChange={(e) => {
                              setPlayerName(e.target.value);
                              if (submitError) setSubmitError(null);
                            }}
                            className="w-full px-3 py-2 text-xs sm:text-sm bg-[#0f1420] border border-[#d6c39c]/32 text-[#f6efe0] placeholder:text-[#6f6b63] focus:outline-none focus:border-[#e6c373]"
                          />
                        </label>

                        <label className="flex flex-col gap-1">
                          <span className="font-mono-hud text-[10px] tracking-[0.14em] uppercase text-[#a89f8d]">
                            {t.ranking.countryLabel}
                          </span>
                          <select
                            data-testid="ranking-country-select"
                            value={countryCode}
                            onChange={(e) => setCountryCode(e.target.value)}
                            className="w-full px-3 py-2 text-xs sm:text-sm bg-[#0f1420] border border-[#d6c39c]/32 text-[#f6efe0] focus:outline-none focus:border-[#e6c373] cursor-pointer"
                          >
                            {COUNTRIES.map((c) => (
                              <option key={c.code} value={c.code} className="bg-[#0f1420] text-[#f6efe0]">
                                {c.flag} {c.names[locale]}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      {submitError && (
                        <p className="text-[11px] text-[#f08b8b]">{submitError}</p>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <button
                          type="submit"
                          data-testid="ranking-submit-btn"
                          disabled={submitting}
                          className="flex-1 py-2.5 px-4 font-display text-xs tracking-[0.18em] uppercase border border-[#e6c373]/85 bg-gradient-to-r from-[#e6c373]/22 to-[#161c2a] text-[#fff4d6] hover:border-[#fff0c2] hover:bg-[#e6c373]/30 disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          {submitting ? t.ranking.submitting : t.ranking.submitButton}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenRanking()}
                          className="py-2.5 px-3.5 font-display text-[11px] tracking-[0.16em] uppercase border border-[#d6c39c]/35 bg-[#101521] text-[#d6cdb9] hover:border-[#e6c373]/75 hover:text-[#fff2cc] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {t.ranking.viewRanking}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
                )}

                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 pt-0.5">
                  <button
                    type="button"
                    data-testid="ending-return-title"
                    onClick={onReturnToTitle}
                    className="px-5 py-2.5 font-display text-xs tracking-[0.2em] uppercase border border-[#d6c39c]/48 bg-[#0b0e14]/86 text-[#e8dfd0] hover:border-[#e6c373] hover:text-[#fff3cc] transition-colors cursor-pointer"
                  >
                    {t.ending.returnToTitle}
                  </button>
                  <button
                    type="button"
                    data-testid="ending-new-journey"
                    onClick={onNewJourney}
                    className="px-5 py-2.5 font-display text-xs tracking-[0.2em] uppercase border border-[#5f6670]/48 bg-[#090b10]/82 text-[#b5ae9f] hover:border-[#d6c39c]/70 hover:text-[#f2ebd9] transition-colors cursor-pointer"
                  >
                    {t.ending.newJourney}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Top-right Skip-to-Finale control */}
      {snapshot.canSkipToFinale && (
        <div className="fixed top-4 right-5 z-30 flex items-center gap-2 pt-safe">
          <button
            type="button"
            data-testid="skip-ending-button"
            onClick={() => {
              cameraRef.current.setTime(ENDING_COMPLETE_TIME);
              const next = seqRef.current.skipToFinale(() => completeCbRef.current());
              setSnapshot(next);
            }}
            className="px-3.5 py-1.5 font-mono-hud text-[11px] tracking-[0.18em] uppercase border border-[#d6c39c]/28 bg-[#090b11]/72 text-[#c4bca8] hover:border-[#e6c373]/75 hover:text-[#fff2cc] transition-colors cursor-pointer"
          >
            {t.intro.skip}
          </button>
        </div>
      )}
    </div>
  );
}
