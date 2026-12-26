import { useEffect, useRef, useState } from 'react';
import mainMenuKeyArtUrl from '../assets/images/main_menu_eclipse_keyart_1798108033846.jpg';
import mainMenuMobilePortraitUrl from '../assets/images/main_menu_mobile_portrait_1798114641924.jpg';
import type { Locale, Translations } from '../i18n';
import { FullscreenButton } from './FullscreenButton';
import { LanguageSwitcher } from './LanguageSwitcher';

interface MainMenuProps {
  t: Translations;
  locale: Locale;
  isCJK: boolean;
  isMobile?: boolean;
  isPortrait?: boolean;
  viewportHeight?: number;
  touchControlsEnabled?: boolean;
  hasSaveData: boolean;
  postGameUnlocked: boolean;
  savedBossesDefeated: number;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  onLocaleChange: (next: Locale) => void;
  onToggleFullscreen: () => void;
  onContinue: () => void;
  onNewGame: () => void;
  onOpenBossRush: () => void;
  onOpenEncyclopedia: () => void;
  onOpenRanking: () => void;
  onOpenControls: () => void;
  onOpenSupport: () => void;
  onOpenBugReport: () => void;
}

interface MenuMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  kind: 'gold' | 'ember' | 'ash';
}

export function MainMenu({
  t,
  locale,
  isCJK,
  isMobile = false,
  isPortrait = false,
  viewportHeight = 900,
  touchControlsEnabled = false,
  hasSaveData,
  postGameUnlocked,
  savedBossesDefeated,
  isFullscreen,
  fullscreenSupported,
  onLocaleChange,
  onToggleFullscreen,
  onContinue,
  onNewGame,
  onOpenBossRush,
  onOpenEncyclopedia,
  onOpenRanking,
  onOpenControls,
  onOpenSupport,
  onOpenBugReport,
}: MainMenuProps) {
  const isMobilePortrait = isMobile && isPortrait;
  const isMobileLandscape = (isMobile && !isPortrait) || (!isPortrait && viewportHeight <= 560);
  const isCompactControl = isMobile || isMobileLandscape;
  const particleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [breath, setBreath] = useState(0);

  // Live drifting golden embers, dust motes & subtle breathing animation
  useEffect(() => {
    const motes: MenuMote[] = Array.from({ length: 64 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: -0.004 - Math.random() * 0.008,
      vy: -0.006 - Math.random() * 0.015,
      size: i % 6 === 0 ? 3 : i % 2 === 0 ? 2 : 1.5,
      alpha: 0.25 + Math.random() * 0.58,
      phase: Math.random() * Math.PI * 2,
      kind: i % 7 === 0 ? 'ember' : i % 5 === 0 ? 'ash' : 'gold',
    }));

    let rafId = 0;
    let lastNow = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      elapsed += dt;

      if (Math.floor(elapsed * 20) !== Math.floor((elapsed - dt) * 20)) {
        setBreath(elapsed);
      }

      const canvas = particleCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          for (let i = 0; i < motes.length; i++) {
            const m = motes[i];
            m.x += (m.vx + Math.sin(elapsed * 0.7 + m.phase) * 0.004) * dt;
            m.y += m.vy * dt;
            if (m.y < -0.04) {
              m.y = 1.04;
              m.x = Math.random();
            }
            if (m.x < -0.04) m.x = 1.04;
            if (m.x > 1.04) m.x = -0.04;

            const twinkle = 0.52 + Math.sin(elapsed * 2.3 + m.phase) * 0.48;
            ctx.globalAlpha = m.alpha * twinkle;
            ctx.fillStyle =
              m.kind === 'ember' ? '#ff9d52' : m.kind === 'ash' ? '#c5beb0' : '#f2cf7e';
            ctx.fillRect(Math.round(m.x * w), Math.round(m.y * h), Math.round(m.size), Math.round(m.size));
          }
          ctx.globalAlpha = 1;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isMobile) return;
    const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    setParallax({ x: nx, y: ny });
  };

  const kenBurnsScale = isMobile
    ? 1.02 + Math.sin(breath * 0.22) * 0.008
    : 1.045 + Math.sin(breath * 0.22) * 0.014;
  const shiftX = isMobile ? 0 : -parallax.x * 1.15;
  const shiftY = isMobile ? 0 : -parallax.y * 0.75;
  const coronaPulse = 0.74 + Math.sin(breath * 1.9) * 0.22;

  const savedProgressLabel = t.menu.savedProgress.replace(
    '{count}',
    String(Math.max(0, Math.min(12, savedBossesDefeated)))
  );

  return (
    <div
      data-testid="main-menu"
      onMouseMove={handleMouseMove}
      className="fixed inset-0 z-30 flex flex-col justify-between overflow-hidden bg-[#06080f] select-none"
    >
      {/* Full-bleed bespoke 16-bit dark-fantasy key art (dedicated 9:16 portrait art on vertical phones; original 16:9 widescreen art on PC & landscape) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src={isMobilePortrait ? mainMenuMobilePortraitUrl : mainMenuKeyArtUrl}
          alt="Hooded archer standing before Your Tomb beneath the blazing golden eclipse"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover pixel-canvas will-change-transform transition-transform duration-300 ease-out"
          style={{
            imageRendering: 'pixelated',
            objectPosition: isMobilePortrait ? '50% 24%' : isMobileLandscape ? '70% 42%' : '62% 46%',
            transform: `scale(${kenBurnsScale.toFixed(4)}) translate3d(${shiftX.toFixed(2)}%, ${shiftY.toFixed(2)}%, 0)`,
          }}
        />

        {/* Animated pulsing golden solar-eclipse corona shimmer aligned to portrait or widescreen eclipse */}
        <div
          className="absolute inset-0"
          style={{
            background: isMobilePortrait
              ? 'radial-gradient(circle at 50% 17%, rgba(255,210,110,0.22) 0%, rgba(240,164,66,0.08) 18%, rgba(6,8,15,0) 42%)'
              : 'radial-gradient(circle at 51% 20%, rgba(255,210,110,0.22) 0%, rgba(240,164,66,0.08) 18%, rgba(6,8,15,0) 44%)',
            opacity: coronaPulse,
          }}
        />

        {/* Measured atmospheric shadow scrim so menu typography reads cleanly without obscuring the archer or eclipse */}
        <div
          className="absolute inset-0"
          style={{
            background: isMobilePortrait
              ? 'linear-gradient(180deg, rgba(5,7,13,0.48) 0%, rgba(6,8,14,0.08) 28%, rgba(6,8,14,0.22) 50%, rgba(6,8,14,0.82) 68%, rgba(5,7,12,0.96) 100%)'
              : isMobileLandscape
                ? 'linear-gradient(95deg, rgba(6,8,14,0.88) 0%, rgba(7,10,17,0.72) 34%, rgba(8,11,18,0.14) 58%, rgba(5,7,12,0.28) 100%)'
                : 'linear-gradient(95deg, rgba(6,8,14,0.86) 0%, rgba(7,10,17,0.68) 36%, rgba(8,11,18,0.16) 62%, rgba(5,7,12,0.34) 100%)',
          }}
        />

        {/* Top & bottom cinematic vignette framing */}
        <div className="absolute inset-x-0 top-0 h-20 sm:h-24 bg-gradient-to-b from-[#05070d]/88 via-[#05070d]/36 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-24 sm:h-28 bg-gradient-to-t from-[#05070d]/94 via-[#05070d]/55 to-transparent" />

        {/* Live drifting golden dust & embers layer */}
        <canvas
          ref={particleCanvasRef}
          width={640}
          height={360}
          className="absolute inset-0 w-full h-full"
        />
      </div>

      {/* TOP HEADER BAR: Language selector on top + Fullscreen */}
      <header
        className={`relative z-20 shrink-0 w-full flex items-center justify-between pt-safe px-safe ${
          isMobilePortrait
            ? 'px-3.5 pt-3'
            : isMobileLandscape
              ? 'px-4 pt-2'
              : 'px-5 sm:px-8 pt-4 sm:pt-5'
        }`}
      >
        {!isCompactControl && (
          <div className="hidden sm:flex items-center gap-3 opacity-80">
            <span className="w-2 h-2 rotate-45 border border-[#e6c373]/75 bg-[#e6c373]/25" aria-hidden="true" />
            <span className="w-12 h-px bg-gradient-to-r from-[#e6c373]/65 to-transparent" aria-hidden="true" />
          </div>
        )}

        <div
          data-testid="main-menu-top-controls"
          className="ml-auto flex items-center gap-2"
        >
          <LanguageSwitcher
            locale={locale}
            onChange={onLocaleChange}
            labels={t.languages}
            compact={isCompactControl}
          />
          {fullscreenSupported && (
            <FullscreenButton
              isFullscreen={isFullscreen}
              onToggle={onToggleFullscreen}
              enterLabel={t.menu.enterFullscreen}
              exitLabel={t.menu.exitFullscreen}
              compact={isCompactControl}
            />
          )}
        </div>
      </header>

      {/* TITLE CREST & DARK-FANTASY NAVIGATION MENU */}
      <main
        className={`relative z-20 flex-1 min-h-0 flex overflow-y-auto ${
          isMobilePortrait
            ? 'items-end justify-center pb-3 px-4'
            : isMobileLandscape
              ? 'items-center px-5 py-1'
              : 'items-center px-6 sm:px-14 lg:px-20'
        }`}
      >
        <div
          key={locale}
          className={`animate-locale-swap w-full flex flex-col my-auto ${
            isMobilePortrait
              ? 'max-w-[268px] items-center text-center gap-3'
              : isMobileLandscape
                ? postGameUnlocked
                  ? 'max-w-[244px] items-start gap-1'
                  : 'max-w-[244px] items-start gap-2'
                : 'max-w-[390px] items-start gap-7'
          }`}
        >
          {/* Gilded Eclipse & Arrow Crest + Localized Title Lockup */}
          <div
            className={`flex flex-col ${
              isMobilePortrait
                ? 'items-center gap-1.5'
                : isMobileLandscape
                  ? 'items-start gap-1'
                  : 'items-start gap-2.5'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <svg
                viewBox="0 0 84 44"
                className={`${
                  isMobilePortrait
                    ? 'w-[44px]'
                    : isMobileLandscape
                      ? 'w-[36px]'
                      : 'w-[68px] sm:w-[78px]'
                } h-auto drop-shadow-[0_4px_18px_rgba(230,195,115,0.4)]`}
                aria-hidden="true"
              >
                <circle cx="42" cy="22" r="18" fill="none" stroke="#e6c373" strokeWidth="0.9" opacity="0.42" />
                <circle cx="42" cy="22" r="14" fill="#f0c86e" opacity="0.96" />
                <circle cx="42" cy="22" r="11.8" fill="#080b13" />
                <line x1="8" y1="22" x2="74" y2="22" stroke="#fff3c6" strokeWidth="1.5" />
                <polygon points="79,22 70,18 70,26" fill="#fff3c6" />
                <polygon points="6,22 14,19 12,22 14,25" fill="#c94b5a" />
              </svg>
              {!isMobilePortrait && (
                <div
                  className={`h-px ${
                    isMobileLandscape ? 'w-12' : 'w-16 sm:w-24'
                  } bg-gradient-to-r from-[#e6c373]/75 to-transparent`}
                />
              )}
            </div>

            <h1
              className={`font-display ${
                isMobilePortrait
                  ? 'text-[28px]'
                  : isMobileLandscape
                    ? 'text-[22px]'
                    : 'text-4xl sm:text-6xl'
              } font-semibold text-[#faf3e2] drop-shadow-[0_6px_24px_rgba(0,0,0,0.95)] leading-none ${
                isCJK
                  ? 'tracking-[0.24em]'
                  : isMobile
                    ? 'tracking-[0.16em]'
                    : 'tracking-[0.18em]'
              }`}
            >
              {t.gameTitle}
            </h1>

            <div className={`flex items-center gap-2 ${isMobilePortrait ? 'justify-center' : 'w-full'}`}>
              <span className={`h-px ${isMobile ? 'w-5' : 'w-8'} bg-[#e6c373]/75`} aria-hidden="true" />
              <p
                className={`font-display ${
                  isMobilePortrait
                    ? 'text-[10px]'
                    : isMobileLandscape
                      ? 'text-[9px]'
                      : 'text-xs sm:text-sm'
                } text-[#e4d5b4] drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] whitespace-nowrap ${
                  isCJK
                    ? 'tracking-[0.28em]'
                    : isMobile
                      ? 'tracking-[0.2em]'
                      : 'tracking-[0.28em]'
                }`}
              >
                {t.gameSubtitle}
              </p>
              {isMobilePortrait && <span className="h-px w-5 bg-[#e6c373]/75" aria-hidden="true" />}
            </div>
          </div>

          {/* Ornate Dark-Fantasy Navigation Panel */}
          <nav
            aria-label={t.menu.title}
            className={`relative w-full border border-[#d6c39c]/32 bg-[#090d15]/86 shadow-[0_18px_48px_rgba(0,0,0,0.82)] flex flex-col ${
              isMobilePortrait
                ? 'max-w-[260px] p-3 gap-2'
                : isMobileLandscape
                  ? postGameUnlocked
                    ? 'max-w-[236px] p-2 gap-1'
                    : 'max-w-[236px] p-2.5 gap-1.5'
                  : 'max-w-[320px] p-5 gap-3'
            }`}
          >
            {/* Delicate antique corner ornaments */}
            <span className="pointer-events-none absolute top-1.5 left-1.5 w-2.5 h-2.5 border-t border-l border-[#e6c373]/55" aria-hidden="true" />
            <span className="pointer-events-none absolute top-1.5 right-1.5 w-2.5 h-2.5 border-t border-r border-[#e6c373]/55" aria-hidden="true" />
            <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-2.5 h-2.5 border-b border-l border-[#e6c373]/55" aria-hidden="true" />
            <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-2.5 h-2.5 border-b border-r border-[#e6c373]/55" aria-hidden="true" />

            {/* CONTINUAR — Disabled when no save exists; highlighted when save exists */}
            <button
              type="button"
              data-testid="continue-button"
              disabled={!hasSaveData}
              aria-disabled={!hasSaveData}
              onClick={() => {
                if (hasSaveData) onContinue();
              }}
              className={`group relative w-full text-left border transition-all duration-200 flex items-center justify-between ${
                isMobileLandscape
                  ? postGameUnlocked
                    ? 'px-3 py-1 min-h-[34px]'
                    : 'px-3.5 py-2 min-h-[40px]'
                  : isMobilePortrait
                    ? 'px-4 py-2.5 min-h-[44px]'
                    : 'px-5 py-3.5'
              } ${
                hasSaveData
                  ? 'border-[#e6c373]/85 bg-gradient-to-r from-[#e6c373]/18 via-[#141a26]/92 to-[#0e131d]/92 text-[#fbf3df] hover:border-[#fff0c2] hover:bg-[#e6c373]/25 hover:shadow-[0_0_22px_rgba(230,195,115,0.22)] cursor-pointer'
                  : 'border-[#3a404c]/55 bg-[#0b0e16]/70 text-[#6e6b64] opacity-65 cursor-not-allowed'
              }`}
            >
              <span className="flex flex-col gap-0.5 min-w-0">
                <span
                  className={`font-display uppercase whitespace-nowrap ${
                    isCompactControl ? 'text-xs tracking-[0.18em]' : isCJK ? 'text-sm tracking-[0.24em]' : 'text-sm tracking-[0.22em]'
                  }`}
                >
                  {t.menu.continue}
                </span>
                <span
                  className={`font-mono-hud leading-tight ${
                    isCompactControl ? 'text-[9px] tracking-[0.04em]' : 'text-[10px] tracking-[0.1em]'
                  } ${hasSaveData ? 'text-[#d9c084]' : 'text-[#66645e]'}`}
                >
                  {hasSaveData
                    ? savedProgressLabel
                    : postGameUnlocked
                      ? t.menu.journeyCompletedHint
                      : t.menu.noSaveAvailable}
                </span>
              </span>

              {hasSaveData ? (
                <svg
                  viewBox="0 0 20 14"
                  className="w-4 h-3 shrink-0 text-[#ffe599] transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                >
                  <line x1="1" y1="7" x2="15" y2="7" stroke="currentColor" strokeWidth="1.4" />
                  <polygon points="19,7 13,3.5 13,10.5" fill="currentColor" />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 18 18"
                  className="w-3.5 h-3.5 shrink-0 text-[#5c5a55]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
                  <rect x="4" y="8" width="10" height="7" />
                  <path d="M6.5 8V6a2.5 2.5 0 0 1 5 0v2" />
                </svg>
              )}
            </button>

            {/* NOVO JOGO — Plays the Intro sequence and starts a fresh journey */}
            <button
              type="button"
              data-start="true"
              data-testid="new-game-button"
              onClick={onNewGame}
              className={`group relative w-full text-left border transition-all duration-200 flex items-center justify-between cursor-pointer ${
                isMobileLandscape
                  ? postGameUnlocked
                    ? 'px-3 py-1 min-h-[30px]'
                    : 'px-3.5 py-2 min-h-[40px]'
                  : isMobilePortrait
                    ? 'px-4 py-2.5 min-h-[44px]'
                    : 'px-5 py-3.5'
              } ${
                !hasSaveData
                  ? 'border-[#e6c373]/88 bg-gradient-to-r from-[#e6c373]/20 via-[#151b27]/94 to-[#0f141e]/94 text-[#fbf3df] hover:border-[#fff0c2] hover:bg-[#e6c373]/28 hover:shadow-[0_0_24px_rgba(230,195,115,0.26)]'
                  : 'border-[#d6c39c]/42 bg-[#101520]/86 text-[#e4dccb] hover:border-[#e6c373]/85 hover:text-[#fff3cf] hover:bg-[#171e2d]/92'
              }`}
            >
              <span
                className={`font-display uppercase whitespace-nowrap ${
                  isCompactControl ? 'text-xs tracking-[0.18em]' : isCJK ? 'text-sm tracking-[0.24em]' : 'text-sm tracking-[0.22em]'
                }`}
              >
                {t.menu.newGame}
              </span>
              <svg
                viewBox="0 0 20 14"
                className="w-4 h-3 shrink-0 text-[#e6c373] transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              >
                <line x1="1" y1="7" x2="15" y2="7" stroke="currentColor" strokeWidth="1.4" />
                <polygon points="19,7 13,3.5 13,10.5" fill="currentColor" />
              </svg>
            </button>

            {/* BOSS RUSH — Unlocked permanently after completing the game */}
            {postGameUnlocked && (
              <button
                type="button"
                data-testid="menu-boss-rush-button"
                onClick={onOpenBossRush}
                className={`group relative w-full text-left border border-[#d96d54]/62 bg-gradient-to-r from-[#d94d38]/18 via-[#14131c]/90 to-[#0d1018]/90 text-[#ffe9d6] hover:border-[#ff9b6a] hover:bg-[#d94d38]/28 hover:shadow-[0_0_20px_rgba(217,109,84,0.24)] transition-all duration-200 flex items-center justify-between cursor-pointer ${
                  isMobileLandscape
                    ? 'px-3 py-1 min-h-[30px]'
                    : isMobilePortrait
                      ? 'px-4 py-2 min-h-[40px]'
                      : 'px-5 py-3'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <svg
                    viewBox="0 0 24 24"
                    className="w-4 h-4 shrink-0 text-[#ff9364] group-hover:text-[#ffc299] transition-colors"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    aria-hidden="true"
                  >
                    <path d="M14.5 17.5L3 6V3h3l11.5 11.5" />
                    <path d="M13 19l6-6" />
                    <path d="M16 16l4 4" />
                    <path d="M19 21l2-2" />
                    <path d="M14.5 6.5L18 3h3v3l-3.5 3.5" />
                    <path d="M5 14l4 4" />
                    <path d="M7 17l-3 3" />
                  </svg>
                  <span
                    className={`font-display uppercase whitespace-nowrap ${
                      isCompactControl ? 'text-xs tracking-[0.18em]' : isCJK ? 'text-sm tracking-[0.24em]' : 'text-sm tracking-[0.22em]'
                    }`}
                  >
                    {t.menu.bossRush}
                  </span>
                </span>
                <svg
                  viewBox="0 0 20 14"
                  className="w-4 h-3 shrink-0 text-[#ff9b6a]/85 group-hover:text-[#ffd2b2] transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                >
                  <line x1="1" y1="7" x2="15" y2="7" stroke="currentColor" strokeWidth="1.4" />
                  <polygon points="19,7 13,3.5 13,10.5" fill="currentColor" />
                </svg>
              </button>
            )}

            {/* ENCICLOPÉDIA — Complete lore, intro & ending cinematics (unlocked permanently after completion) */}
            {postGameUnlocked && (
              <button
                type="button"
                data-testid="menu-encyclopedia-button"
                onClick={onOpenEncyclopedia}
                className={`group relative w-full text-left border border-[#e6c373]/48 bg-[#0f1420]/88 text-[#ebe1cd] hover:border-[#ffe599] hover:text-[#fff6dc] hover:bg-[#182032]/92 transition-all duration-200 flex items-center justify-between cursor-pointer ${
                  isMobileLandscape
                    ? 'px-3 py-1 min-h-[30px]'
                    : isMobilePortrait
                      ? 'px-4 py-2 min-h-[40px]'
                      : 'px-5 py-3'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <svg
                    viewBox="0 0 24 24"
                    className="w-4 h-4 shrink-0 text-[#e6c373]/90 group-hover:text-[#ffe599] transition-colors"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    aria-hidden="true"
                  >
                    <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11v17H4.5A2.5 2.5 0 0 0 2 22V5.5z" />
                    <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H13v17h6.5a2.5 2.5 0 0 1 2.5 2V5.5z" />
                  </svg>
                  <span
                    className={`font-display uppercase whitespace-nowrap ${
                      isCompactControl ? 'text-xs tracking-[0.18em]' : isCJK ? 'text-sm tracking-[0.24em]' : 'text-sm tracking-[0.22em]'
                    }`}
                  >
                    {t.menu.encyclopedia}
                  </span>
                </span>
                <svg
                  viewBox="0 0 20 14"
                  className="w-4 h-3 shrink-0 text-[#e6c373]/78 group-hover:text-[#ffe599] transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                >
                  <line x1="1" y1="7" x2="15" y2="7" stroke="currentColor" strokeWidth="1.4" />
                  <polygon points="19,7 13,3.5 13,10.5" fill="currentColor" />
                </svg>
              </button>
            )}

            {/* RANKING & CONTROLES — Side-by-side row so menu stays balanced even with post-game buttons unlocked */}
            <div className="w-full grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="ranking-button"
                onClick={onOpenRanking}
                className={`group relative w-full text-left border border-[#d6c39c]/36 bg-[#0d121c]/84 text-[#dcd3c0] hover:border-[#e6c373]/80 hover:text-[#fff3cf] hover:bg-[#151c2a]/92 transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer ${
                  isMobileLandscape
                    ? postGameUnlocked
                      ? 'px-2.5 py-1 min-h-[30px]'
                      : 'px-3 py-1.5 min-h-[34px]'
                    : isMobilePortrait
                      ? 'px-3 py-2 min-h-[40px]'
                      : 'px-3.5 py-3'
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4 shrink-0 text-[#e6c373]/85 group-hover:text-[#ffe599] transition-colors"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  aria-hidden="true"
                >
                  <path d="M8 21h8" />
                  <path d="M12 17v4" />
                  <path d="M7 4h10v5a5 5 0 0 1-10 0V4z" />
                  <path d="M7 6H4v2a3 3 0 0 0 3 3" />
                  <path d="M17 6h3v2a3 3 0 0 1-3 3" />
                </svg>
                <span
                  className={`font-display uppercase whitespace-nowrap ${
                    isCompactControl ? 'text-[11px] tracking-[0.14em]' : isCJK ? 'text-xs tracking-[0.2em]' : 'text-xs tracking-[0.16em]'
                  }`}
                >
                  {t.menu.ranking}
                </span>
              </button>

              <button
                type="button"
                data-testid="menu-controls-button"
                onClick={onOpenControls}
                className={`group relative w-full text-left border border-[#d6c39c]/36 bg-[#0d121c]/84 text-[#dcd3c0] hover:border-[#e6c373]/80 hover:text-[#fff3cf] hover:bg-[#151c2a]/92 transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer ${
                  isMobileLandscape
                    ? postGameUnlocked
                      ? 'px-2.5 py-1 min-h-[30px]'
                      : 'px-3 py-1.5 min-h-[34px]'
                    : isMobilePortrait
                      ? 'px-3 py-2 min-h-[40px]'
                      : 'px-3.5 py-3'
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4 shrink-0 text-[#e6c373]/85 group-hover:text-[#ffe599] transition-colors"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  aria-hidden="true"
                >
                  <rect x="2" y="6" width="20" height="12" rx="2" />
                  <path d="M6 12h4" />
                  <path d="M8 10v4" />
                  <circle cx="15.5" cy="11" r="1" fill="currentColor" />
                  <circle cx="18" cy="13" r="1" fill="currentColor" />
                </svg>
                <span
                  className={`font-display uppercase whitespace-nowrap ${
                    isCompactControl ? 'text-[11px] tracking-[0.14em]' : isCJK ? 'text-xs tracking-[0.2em]' : 'text-xs tracking-[0.16em]'
                  }`}
                >
                  {t.menu.controlsButton}
                </span>
              </button>
            </div>
          </nav>
        </div>
      </main>

      {/* BOTTOM CONTROLS BAR + BOTTOM-RIGHT ACTIONS & CREATOR CREDIT */}
      <footer
        className={`relative z-20 shrink-0 w-full pb-safe flex flex-col sm:flex-row items-center sm:justify-between gap-2 sm:gap-4 ${
          isMobilePortrait
            ? 'px-3.5 pb-2.5 pt-1'
            : isMobileLandscape
              ? 'px-4 pb-1.5 pt-0.5'
              : 'px-6 pb-4 pt-2'
        }`}
      >
        <p
          key={`hint-${locale}-${isMobile || touchControlsEnabled ? 'm' : 'd'}`}
          data-testid="menu-controls-hint"
          className={`animate-locale-swap text-[#cfc7b5]/88 text-shadow-eclipse ${
            isCompactControl
              ? 'text-[10px] tracking-[0.06em] leading-snug text-center sm:text-left max-w-[330px] sm:max-w-md'
              : 'text-[11px] sm:text-[12px] tracking-[0.08em] text-center sm:text-left'
          }`}
        >
          {isMobile || touchControlsEnabled ? t.controls.mobileHint : t.controls.hint}
        </p>

        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 shrink-0">
          <button
            type="button"
            data-testid="main-menu-bug-report-button"
            onClick={onOpenBugReport}
            className={`inline-flex items-center gap-1.5 border border-[#d6c39c]/38 bg-[#0c1018]/84 text-[#ded5c3] hover:border-[#e6c373]/85 hover:bg-[#e6c373]/14 hover:text-[#fff4d4] transition-colors cursor-pointer whitespace-nowrap ${
              isCompactControl ? 'px-2.5 py-1 text-[10px] tracking-[0.1em]' : 'px-3 py-1.5 text-[11px] tracking-[0.12em]'
            } font-display uppercase`}
          >
            <svg
              viewBox="0 0 20 20"
              className="w-3.5 h-3.5 text-[#d9936a] shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <path d="M7.5 6.5a2.5 2.5 0 0 1 5 0" />
              <rect x="6.5" y="6.5" width="7" height="8" rx="3.5" />
              <path d="M4 9h2.5M13.5 9H16M3.5 12.5h3M13.5 12.5h3M5 6.2l1.8 1.2M15 6.2l-1.8 1.2" />
            </svg>
            <span>{t.bugReport.menuButton}</span>
          </button>

          <button
            type="button"
            data-testid="main-menu-support-button"
            onClick={onOpenSupport}
            className={`inline-flex items-center gap-1.5 border border-[#e6c373]/48 bg-[#0c1018]/84 text-[#f3e6c4] hover:border-[#ffe599] hover:bg-[#e6c373]/18 hover:text-[#fff6dc] transition-colors cursor-pointer whitespace-nowrap ${
              isCompactControl ? 'px-2.5 py-1 text-[10px] tracking-[0.1em]' : 'px-3 py-1.5 text-[11px] tracking-[0.12em]'
            } font-display uppercase`}
          >
            <svg viewBox="0 0 20 20" className="w-3.5 h-3.5 text-[#e6c373] shrink-0" fill="currentColor" aria-hidden="true">
              <path d="M10 17.2l-1.2-1.1C4.5 12.2 2 9.9 2 7a4.2 4.2 0 0 1 4.3-4.2c1.4 0 2.8.7 3.7 1.8.9-1.1 2.3-1.8 3.7-1.8A4.2 4.2 0 0 1 18 7c0 2.9-2.5 5.2-6.8 9.1L10 17.2z" />
            </svg>
            <span>{t.support.menuButton}</span>
          </button>

          <p
            data-testid="main-menu-creator-credit"
            className={`text-shadow-eclipse whitespace-nowrap ${
              isMobilePortrait || isMobileLandscape
                ? 'text-[10px] tracking-[0.06em] text-[#e0d4b8]/92'
                : 'text-[11px] sm:text-xs tracking-[0.08em] text-[#e2d6bc]/92'
            }`}
          >
            {t.menu.createdByCredit}
          </p>
        </div>
      </footer>
    </div>
  );
}
