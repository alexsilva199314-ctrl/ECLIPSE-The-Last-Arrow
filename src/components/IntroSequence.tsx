import { useEffect, useRef, useState } from 'react';
import introFallEclipseUrl from '../assets/images/intro_fall_eclipse_1798036514630.jpg';
import introFourGuardiansUrl from '../assets/images/intro_four_guardians_1798114638270.jpg';
import introLastArrowAltarUrl from '../assets/images/intro_last_arrow_altar_1798114641404.jpg';
import introSealedTombUrl from '../assets/images/intro_sealed_tomb_1798114641299.jpg';
import introTombAwakeningUrl from '../assets/images/intro_tomb_awakening_1798036518538.jpg';
import type { Translations } from '../i18n';

interface IntroSequenceProps {
  t: Translations;
  isCJK: boolean;
  onComplete: () => void;
  /** Optional starting timestamp (seconds) for testing/preview */
  initialTime?: number;
}

const INTRO_DURATION = 48.0;

// 6 poetic subtitle windows aligned evenly across all 5 unique visual scenes (0.8..43.4s)
const LINE_WINDOWS: Array<[number, number]> = [
  [0.8, 7.6],
  [8.0, 14.6],
  [15.0, 21.8],
  [22.2, 29.0],
  [29.4, 36.2],
  [36.6, 43.4],
];

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  hue: 'gold' | 'ember' | 'teal' | 'ash';
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const u = clamp01((x - edge0) / (edge1 - edge0));
  return u * u * (3 - 2 * u);
}

function sceneAlpha(time: number, start: number, end: number, fadeIn = 1.6, fadeOut = 1.6): number {
  if (time < start || time > end) return 0;
  const fi = smoothstep(start, start + fadeIn, time);
  const fo = 1 - smoothstep(end - fadeOut, end, time);
  return clamp01(Math.min(fi, fo));
}

export function IntroSequence({ t, isCJK, onComplete, initialTime = 0 }: IntroSequenceProps) {
  const particleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [elapsed, setElapsed] = useState(initialTime);
  const [exiting, setExiting] = useState(false);

  const finish = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setExiting(true);
    window.setTimeout(() => onCompleteRef.current(), 380);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        finish();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let curTime = initialTime;

    const particles: DustParticle[] = Array.from({ length: 78 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.012,
      vy: -0.008 - Math.random() * 0.018,
      size: i % 5 === 0 ? 3 : i % 2 === 0 ? 2 : 1.5,
      alpha: 0.22 + Math.random() * 0.62,
      phase: Math.random() * Math.PI * 2,
      hue: i % 9 === 0 ? 'ember' : i % 7 === 0 ? 'teal' : i % 6 === 0 ? 'ash' : 'gold',
    }));

    let rafId = 0;
    let lastNow = performance.now();
    let uiAccum = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      curTime += dt;
      uiAccum += dt;
      if (uiAccum >= 0.042) {
        uiAccum = 0;
        setElapsed(curTime);
      }

      const pCanvas = particleCanvasRef.current;
      if (pCanvas) {
        const pCtx = pCanvas.getContext('2d');
        if (pCtx) {
          const pw = pCanvas.width;
          const ph = pCanvas.height;
          pCtx.clearRect(0, 0, pw, ph);

          const globalParticlesAlpha =
            smoothstep(0.4, 2.2, curTime) * (1 - smoothstep(45.5, 47.8, curTime));

          if (globalParticlesAlpha > 0.01) {
            for (let i = 0; i < particles.length; i++) {
              const p = particles[i];
              p.x += (p.vx + Math.sin(curTime * 0.6 + p.phase) * 0.004) * dt;
              p.y += p.vy * dt;
              if (p.y < -0.04) {
                p.y = 1.04;
                p.x = Math.random();
              }
              if (p.x < -0.04) p.x = 1.04;
              if (p.x > 1.04) p.x = -0.04;

              const twinkle = 0.55 + Math.sin(curTime * 2.4 + p.phase) * 0.45;
              const col =
                p.hue === 'ember'
                  ? '#ff9d52'
                  : p.hue === 'teal'
                    ? '#79d9be'
                    : p.hue === 'ash'
                      ? '#c6c0b2'
                      : '#f2d080';

              pCtx.globalAlpha = p.alpha * twinkle * globalParticlesAlpha;
              pCtx.fillStyle = col;
              pCtx.fillRect(Math.round(p.x * pw), Math.round(p.y * ph), Math.round(p.size), Math.round(p.size));
            }
            pCtx.globalAlpha = 1;
          }
        }
      }

      if (curTime >= INTRO_DURATION && !completedRef.current) {
        finish();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [initialTime]);

  // === 5-SCENE TIMELINE CHOREOGRAPHY (5 100% UNIQUE BESPOKE PIXEL ART SCENES) ===
  const s1Alpha = sceneAlpha(elapsed, 0.5, 11.6, 2.2, 1.8);
  const s1Progress = clamp01(elapsed / 11.6);
  const s1Scale = 1.03 + s1Progress * 0.12;
  const s1PanY = (0.5 - s1Progress) * 1.8;

  const s2Alpha = sceneAlpha(elapsed, 10.2, 22.0, 1.8, 1.8);
  const s2Progress = clamp01((elapsed - 10.2) / 11.8);
  const s2Scale = 1.04 + s2Progress * 0.1;
  const s2PanX = -1.2 + s2Progress * 2.4;

  const s3Alpha = sceneAlpha(elapsed, 20.6, 30.2, 1.8, 1.6);
  const s3Progress = clamp01((elapsed - 20.6) / 9.6);
  const s3Scale = 1.12 - s3Progress * 0.08;
  const s3PanY = (0.5 - s3Progress) * 1.4;

  const s4Alpha = sceneAlpha(elapsed, 28.8, 37.8, 1.8, 1.6);
  const s4Progress = clamp01((elapsed - 28.8) / 9.0);
  const s4Scale = 1.04 + s4Progress * 0.1;

  const s5Alpha = sceneAlpha(elapsed, 36.4, 44.6, 1.8, 2.2);
  const s5Progress = clamp01((elapsed - 36.4) / 8.2);
  const s5Scale = 1.18 - s5Progress * 0.12;

  const titleAlpha = sceneAlpha(elapsed, 42.6, 48.0, 1.8, 1.0);

  const activeSceneId =
    elapsed >= 42.6
      ? 'title_reveal'
      : elapsed >= 36.4
        ? 'scene_05_awakening'
        : elapsed >= 28.8
          ? 'scene_04_tomb'
          : elapsed >= 20.6
            ? 'scene_03_arrow'
            : elapsed >= 10.2
              ? 'scene_02_guardians'
              : 'scene_01_fall';

  let activeLine: string | null = null;
  let activeLineAlpha = 0;
  for (let i = 0; i < LINE_WINDOWS.length && i < t.intro.lines.length; i++) {
    const [a, b] = LINE_WINDOWS[i];
    if (elapsed >= a && elapsed <= b) {
      activeLine = t.intro.lines[i];
      activeLineAlpha = sceneAlpha(elapsed, a, b, 0.85, 0.85);
      break;
    }
  }

  return (
    <div
      data-testid="intro-sequence"
      data-intro-scene={activeSceneId}
      className={`fixed inset-0 z-50 bg-[#040509] select-none overflow-hidden transition-opacity duration-400 ${
        exiting ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Widescreen cinematic stage */}
      <div className="absolute inset-0 flex items-center justify-center bg-[#040509]">
        <div className="relative w-full h-full overflow-hidden">
          {/* SCENE 01 — THE FALL */}
          {s1Alpha > 0.004 && (
            <div className="absolute inset-0 will-change-transform" style={{ opacity: s1Alpha }}>
              <img
                src={introFallEclipseUrl}
                alt="Ancient civilization vanishing beneath the golden eclipse"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover pixel-canvas"
                style={{
                  imageRendering: 'pixelated',
                  transform: `scale(${s1Scale.toFixed(4)}) translate3d(0, ${s1PanY.toFixed(2)}%, 0)`,
                }}
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 23%, rgba(255,214,122,0.22) 0%, rgba(230,175,85,0.06) 24%, rgba(4,5,9,0.25) 75%)',
                  opacity: 0.72 + Math.sin(elapsed * 2.2) * 0.25,
                }}
              />
            </div>
          )}

          {/* SCENE 02 — THE FOUR ELEMENTAL GUARDIANS (Unique artwork) */}
          {s2Alpha > 0.004 && (
            <div className="absolute inset-0 will-change-transform" style={{ opacity: s2Alpha }}>
              <img
                src={introFourGuardiansUrl}
                alt="The four colossal ancient elemental guardians standing over their sanctuaries beneath the eclipse"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover pixel-canvas"
                style={{
                  imageRendering: 'pixelated',
                  transformOrigin: '50% 48%',
                  transform: `scale(${s2Scale.toFixed(4)}) translate3d(${s2PanX.toFixed(2)}%, 0, 0)`,
                }}
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 22%, rgba(255,214,122,0.18) 0%, rgba(16,24,32,0.18) 46%, rgba(4,5,9,0.72) 100%)',
                  opacity: 0.76 + Math.sin(elapsed * 1.9) * 0.18,
                }}
              />
            </div>
          )}

          {/* SCENE 03 — THE LAST ARROW ON THE ALTAR (Unique artwork) */}
          {s3Alpha > 0.004 && (
            <div className="absolute inset-0 will-change-transform" style={{ opacity: s3Alpha }}>
              <img
                src={introLastArrowAltarUrl}
                alt="The glowing Last Arrow resting alone upon an ancient stone altar as a dark silhouette watches"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover pixel-canvas"
                style={{
                  imageRendering: 'pixelated',
                  transformOrigin: '52% 62%',
                  transform: `scale(${s3Scale.toFixed(4)}) translate3d(0, ${s3PanY.toFixed(2)}%, 0)`,
                }}
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse 46% 42% at 50% 68%, rgba(255,224,132,0.18) 0%, rgba(6,8,13,0.44) 60%, rgba(4,5,9,0.88) 100%)',
                  opacity: 0.75 + Math.sin(elapsed * 2.6) * 0.2,
                }}
              />
            </div>
          )}

          {/* SCENE 04 — THE SEALED MONUMENTAL TOMB (Unique artwork) */}
          {s4Alpha > 0.004 && (
            <div className="absolute inset-0 will-change-transform" style={{ opacity: s4Alpha }}>
              <img
                src={introSealedTombUrl}
                alt="A monumental forgotten underground stone tomb with a sealed ancient sarcophagus"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover pixel-canvas"
                style={{
                  imageRendering: 'pixelated',
                  transformOrigin: '50% 56%',
                  transform: `scale(${s4Scale.toFixed(4)})`,
                }}
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse 62% 58% at 50% 58%, rgba(240,198,112,0.14) 0%, rgba(5,7,11,0.42) 66%, rgba(4,5,9,0.86) 100%)',
                }}
              />
            </div>
          )}

          {/* SCENE 05 — THE AWAKENING (Unique artwork) */}
          {s5Alpha > 0.004 && (
            <div className="absolute inset-0 will-change-transform" style={{ opacity: s5Alpha }}>
              <img
                src={introTombAwakeningUrl}
                alt="Golden light pouring from the opened sarcophagus as the hooded archer awakens"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover pixel-canvas"
                style={{
                  imageRendering: 'pixelated',
                  transformOrigin: '60% 48%',
                  transform: `scale(${s5Scale.toFixed(4)})`,
                }}
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 66% 42%, rgba(255,228,148,0.28) 0%, rgba(230,195,115,0.08) 38%, rgba(4,5,9,0.55) 85%)',
                  opacity: 0.72 + Math.sin(elapsed * 2.8) * 0.24,
                }}
              />
            </div>
          )}

          {/* Live animated golden dust / ember / ash particle layer */}
          <canvas
            ref={particleCanvasRef}
            width={640}
            height={360}
            className="pointer-events-none absolute inset-0 w-full h-full"
          />

          {/* Cinematic letterbox framing & subtle dark-fantasy vignette */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 84% 78% at 50% 48%, rgba(0,0,0,0) 48%, rgba(3,4,8,0.72) 100%)',
            }}
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-10 sm:h-14 bg-gradient-to-b from-[#040509] via-[#040509]/85 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 sm:h-36 bg-gradient-to-t from-[#040509] via-[#040509]/88 to-transparent" />
        </div>
      </div>

      {/* POETIC SUBTITLE LINE */}
      {activeLine && activeLineAlpha > 0.01 && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-10 sm:bottom-14 flex justify-center px-6 z-20"
          style={{ opacity: activeLineAlpha }}
        >
          <p
            data-testid="intro-narration-line"
            className={`max-w-2xl px-5 py-1.5 text-center font-display text-sm sm:text-lg ${
              isCJK ? 'tracking-[0.22em]' : 'tracking-[0.16em]'
            } text-[#faf4e6] bg-[#040509]/45 drop-shadow-[0_2px_10px_rgba(0,0,0,0.98)] leading-relaxed`}
          >
            {activeLine}
          </p>
        </div>
      )}

      {/* FINAL TITLE REVEAL — ECLIPSE / THE LAST ARROW */}
      {titleAlpha > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#040509]/82 px-6 text-center"
          style={{ opacity: titleAlpha }}
        >
          <svg
            viewBox="0 0 360 144"
            className="w-[16.875rem] sm:w-[26.25rem] h-auto drop-shadow-[0_8px_28px_rgba(0,0,0,0.95)]"
            role="img"
            aria-label={t.metaTitle}
          >
            <circle cx="180" cy="44" r="28" fill="none" stroke="#e6c373" strokeWidth="1" opacity="0.38" />
            <line x1="108" y1="44" x2="144" y2="44" stroke="#e6c373" strokeWidth="1" opacity="0.55" />
            <line x1="216" y1="44" x2="252" y2="44" stroke="#e6c373" strokeWidth="1" opacity="0.55" />
            <circle cx="180" cy="44" r="21" fill="#e6c373" opacity="0.96" />
            <circle cx="180" cy="44" r="18" fill="#06080d" />
            <line x1="146" y1="44" x2="215" y2="44" stroke="#fff2c2" strokeWidth="1.5" />
            <polygon points="218,44 210,40 210,48" fill="#fff2c2" />
            <polygon points="144,44 152,41 150,44 152,47" fill="#c94b5a" />

            <text
              x="180"
              y="102"
              textAnchor="middle"
              fill="#f5eedf"
              fontFamily={isCJK ? '"Noto Serif SC", Cinzel, serif' : 'Cinzel, Georgia, serif'}
              fontSize={isCJK ? '42' : '44'}
              fontWeight="600"
              letterSpacing={isCJK ? '14' : '12'}
            >
              {t.gameTitle}
            </text>
            <line x1="94" y1="114" x2="266" y2="114" stroke="#b89b5e" strokeWidth="0.75" opacity="0.65" />
            <text
              x="180"
              y="133"
              textAnchor="middle"
              fill="#d3c9b4"
              fontFamily={isCJK ? '"Noto Sans SC", sans-serif' : 'Cinzel, Georgia, serif'}
              fontSize={isCJK ? '13' : '11.5'}
              letterSpacing={isCJK ? '6' : '4.5'}
            >
              {t.gameSubtitle}
            </text>
          </svg>
        </div>
      )}

      {/* Subtle top-right Skip control */}
      <div className="fixed top-4 right-5 z-30 flex items-center gap-2 pt-safe">
        <button
          type="button"
          data-testid="skip-intro-button"
          onClick={finish}
          className="px-3.5 py-1.5 font-mono-hud text-[0.6875rem] tracking-[0.18em] uppercase border border-[#d6c39c]/32 bg-[#0a0d14]/76 text-[#cfc7b4] hover:border-[#e6c373]/80 hover:text-[#fff2cc] transition-colors cursor-pointer"
        >
          {t.intro.skip}
        </button>
      </div>

      {/* Thin golden timeline progress hairline at bottom */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-[2px] bg-[#1a1f29] z-30">
        <div
          className="h-full bg-[#e6c373]/75"
          style={{ width: `${Math.min(100, (elapsed / INTRO_DURATION) * 100)}%` }}
        />
      </div>
    </div>
  );
}
