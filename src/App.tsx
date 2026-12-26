/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { ArrowCursor } from './components/ArrowCursor';
import { BossRushModal } from './components/BossRushModal';
import { BugReportModal } from './components/BugReportModal';
import { ControlsModal } from './components/ControlsModal';
import { EncyclopediaModal, type EncyclopediaTab } from './components/EncyclopediaModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FinalEndingOverlay } from './components/FinalEndingOverlay';
import { FullscreenButton } from './components/FullscreenButton';
import { IntroSequence } from './components/IntroSequence';
import { MainMenu } from './components/MainMenu';
import { MemorialModal } from './components/MemorialModal';
import { MemoryJournalModal } from './components/MemoryJournalModal';
import { MobileTouchControls } from './components/MobileTouchControls';
import { OfflineIndicator } from './components/OfflineIndicator';
import { RankingModal, type RankingTab } from './components/RankingModal';
import { SupportModal } from './components/SupportModal';
import { TouchLayoutEditor } from './components/TouchLayoutEditor';
import {
  formatGamepadButtonLabel,
  formatKeyCodeLabel,
  loadControlConfig,
  replaceBracketedKeyPrompt,
  saveControlConfig,
  type ControlConfig,
} from './game/controls/ControlConfig';
import { GameEngine } from './game/engine';
import { useDeviceMode } from './game/managers/DeviceModeManager';
import { InterfaceManager, type InterfaceSnapshot } from './game/managers/InterfaceManager';
import { NarrativeManager } from './game/narrative/NarrativeManager';
import {
  BOSS_RUSH_ORDER,
  computeElementalProgress,
  ELEMENT_ORDER,
  ELEMENTAL_PATHS,
} from './game/progression/ElementalProgressionManager';
import {
  isAchievementId,
  loadUnlockedAchievements,
} from './game/progression/MasterySeals';
import { formatSplitTimeMs } from './game/ranking/countries';
import type { ElementId, HudSnapshot } from './game/types';
import {
  detectInitialLocale,
  getTranslations,
  saveLocale,
  type Locale,
  type LoreId,
} from './i18n';

const ELEMENT_COLORS: Record<ElementId, string> = {
  earth: '#e6c373',
  nature: '#76e6c1',
  water: '#6bc5e8',
  fire: '#ff9e44',
};

function formatTime(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

const TOUCH_CONTROLS_STORAGE_KEY = 'eclipse_touch_controls_enabled';
const TIMER_HUD_STORAGE_KEY = 'eclipse_show_timer_hud';

function readInitialTouchControlsEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const touchParam = params.get('touch');
    if (touchParam === '1' || touchParam === 'true') return true;
    if (touchParam === '0' || touchParam === 'false') return false;
    const stored = window.localStorage.getItem(TOUCH_CONTROLS_STORAGE_KEY);
    if (stored !== null) return stored === 'true';
    const hasTouch =
      navigator.maxTouchPoints > 0 ||
      window.matchMedia?.('(pointer: coarse)').matches === true;
    const isMobileViewport = Math.min(window.innerWidth, window.innerHeight) <= 760;
    return hasTouch && isMobileViewport;
  } catch {
    return false;
  }
}

function readInitialShowTimerHud(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(TIMER_HUD_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function AppContent() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const interfaceRef = useRef<InterfaceManager | null>(null);

  const [locale, setLocale] = useState<Locale>(() => detectInitialLocale());
  const device = useDeviceMode();
  const [touchControlsEnabled, setTouchControlsEnabled] = useState<boolean>(() =>
    readInitialTouchControlsEnabled()
  );
  const [showTimerHud, setShowTimerHud] = useState<boolean>(() => readInitialShowTimerHud());
  const [mobileTouchHintDismissed, setMobileTouchHintDismissed] = useState(false);
  const [confirmModal, setConfirmModal] = useState<
    null | { kind: 'new-game' } | { kind: 'restart'; resumeOnCancel: boolean }
  >(null);
  const [rankingOpen, setRankingOpen] = useState(false);
  const [rankingInitialTab, setRankingInitialTab] = useState<RankingTab>('all');
  const [rankingHighlightId, setRankingHighlightId] = useState<string | null>(null);
  const [encyclopediaOpen, setEncyclopediaOpen] = useState(false);
  const [encyclopediaTab, setEncyclopediaTab] = useState<EncyclopediaTab>('memorials');
  const [endingPreviewOpen, setEndingPreviewOpen] = useState(false);
  const [controlConfig, setControlConfig] = useState<ControlConfig>(() => loadControlConfig());
  const [controlsOpen, setControlsOpen] = useState(false);
  const [touchEditorOpen, setTouchEditorOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [bugReportOpen, setBugReportOpen] = useState(false);

  const [ui, setUi] = useState<InterfaceSnapshot>(() => {
    const params =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const autostart =
      params?.get('autostart') === '1' ||
      params?.get('demo_throne') === '1' ||
      params?.get('demo_throne_edge') === '1' ||
      params?.get('demo_hub_complete') === '1' ||
      params?.get('demo_tomb') === '1' ||
      params?.get('demo_drain') === '1' ||
      params?.get('demo_journal') === '1' ||
      params?.get('demo_boss_rush') === '1' ||
      params?.get('demo_boss_rush_victory') === '1' ||
      Boolean(params?.get('demo_boss')) ||
      Boolean(params?.get('demo_death')) ||
      Boolean(params?.get('demo_memorial'));
    return {
      policy: {
        screenState: autostart ? 'playing' : 'title',
        showLanguageSelector: !autostart,
        showUtilityControls: autostart,
        showFullscreenButton: true,
        allowCustomCursor: autostart,
        hideSystemCursorInPlay: autostart,
      },
      isFullscreen: false,
      fullscreenSupported: true,
    };
  });

  const [introMode, setIntroMode] = useState<null | 'new-game' | 'demo-preview' | 'encyclopedia-preview'>(() => {
    const params =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    return params?.get('demo_intro') === '1' ? 'demo-preview' : null;
  });

  const demoTimeOffset = (() => {
    const params =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const raw = params?.get('t');
    const parsed = raw ? Number.parseFloat(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  })();

  const [hud, setHud] = useState<HudSnapshot>(() => {
    const params =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const isDemoDeath = Boolean(params?.get('demo_death'));
    const isDemoEnding = params?.get('demo_ending') === '1';
    const isAutostart =
      params?.get('autostart') === '1' ||
      params?.get('demo_throne') === '1' ||
      params?.get('demo_throne_edge') === '1' ||
      params?.get('demo_hub_complete') === '1' ||
      params?.get('demo_tomb') === '1' ||
      params?.get('demo_drain') === '1' ||
      params?.get('demo_journal') === '1' ||
      params?.get('demo_boss_rush') === '1' ||
      params?.get('demo_boss_rush_victory') === '1' ||
      Boolean(params?.get('demo_boss')) ||
      Boolean(params?.get('demo_memorial'));
    const initialNarrative = new NarrativeManager();
    const initialDefeated = initialNarrative.getDefeatedBosses();
    return {
      screenState: isDemoEnding
        ? 'ending'
        : isDemoDeath
          ? 'gameover'
          : isAutostart
            ? 'playing'
            : 'title',
      arrowState: 'held',
      playerAlive: !isDemoDeath,
      currentBiome: 'sanctuary',
      activeBoss: null,
      defeatedBosses: initialDefeated,
      unlockedPassages: initialNarrative.getUnlockedPassages(),
      elementalProgress: computeElementalProgress(initialDefeated),
      allGuardiansDefeated: initialDefeated.length >= 12,
      endingCompleted: initialNarrative.hasCompletedEnding(),
      deaths: initialNarrative.getSavedDeaths(),
      elapsedSeconds: initialNarrative.getSavedElapsedSeconds(),
      bestTimeSeconds: null,
      zoneBanner: null,
      passageBanner: null,
      sealedPassageHint: null,
      interactPrompt: null,
      interactTargetKind: null,
      loreOverlay: null,
      memorialOverlay: null,
      journalOverlayOpen: false,
      bossRushModalOpen: false,
      bossRush: {
        active: false,
        bossIndex: 0,
        totalBosses: 12,
        elapsedSeconds: 0,
        stageElapsedSeconds: 0,
        bossSplitsMs: {},
        deaths: 0,
        completed: false,
        bestTimeSeconds: null,
        newRecord: false,
        launchedFromMenu: false,
        inTemple: false,
        bestSplitsMs: {},
        lastSplitDelta: null,
        order: [...BOSS_RUSH_ORDER],
      },
      discoveredLoreIds: initialNarrative.getDiscoveredLore(),
      muted: false,
      musicMuted: false,
      ambienceMuted: false,
      musicVolume: 0.8,
      sfxVolume: 0.9,
      ambienceVolume: 0.65,
      bossBannerVictory: null,
      lastDefeatBossId: null,
      lastDefeatBossName: null,
      lastDefeatSealsLeft: 0,
      approachIntensity: 0,
      discoveredLoreCount: initialNarrative.getDiscoveredLore().length,
      totalLoreCount: 25,
      watcherEchoTimer: 0,
      worldDrainProgress: 0,
      hasSaveData: initialNarrative.hasSaveData(),
      postGameUnlocked:
        initialNarrative.hasPostGameUnlocked() || params?.get('demo_postgame') === '1',
      unlockedAchievements: loadUnlockedAchievements(),
      achievementToast: null,
      gamepadActive: false,
      isRematchActive: false,
    };
  });

  const t = getTranslations(locale);
  const isCJK = locale === 'zh-CN';

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t.metaTitle;
    saveLocale(locale);
  }, [locale, t.metaTitle]);

  useEffect(() => {
    const manager = new InterfaceManager(() => document.documentElement);
    interfaceRef.current = manager;
    manager.bindCursorElement(cursorRef.current);
    const unsubscribe = manager.subscribe((snap) => {
      setUi(snap);
    });

    const container = mountRef.current;
    if (!container) {
      return () => {
        unsubscribe();
        manager.destroy();
        interfaceRef.current = null;
      };
    }

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new GameEngine(
      container,
      (snap) => {
        // Restore OS cursor smoothly when in-game modals are open
        const modalPaused =
          Boolean(snap.memorialOverlay) || snap.journalOverlayOpen || snap.bossRushModalOpen;
        manager.syncScreenState(modalPaused ? 'paused' : snap.screenState);
        manager.syncArrowState(snap.arrowState);
        setHud(snap);
      },
      autostart,
      (aimAngleRad) => {
        manager.syncAimAngle(aimAngleRad);
      },
      (arrowState) => {
        manager.syncArrowState(arrowState);
      }
    );
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
      unsubscribe();
      manager.destroy();
      interfaceRef.current = null;
    };
  }, []);

  // Rebind cursor DOM element & touch input mode safely whenever touchControlsEnabled changes
  useEffect(() => {
    const useTouch = touchControlsEnabled;
    interfaceRef.current?.bindCursorElement(useTouch || device.isMobile ? null : cursorRef.current);
    interfaceRef.current?.setMobileMode(useTouch);
    engineRef.current?.setMobileMode(useTouch);
    if (typeof document !== 'undefined') {
      document.body.dataset.deviceMode = device.isMobile ? 'mobile' : 'desktop';
      document.body.dataset.touchControls = useTouch ? 'on' : 'off';
    }
    try {
      window.localStorage.setItem(TOUCH_CONTROLS_STORAGE_KEY, useTouch ? 'true' : 'false');
    } catch {
      // Ignore storage errors in private browsing
    }
  }, [touchControlsEnabled, device.isMobile]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TIMER_HUD_STORAGE_KEY, showTimerHud ? 'true' : 'false');
    } catch {
      // Ignore storage errors
    }
  }, [showTimerHud]);

  useEffect(() => {
    saveControlConfig(controlConfig);
    engineRef.current?.setControlConfig(controlConfig);
  }, [controlConfig]);

  const handleOpenRanking = (highlightEntryId?: string, tab: RankingTab = 'all') => {
    setRankingHighlightId(highlightEntryId ?? null);
    setRankingInitialTab(tab);
    setRankingOpen(true);
  };

  const handleLocaleChange = (next: Locale) => {
    if (ui.policy.showLanguageSelector) {
      setLocale(next);
    }
  };

  // Sync intro & modal state into engine music, input lock & cursor manager, and mirror state for verification
  useEffect(() => {
    const active = introMode !== null;
    const modalOpen =
      confirmModal !== null ||
      rankingOpen ||
      encyclopediaOpen ||
      endingPreviewOpen ||
      controlsOpen ||
      touchEditorOpen ||
      supportOpen ||
      bugReportOpen;
    const inGameOverlayOpen =
      Boolean(hud.memorialOverlay) || hud.journalOverlayOpen || hud.bossRushModalOpen;
    engineRef.current?.setIntroActive(active);
    engineRef.current?.setEndingPreviewActive(endingPreviewOpen);
    engineRef.current?.setUiModalOpen(modalOpen);
    if (active || modalOpen || inGameOverlayOpen) {
      interfaceRef.current?.syncScreenState('paused');
    } else {
      interfaceRef.current?.syncScreenState(hud.screenState);
    }
    if (typeof document !== 'undefined') {
      document.body.dataset.screenState = hud.screenState;
      document.body.dataset.biome = hud.currentBiome;
      document.body.dataset.bossesDefeated = String(hud.defeatedBosses.length);
      document.body.dataset.worldDrain = hud.worldDrainProgress.toFixed(2);
    }
  }, [
    introMode,
    confirmModal,
    rankingOpen,
    encyclopediaOpen,
    endingPreviewOpen,
    controlsOpen,
    touchEditorOpen,
    supportOpen,
    bugReportOpen,
    hud.screenState,
    hud.memorialOverlay,
    hud.journalOverlayOpen,
    hud.bossRushModalOpen,
    hud.currentBiome,
    hud.defeatedBosses.length,
    hud.worldDrainProgress,
  ]);

  // Reset mobile touch discovery hint whenever returning to title so each session gets a fresh 4s hint
  useEffect(() => {
    if (hud.screenState === 'title') {
      setMobileTouchHintDismissed(false);
    }
  }, [hud.screenState]);

  // Auto-hide the mobile touch controls hint 4 seconds after gameplay begins
  const showMobileTouchHint =
    device.isMobile &&
    !touchControlsEnabled &&
    !mobileTouchHintDismissed &&
    hud.screenState === 'playing' &&
    !hud.activeBoss &&
    !hud.memorialOverlay &&
    !hud.journalOverlayOpen &&
    !hud.bossRushModalOpen &&
    !hud.loreOverlay &&
    introMode === null;

  useEffect(() => {
    if (!showMobileTouchHint) return;
    const timeoutId = window.setTimeout(() => {
      setMobileTouchHintDismissed(true);
    }, 4000);
    return () => window.clearTimeout(timeoutId);
  }, [showMobileTouchHint]);

  const handleConfirmModalCancel = () => {
    const prev = confirmModal;
    setConfirmModal(null);
    if (prev && prev.kind === 'restart' && prev.resumeOnCancel) {
      engineRef.current?.togglePause();
    }
  };

  // Escape closes confirmation modal cleanly without leaking to GameEngine
  useEffect(() => {
    if (confirmModal === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        const prev = confirmModal;
        setConfirmModal(null);
        if (prev.kind === 'restart' && prev.resumeOnCancel) {
          engineRef.current?.togglePause();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [confirmModal]);

  // Clicking Novo Jogo is the ONLY way to watch the cinematic Intro, then starts a fresh journey
  const handleNewGameClick = (skipConfirm = false) => {
    if (!skipConfirm && hud.hasSaveData && hud.screenState === 'title') {
      setConfirmModal({ kind: 'new-game' });
      return;
    }
    setConfirmModal(null);
    setIntroMode('new-game');
  };

  const handleRestartRequest = () => {
    const needsConfirm = hud.bossRush.active
      ? hud.bossRush.bossIndex > 0 || hud.bossRush.elapsedSeconds >= 5
      : hud.defeatedBosses.length > 0 || hud.elapsedSeconds >= 5;
    if (needsConfirm) {
      const wasPlaying = hud.screenState === 'playing';
      if (wasPlaying) {
        engineRef.current?.togglePause();
      }
      setConfirmModal({ kind: 'restart', resumeOnCancel: wasPlaying });
      return;
    }
    engineRef.current?.restartRun();
  };

  const handleConfirmModalAccept = () => {
    const action = confirmModal;
    setConfirmModal(null);
    if (action?.kind === 'new-game') {
      setIntroMode('new-game');
    } else if (action?.kind === 'restart') {
      engineRef.current?.restartRun();
    }
  };

  // Clicking Continuar is enabled only when a real save exists and loads straight into gameplay
  const handleContinueClick = () => {
    const engine = engineRef.current;
    if (!engine || !hud.hasSaveData) return;
    engine.continueSavedGame();
  };

  const handleIntroComplete = () => {
    const mode = introMode;
    setIntroMode(null);
    const engine = engineRef.current;
    if (!engine) return;
    if (mode === 'encyclopedia-preview') {
      return;
    }
    engine.markIntroSeen();
    if (mode === 'new-game') {
      engine.startNewGameAfterIntro();
    }
  };

  const arrowReady = hud.arrowState === 'held' || hud.arrowState === 'charging';
  const arrowLabel = arrowReady
    ? t.hud.arrowReady
    : hud.arrowState === 'returning'
      ? t.hud.arrowRecall
      : t.hud.arrowAway;

  const zoneText = hud.zoneBanner
    ? hud.zoneBanner.name === '__boss_rush_temple__'
      ? {
          name: t.bossRush.templeTitle,
          subtitle: t.bossRush.templeSubtitle,
        }
      : t.biomes[hud.zoneBanner.biomeId] ?? {
          name: hud.zoneBanner.name,
          subtitle: hud.zoneBanner.subtitle,
        }
    : null;

  const victoryBannerBossName = hud.bossBannerVictory
    ? t.bosses[hud.bossBannerVictory.bossId]?.name ?? hud.bossBannerVictory.name
    : null;

  const activeBossLocalized = hud.activeBoss
    ? t.bosses[hud.activeBoss.id] ?? {
        name: hud.activeBoss.name,
        epithet: hud.activeBoss.epithet,
      }
    : null;

  const loreText = hud.loreOverlay
    ? hud.loreOverlay.title === '__boss_rush_temple_plaque__'
      ? {
          title: t.bossRush.templePlaqueTitle,
          text: t.bossRush.templePlaqueText,
        }
      : hud.loreOverlay.loreId && hud.loreOverlay.loreId in t.lore
        ? t.lore[hud.loreOverlay.loreId as LoreId]
        : { title: hud.loreOverlay.title, text: hud.loreOverlay.text }
    : null;

  const lastDefeatBossLocalized = hud.lastDefeatBossId
    ? t.bosses[hud.lastDefeatBossId]?.name ?? hud.lastDefeatBossName
    : hud.lastDefeatBossName;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b0e13]">
      {/* Isolated full-bleed pixel art canvas mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Bespoke dark-fantasy pixel-art arrowhead cursor (Desktop PC active gameplay without touch controls) */}
      {!device.isMobile && !touchControlsEnabled && <ArrowCursor ref={cursorRef} />}

      {/* Cinematic pixel-art intro sequence (plays ONLY when starting a New Game) */}
      {introMode !== null && (
        <IntroSequence
          t={t}
          isCJK={isCJK}
          onComplete={handleIntroComplete}
          initialTime={demoTimeOffset}
        />
      )}

      {/* True Ending sequence (triggered by sitting on the Ancient Throne after all 12 guardians fall) */}
      {hud.screenState === 'ending' && introMode === null && !endingPreviewOpen && (
        <FinalEndingOverlay
          t={t}
          locale={locale}
          isCJK={isCJK}
          completionTimeSeconds={hud.elapsedSeconds}
          deaths={hud.deaths}
          initialTime={demoTimeOffset}
          onEndingReachedComplete={() => engineRef.current?.markEndingCompleted()}
          onReturnToTitle={() => {
            engineRef.current?.markEndingCompleted();
            engineRef.current?.returnToTitle();
          }}
          onNewJourney={() => {
            engineRef.current?.markEndingCompleted();
            handleNewGameClick(true);
          }}
          onOpenRanking={handleOpenRanking}
        />
      )}

      {/* True Ending Cinematic Replay (from Encyclopedia) */}
      {endingPreviewOpen && introMode === null && (
        <FinalEndingOverlay
          t={t}
          locale={locale}
          isCJK={isCJK}
          completionTimeSeconds={0}
          deaths={0}
          replayMode
          onCloseReplay={() => setEndingPreviewOpen(false)}
          onEndingReachedComplete={() => {}}
          onReturnToTitle={() => setEndingPreviewOpen(false)}
          onNewJourney={() => setEndingPreviewOpen(false)}
          onOpenRanking={() => {}}
        />
      )}

      {/* Post-Game Encyclopedia Modal (All Lore + Mastery Seals + Intro & Ending Cinematics) */}
      {encyclopediaOpen && introMode === null && !endingPreviewOpen && (
        <EncyclopediaModal
          t={t}
          isCJK={isCJK}
          unlockedAchievements={hud.unlockedAchievements}
          activeTab={encyclopediaTab}
          onTabChange={setEncyclopediaTab}
          onClose={() => setEncyclopediaOpen(false)}
          onWatchIntro={() => setIntroMode('encyclopedia-preview')}
          onWatchEnding={() => setEndingPreviewOpen(true)}
        />
      )}

      {/* TOP-RIGHT GAMEPLAY UTILITY CONTROLS (Main Menu renders its own top bar with Language + Fullscreen) */}
      {introMode === null &&
        hud.screenState !== 'title' &&
        (ui.policy.showUtilityControls ||
          (ui.policy.showFullscreenButton && ui.fullscreenSupported)) && (
        <div className="fixed top-4 right-4 sm:top-5 sm:right-6 z-40 flex items-center gap-2 pointer-events-none pt-safe">
          {ui.policy.showUtilityControls && (
            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                tabIndex={-1}
                data-ui-interactive="true"
                aria-label={hud.muted ? t.menu.unmuteAudio : t.menu.muteAudio}
                title={hud.muted ? t.menu.unmuteAudio : t.menu.muteAudio}
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.toggleMute();
                }}
                className={`${
                  device.isMobile ? 'w-10 h-10' : 'w-8 h-8'
                } flex items-center justify-center border border-[#d6c39c]/32 bg-[#0c1016]/82 text-[#dfd6c3] hover:border-[#e6c373] hover:shadow-[0_0_10px_rgba(230,195,115,0.22)] active:scale-90 transition-all duration-150 cursor-pointer`}
              >
                {hud.muted ? (
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <line x1="23" y1="9" x2="17" y2="15" />
                    <line x1="17" y1="9" x2="23" y2="15" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                    <path d="M19 5a10 10 0 0 1 0 14" />
                  </svg>
                )}
              </button>

              {!device.isMobile && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-ui-interactive="true"
                  aria-label={t.menu.restartRun}
                  title={t.menu.restartRun}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleRestartRequest();
                  }}
                  className="w-8 h-8 flex items-center justify-center border border-[#d6c39c]/32 bg-[#0c1016]/82 text-[#dfd6c3] hover:border-[#e6c373] hover:shadow-[0_0_10px_rgba(230,195,115,0.22)] active:scale-90 transition-all duration-150 cursor-pointer"
                >
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                    <path d="M3 3v5h5" />
                  </svg>
                </button>
              )}

              <button
                type="button"
                tabIndex={-1}
                data-ui-interactive="true"
                aria-label={t.menu.pauseGame}
                title={t.menu.pauseGame}
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.togglePause();
                }}
                className={`${
                  device.isMobile ? 'w-10 h-10' : 'w-8 h-8'
                } flex items-center justify-center border border-[#d6c39c]/32 bg-[#0c1016]/82 text-[#dfd6c3] hover:border-[#e6c373] hover:shadow-[0_0_10px_rgba(230,195,115,0.22)] active:scale-90 transition-all duration-150 cursor-pointer`}
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="currentColor">
                  <rect x="6" y="5" width="4" height="14" />
                  <rect x="14" y="5" width="4" height="14" />
                </svg>
              </button>
            </div>
          )}

          {ui.policy.showFullscreenButton && ui.fullscreenSupported && (
            <FullscreenButton
              isFullscreen={ui.isFullscreen}
              onToggle={() => {
                void interfaceRef.current?.toggleFullscreen();
              }}
              enterLabel={t.menu.enterFullscreen}
              exitLabel={t.menu.exitFullscreen}
              compact={hud.screenState === 'playing' || device.isMobile}
            />
          )}
        </div>
      )}

      {/* BESPOKE ANIMATED DARK-FANTASY MAIN MENU */}
      {hud.screenState === 'title' && introMode === null && !endingPreviewOpen && (
        <MainMenu
          t={t}
          locale={locale}
          isCJK={isCJK}
          isMobile={device.isMobile}
          isPortrait={device.isPortrait}
          viewportHeight={device.viewportHeight}
          touchControlsEnabled={touchControlsEnabled}
          hasSaveData={hud.hasSaveData}
          postGameUnlocked={hud.postGameUnlocked}
          savedBossesDefeated={hud.defeatedBosses.length}
          isFullscreen={ui.isFullscreen}
          fullscreenSupported={ui.fullscreenSupported}
          onLocaleChange={handleLocaleChange}
          onToggleFullscreen={() => {
            void interfaceRef.current?.toggleFullscreen();
          }}
          onContinue={handleContinueClick}
          onNewGame={() => handleNewGameClick(false)}
          onOpenBossRush={() => engineRef.current?.openBossRushFromMenu()}
          onOpenEncyclopedia={() => setEncyclopediaOpen(true)}
          onOpenRanking={() => handleOpenRanking()}
          onOpenControls={() => setControlsOpen(true)}
          onOpenSupport={() => setSupportOpen(true)}
          onOpenBugReport={() => setBugReportOpen(true)}
        />
      )}

      {/* Subtle offline badge when disconnected (only outside active combat) */}
      {(hud.screenState === 'title' || hud.screenState === 'paused') && (
        <OfflineIndicator t={t} />
      )}

      {/* PLAYING HUD (Minimalist, zero backdrop-blur, pointer-events-none wrapper) */}
      {hud.screenState === 'playing' && (
        <div className="pointer-events-none fixed inset-0 flex flex-col justify-between p-4 sm:p-6 pt-safe pb-safe">
          {/* Top row */}
          <div className={`flex items-start justify-between gap-4 ${device.isMobile ? 'pr-28' : 'pr-40 sm:pr-44'}`}>
            {/* Top-left: Vitality pip + Single Arrow indicator + 4 Realm Seals */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-shadow-eclipse">
              <div className="flex items-center gap-2" title={t.hud.vitality} aria-label={t.hud.vitality}>
                <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                  <polygon
                    points="12,3 20,12 12,21 4,12"
                    fill={hud.playerAlive ? '#e6dfd1' : 'transparent'}
                    stroke="#d9c69e"
                    strokeWidth="1.5"
                  />
                  {hud.playerAlive && (
                    <polygon points="12,7 16,12 12,17 8,12" fill="#c94b5a" />
                  )}
                </svg>
              </div>

              <div
                className="flex items-center gap-1.5"
                data-testid="arrow-status"
                data-arrow-state={hud.arrowState}
              >
                <svg viewBox="0 0 28 24" className="w-6 h-5" aria-hidden="true">
                  <line
                    x1="3"
                    y1="12"
                    x2="21"
                    y2="12"
                    stroke={arrowReady ? '#ffe599' : '#6c727d'}
                    strokeWidth="2"
                  />
                  <polygon
                    points="25,12 18,7 18,17"
                    fill={arrowReady ? '#fff0bd' : hud.arrowState === 'returning' ? '#e6c373' : '#535861'}
                  />
                  <polygon
                    points="2,12 7,8 5,12 7,16"
                    fill={arrowReady ? '#c94b5a' : '#4a4f57'}
                  />
                </svg>
                <span
                  key={`arr-${locale}-${hud.arrowState}`}
                  className="font-mono-hud text-[11px] tracking-[0.12em] text-[#cfc7b4] whitespace-nowrap"
                >
                  {arrowLabel}
                </span>
              </div>

              <span className="text-[#5a6069] hidden sm:inline" aria-hidden="true">
                ·
              </span>

              {hud.bossRush.active ? (
                <div
                  data-testid="boss-rush-hud"
                  className="flex items-center gap-2 border-l border-[#ff8e59]/55 pl-2.5 font-mono-hud text-[11px] tracking-[0.12em]"
                >
                  <span className="font-display text-[#ff9f6e] uppercase">{t.hud.bossRushLabel}</span>
                  <span className="text-[#f4ecdc]">
                    {hud.bossRush.bossIndex + 1}/{hud.bossRush.totalBosses}
                  </span>
                  <span className="text-[#ffe082]">
                    {formatSplitTimeMs(Math.round(hud.bossRush.elapsedSeconds * 1000))}
                  </span>
                </div>
              ) : hud.bossRush.inTemple ? (
                <div
                  data-testid="boss-rush-temple-hud"
                  className="flex items-center gap-2 border-l border-[#e6c373]/55 pl-2.5 font-mono-hud text-[11px] tracking-[0.1em]"
                >
                  <span className="font-display text-[#ff9f6e] uppercase">{t.hud.bossRushLabel}</span>
                  <span className="text-[#d6cbb8] hidden sm:inline">{t.bossRush.templeHudBadge}</span>
                  <span className="text-[#ffe082]/85">00:00.0</span>
                </div>
              ) : (
                <>
                  <div
                    className="flex items-center gap-2.5"
                    data-testid="elemental-seals-hud"
                    aria-label={`${t.hud.sealsBrokenLabel}: ${hud.defeatedBosses.length}/12`}
                  >
                    {ELEMENT_ORDER.map((el) => {
                      const bosses = ELEMENTAL_PATHS[el];
                      const elColor = hud.allGuardiansDefeated ? '#666b75' : ELEMENT_COLORS[el];
                      return (
                        <div
                          key={el}
                          className="flex items-center gap-0.5"
                          title={t.elements[el]}
                          aria-label={t.elements[el]}
                        >
                          {bosses.map((bossId) => {
                            const done = hud.defeatedBosses.includes(bossId);
                            const bLabel = t.bosses[bossId];
                            return (
                              <svg
                                key={bossId}
                                viewBox="0 0 14 14"
                                className="w-2.5 h-2.5"
                                role="img"
                                aria-label={`${bLabel.name} (${done ? bLabel.defeated : bLabel.remaining})`}
                              >
                                <polygon
                                  points="7,1.5 12.5,7 7,12.5 1.5,7"
                                  fill={done ? elColor : 'rgba(18,22,28,0.65)'}
                                  stroke={done ? (hud.allGuardiansDefeated ? '#8b909a' : '#fff5dc') : '#6f7580'}
                                  strokeWidth="1.2"
                                />
                              </svg>
                            );
                          })}
                        </div>
                      );
                    })}
                    <span className="font-mono-hud text-[11px] text-[#b8b09e]">
                      {hud.defeatedBosses.length}/12
                    </span>
                  </div>

                  {showTimerHud && (
                    <>
                      <span className="text-[#5a6069] hidden sm:inline" aria-hidden="true">
                        ·
                      </span>
                      <span
                        data-testid="hud-run-timer"
                        className="font-mono-hud text-[11px] tracking-[0.12em] text-[#e6d5a8]"
                      >
                        {formatTime(hud.elapsedSeconds)}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Transient upper-center banners (area arrival / boss vanquished / passage unlocked / portrait touch boss header) */}
          <div
            className={`flex-1 flex flex-col items-center justify-start pointer-events-none gap-3 ${
              touchControlsEnabled && device.isPortrait && hud.activeBoss
                ? 'pt-2'
                : 'pt-8 sm:pt-10'
            }`}
          >
            {touchControlsEnabled &&
              device.isPortrait &&
              hud.activeBoss &&
              activeBossLocalized &&
              !hud.activeBoss.introActive &&
              !hud.activeBoss.dying && (
                <div
                  key={`boss-top-${locale}-${hud.activeBoss.id}`}
                  className="flex flex-col items-center text-center gap-0.5 px-3"
                >
                  <h2
                    className="font-display text-base tracking-[0.16em] text-[#f2ebdd] text-shadow-eclipse leading-tight"
                    data-testid="active-boss-name"
                  >
                    {activeBossLocalized.name}
                  </h2>
                  <p className="text-[10px] italic tracking-[0.08em] text-[#c7beaa] text-shadow-eclipse">
                    {hud.activeBoss.weakExposed ? t.hud.weakPointExposed : activeBossLocalized.epithet}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    {Array.from({ length: hud.activeBoss.maxSeals }).map((_, idx) => {
                      const intact = idx < hud.activeBoss!.sealsRemaining;
                      return (
                        <svg key={idx} viewBox="0 0 24 24" className="w-3.5 h-3.5" aria-hidden="true">
                          <polygon
                            points="12,2 22,12 12,22 2,12"
                            fill={
                              intact
                                ? hud.activeBoss!.weakExposed
                                  ? '#fff0b3'
                                  : '#c94b5a'
                                : 'rgba(15,18,24,0.5)'
                            }
                            stroke={hud.activeBoss!.weakExposed ? '#ffffff' : '#d4c39c'}
                            strokeWidth="1.5"
                          />
                        </svg>
                      );
                    })}
                  </div>
                </div>
              )}

            {zoneText && hud.zoneBanner && !hud.activeBoss && (
              <div
                key={`zone-${locale}-${hud.zoneBanner.biomeId}`}
                className="flex flex-col items-center text-center transition-opacity duration-200"
                style={{ opacity: hud.zoneBanner.alpha }}
              >
                <h2
                  data-testid="zone-banner-title"
                  className={`font-display text-2xl sm:text-3xl ${isCJK ? 'tracking-[0.26em]' : 'tracking-[0.2em]'} text-[#efe7d5] text-shadow-eclipse`}
                >
                  {zoneText.name}
                </h2>
                <div className="w-24 h-px bg-[#e6c373]/55 my-1.5" />
                <p className="text-sm italic tracking-[0.08em] text-[#c7beaa] text-shadow-eclipse">
                  {zoneText.subtitle}
                </p>
              </div>
            )}

            {victoryBannerBossName && hud.bossBannerVictory && (
              <div
                key={`vb-${locale}-${hud.bossBannerVictory.bossId}`}
                className="flex flex-col items-center text-center"
                style={{ opacity: hud.bossBannerVictory.alpha }}
              >
                <p className="font-display text-xs tracking-[0.3em] text-[#e6c373] text-shadow-eclipse">
                  {t.status.sealBroken}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl tracking-[0.18em] text-[#fff6e0] text-shadow-eclipse mt-1">
                  {victoryBannerBossName}
                </h2>
              </div>
            )}

            {hud.passageBanner && !hud.activeBoss && (
              <div
                key={`pb-${locale}-${hud.passageBanner.passageId}`}
                className="flex flex-col items-center text-center"
                style={{ opacity: hud.passageBanner.alpha }}
              >
                <p className="font-display text-xs tracking-[0.26em] text-[#e6c373] text-shadow-eclipse uppercase">
                  {hud.passageBanner.element === 'eclipse'
                    ? t.passages.throneOpened
                    : t.passages.elementOpened.replace(
                        '{element}',
                        t.elements[hud.passageBanner.element]
                      )}
                </p>
              </div>
            )}

            {hud.bossRush.lastSplitDelta && (
              <div
                data-testid="boss-rush-split-delta"
                className="flex items-center gap-2 px-3.5 py-1 border border-[#e6c373]/45 bg-[#090d16]/88 font-mono-hud text-xs shadow-[0_6px_20px_rgba(0,0,0,0.65)]"
                style={{ opacity: hud.bossRush.lastSplitDelta.alpha }}
              >
                <span className="text-[#f4ecdc]">
                  {formatSplitTimeMs(hud.bossRush.lastSplitDelta.splitMs)}
                </span>
                {hud.bossRush.lastSplitDelta.deltaMs !== null ? (
                  <span
                    className={
                      hud.bossRush.lastSplitDelta.deltaMs <= 0
                        ? 'text-[#ffe082] font-semibold'
                        : 'text-[#f28590]'
                    }
                  >
                    {hud.bossRush.lastSplitDelta.deltaMs <= 0 ? '-' : '+'}
                    {(Math.abs(hud.bossRush.lastSplitDelta.deltaMs) / 1000).toFixed(1)}s
                  </span>
                ) : (
                  <span className="text-[#ffe082] font-semibold">
                    {t.bossRush.splitPbBadge}
                  </span>
                )}
              </div>
            )}

            {hud.achievementToast && isAchievementId(hud.achievementToast.id) && (
              <div
                data-testid="achievement-unlock-toast"
                className="flex items-center gap-2.5 px-4 py-1.5 border border-[#e6c373]/65 bg-[#0b0f18]/92 shadow-[0_10px_28px_rgba(0,0,0,0.75)]"
                style={{ opacity: hud.achievementToast.alpha }}
              >
                <svg viewBox="0 0 18 18" className="w-4 h-4 shrink-0" aria-hidden="true">
                  <polygon points="9,1.5 16.5,9 9,16.5 1.5,9" fill="#e6c373" stroke="#fff6de" strokeWidth="1.2" />
                </svg>
                <div className="text-left">
                  <p className="font-mono-hud text-[9px] tracking-[0.18em] uppercase text-[#e6c373]">
                    {t.encyclopedia.achievementUnlockedToast}
                  </p>
                  <p className="font-display text-xs tracking-[0.14em] uppercase text-[#fff5dc]">
                    {t.encyclopedia.achievements[hud.achievementToast.id].title}
                  </p>
                </div>
              </div>
            )}

            {hud.sealedPassageHint && !hud.activeBoss && !hud.passageBanner && (
              <div
                key={`sh-${locale}-${hud.sealedPassageHint.passageId}`}
                data-testid="sealed-passage-hint"
                className="flex flex-col items-center text-center px-4 py-1.5 bg-[#0b0e14]/82 border border-[#d6c39c]/32"
                style={{ opacity: hud.sealedPassageHint.alpha }}
              >
                <p className="font-mono-hud text-[11px] tracking-[0.12em] text-[#dfd4bc] text-shadow-eclipse">
                  {hud.sealedPassageHint.element === 'eclipse'
                    ? t.passages.throneSealed
                    : t.passages.elementSealed.replace(
                        '{element}',
                        t.elements[hud.sealedPassageHint.element]
                      )}
                </p>
              </div>
            )}
          </div>

          {/* Bottom row: Boss Encounter Name / Lore Echo / Interact Hint */}
          <div
            className={`flex flex-col items-center justify-end gap-2 min-h-[58px] ${
              touchControlsEnabled ? (device.isPortrait ? 'mb-[174px]' : 'mb-[10px]') : ''
            }`}
          >
            {hud.watcherEchoTimer > 0 && !hud.loreOverlay && !hud.activeBoss && (
              <p className="text-xs italic tracking-[0.12em] text-[#b9c6cf]/80 text-shadow-eclipse">
                {t.hud.watcherEcho}
              </p>
            )}

            {!touchControlsEnabled &&
              hud.interactPrompt &&
              !hud.loreOverlay &&
              !hud.memorialOverlay &&
              !hud.journalOverlayOpen &&
              !hud.bossRushModalOpen &&
              !hud.activeBoss && (
              <span
                data-testid={hud.interactTargetKind === 'throne' ? 'throne-sit-prompt' : 'interact-prompt'}
                className={
                  hud.interactTargetKind === 'throne' || hud.interactTargetKind === 'boss_rush'
                    ? 'font-display text-sm sm:text-base tracking-[0.22em] text-[#f4ecdc] text-shadow-eclipse border-b border-[#e6c373]/55 pb-1'
                    : 'font-mono-hud text-xs tracking-[0.14em] text-[#e6dfd1] text-shadow-eclipse'
                }
              >
                {replaceBracketedKeyPrompt(
                  hud.interactTargetKind === 'throne'
                    ? hud.gamepadActive
                      ? t.hud.interactSitGamepad
                      : t.hud.interactSit
                    : hud.interactTargetKind === 'boss_rush'
                      ? hud.gamepadActive
                        ? t.hud.interactBossRushGamepad
                        : t.hud.interactBossRush
                      : hud.interactTargetKind === 'journal'
                        ? hud.gamepadActive
                          ? t.hud.interactJournalGamepad
                          : t.hud.interactJournal
                        : hud.interactTargetKind === 'memorial'
                          ? hud.gamepadActive
                            ? t.hud.interactMemorialGamepad
                            : t.hud.interactMemorial
                          : hud.gamepadActive
                            ? t.hud.interactReadGamepad
                            : t.hud.interactRead,
                  hud.gamepadActive
                    ? formatGamepadButtonLabel(controlConfig.gamepad.interact)
                    : formatKeyCodeLabel(controlConfig.keyboard.interact, {
                        mouseLeft: t.controlsConfig.mouseLeft,
                        mouseRight: t.controlsConfig.mouseRight,
                        mouseMiddle: t.controlsConfig.mouseMiddle,
                        space: t.controlsConfig.spaceKey,
                      })
                )}
              </span>
            )}

            {loreText && (
              <div
                key={`lore-${locale}-${hud.loreOverlay?.loreId ?? 'custom'}`}
                data-testid="lore-overlay"
                className={
                  touchControlsEnabled && !device.isPortrait
                    ? 'animate-locale-swap fixed top-14 left-1/2 -translate-x-1/2 z-30 w-[min(90vw,440px)] px-5 py-2.5 text-center bg-[#0b0e14]/94 border-t border-b border-[#e6c373]/55 shadow-[0_12px_36px_rgba(0,0,0,0.72)]'
                    : 'animate-locale-swap px-6 sm:px-7 py-3.5 sm:py-4 text-center max-w-[min(92vw,32rem)] bg-[#0b0e14]/92 border-t border-b border-[#e6c373]/50 shadow-[0_12px_36px_rgba(0,0,0,0.68)]'
                }
                style={{
                  opacity: hud.loreOverlay
                    ? Math.min(1, hud.loreOverlay.timer * 1.8)
                    : 1,
                }}
              >
                <p
                  className={`font-display text-[11px] ${isCJK ? 'tracking-[0.26em]' : 'tracking-[0.24em]'} text-[#e6c373] mb-1.5 uppercase`}
                >
                  {loreText.title}
                </p>
                <p className="text-[13px] sm:text-base leading-relaxed italic text-[#ede6d6]">
                  {loreText.text}
                </p>
              </div>
            )}

            {!(touchControlsEnabled && device.isPortrait) &&
              hud.activeBoss &&
              activeBossLocalized &&
              !hud.activeBoss.introActive &&
              !hud.activeBoss.dying && (
              <div
                key={`boss-${locale}-${hud.activeBoss.id}`}
                className="flex flex-col items-center text-center gap-1"
              >
                <h2
                  className="font-display text-lg sm:text-xl tracking-[0.2em] text-[#f2ebdd] text-shadow-eclipse"
                  data-testid="active-boss-name"
                >
                  {activeBossLocalized.name}
                </h2>
                <p className="text-[11px] italic tracking-[0.1em] text-[#c7beaa] text-shadow-eclipse">
                  {hud.activeBoss.weakExposed ? t.hud.weakPointExposed : activeBossLocalized.epithet}
                </p>
                <div className="flex items-center gap-2.5 mt-0.5">
                  {Array.from({ length: hud.activeBoss.maxSeals }).map((_, idx) => {
                    const intact = idx < hud.activeBoss!.sealsRemaining;
                    return (
                      <svg key={idx} viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                        <polygon
                          points="12,2 22,12 12,22 2,12"
                          fill={
                            intact
                              ? hud.activeBoss!.weakExposed
                                ? '#fff0b3'
                                : '#c94b5a'
                              : 'rgba(15,18,24,0.5)'
                          }
                          stroke={hud.activeBoss!.weakExposed ? '#ffffff' : '#d4c39c'}
                          strokeWidth="1.5"
                        />
                      </svg>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* DUAL-STICK TOUCH CONTROLS (OFF BY DEFAULT — ENABLED VIA PAUSE MENU TOGGLE) */}
      {touchControlsEnabled &&
        hud.screenState === 'playing' &&
        !hud.memorialOverlay &&
        !hud.journalOverlayOpen &&
        !hud.bossRushModalOpen &&
        introMode === null && (
          <MobileTouchControls
            t={t}
            arrowState={hud.arrowState}
            interactTargetKind={
              hud.interactPrompt && !hud.loreOverlay && !hud.activeBoss
                ? hud.interactTargetKind
                : null
            }
            isPortrait={device.isPortrait}
            touchLayout={controlConfig.touch}
            resetTrigger={hud.loreOverlay ? (hud.loreOverlay.loreId ?? hud.loreOverlay.title) : ''}
            getDrawCharge={() => engineRef.current?.getDrawCharge() ?? 0}
            onMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
            onStartDraw={(angle) => engineRef.current?.touchStartDraw(angle)}
            onUpdateAim={(angle) => engineRef.current?.touchUpdateAim(angle)}
            onReleaseDraw={(cancel, releaseAngle) =>
              engineRef.current?.touchReleaseDraw(cancel, releaseAngle)
            }
            onRecallChange={(held) => engineRef.current?.setTouchRecall(held)}
            onDodge={() => engineRef.current?.triggerTouchDodge()}
            onInteract={() => engineRef.current?.triggerTouchInteract()}
          />
        )}

      {/* SUBTLE MOBILE TOUCH DISCOVERY HINT (only on mobile when Touch Controls are OFF; auto-hides after 4s) */}
      {showMobileTouchHint && (
          <div
            data-testid="mobile-touch-hint"
            className="fixed bottom-4 inset-x-3 z-30 flex justify-center pb-safe pointer-events-none"
          >
            <div className="pointer-events-auto max-w-sm w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 border border-[#e6c373]/48 bg-[#0a0e16]/94 shadow-[0_12px_32px_rgba(0,0,0,0.78)]">
              <span className="text-[11px] leading-snug text-[#e2d9c5]">
                {t.mobile.touchHintMessage}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="mobile-touch-hint-enable"
                  onClick={() => {
                    setTouchControlsEnabled(true);
                    setMobileTouchHintDismissed(true);
                  }}
                  className="px-2.5 py-1.5 font-display text-[10px] tracking-[0.14em] uppercase border border-[#e6c373]/80 bg-[#e6c373]/18 text-[#fff2cc] hover:bg-[#e6c373]/30 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {t.mobile.touchHintEnable}
                </button>
                <button
                  type="button"
                  aria-label={t.ranking.close}
                  onClick={() => setMobileTouchHintDismissed(true)}
                  className="w-7 h-7 flex items-center justify-center border border-[#5a606c]/55 text-[#9c9588] hover:text-[#f2ebdd] cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>
          </div>
        )}

      {/* MEMORIAL NARRATIVE MODAL */}
      {hud.memorialOverlay && introMode === null && (
        <MemorialModal
          bossId={hud.memorialOverlay.bossId}
          t={t}
          isCJK={isCJK}
          onClose={() => engineRef.current?.closeMemorialOverlay()}
          onRematch={() => {
            if (hud.memorialOverlay) {
              engineRef.current?.startBossRematch(hud.memorialOverlay.bossId);
            }
          }}
        />
      )}

      {/* TOMB MEMORY JOURNAL MODAL (Memorials + Lore + Quick Rematch) */}
      {hud.journalOverlayOpen && introMode === null && (
        <MemoryJournalModal
          t={t}
          isCJK={isCJK}
          defeatedBosses={hud.defeatedBosses}
          discoveredLoreIds={hud.discoveredLoreIds}
          onClose={() => engineRef.current?.closeJournalOverlay()}
          onRematch={(bossId) => engineRef.current?.startBossRematch(bossId)}
        />
      )}

      {/* BOSS RUSH ALTAR & VICTORY MODAL */}
      {hud.bossRushModalOpen && introMode === null && (
        <BossRushModal
          t={t}
          locale={locale}
          isCJK={isCJK}
          bossRush={hud.bossRush}
          onStart={() => engineRef.current?.startBossRush()}
          onClose={() => engineRef.current?.closeBossRushModal()}
          onOpenBossRushRanking={(highlightId) => handleOpenRanking(highlightId, 'boss-rush')}
        />
      )}

      {/* Global Completion-Time Ranking Modal (stacked above BossRushModal & Ending) */}
      {rankingOpen && (
        <RankingModal
          t={t}
          locale={locale}
          isCJK={isCJK}
          initialTab={rankingInitialTab}
          highlightEntryId={rankingHighlightId}
          onClose={() => setRankingOpen(false)}
        />
      )}

      {/* Controls Configuration Modal (PC / Gamepad / Touch) */}
      {controlsOpen && !touchEditorOpen && (
        <ControlsModal
          t={t}
          isCJK={isCJK}
          isMobile={device.isMobile}
          isPortrait={device.isPortrait}
          config={controlConfig}
          touchControlsEnabled={touchControlsEnabled}
          onChangeConfig={setControlConfig}
          onToggleTouchControls={() => setTouchControlsEnabled((prev) => !prev)}
          onOpenTouchEditor={() => setTouchEditorOpen(true)}
          onClose={() => setControlsOpen(false)}
        />
      )}

      {/* Full-Screen Visual Touch Layout Drag & Resize Editor */}
      {touchEditorOpen && (
        <TouchLayoutEditor
          t={t}
          config={controlConfig}
          isPortrait={device.isPortrait}
          onChange={setControlConfig}
          onClose={() => setTouchEditorOpen(false)}
        />
      )}

      {/* Creator Support Modal (Pix + Ko-fi) */}
      {supportOpen && (
        <SupportModal
          t={t}
          locale={locale}
          isCJK={isCJK}
          onClose={() => setSupportOpen(false)}
        />
      )}

      {/* Anonymous Bug Report Modal */}
      {bugReportOpen && (
        <BugReportModal
          t={t}
          locale={locale}
          isCJK={isCJK}
          isMobile={device.isMobile}
          touchControlsEnabled={touchControlsEnabled}
          onClose={() => setBugReportOpen(false)}
        />
      )}

      {/* PAUSE MODAL (No language flags here — strictly restricted to main menu!) */}
      {hud.screenState === 'paused' && introMode === null && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#07090e]/76 px-4 py-3 [@media(max-height:460px)]:py-1.5">
          <div
            key={`pause-${locale}`}
            data-testid="pause-modal-card"
            className="animate-locale-swap w-full max-w-xs sm:max-w-[540px] [@media(max-height:460px)]:max-w-[600px] max-h-[92dvh] [@media(max-height:460px)]:max-h-[96dvh] overflow-y-auto border border-[#d6c39c]/45 bg-[#10141c] p-4 sm:p-5 [@media(max-height:460px)]:px-4 [@media(max-height:460px)]:py-2.5 flex flex-col items-center gap-3 sm:gap-3.5 [@media(max-height:460px)]:gap-2 text-center"
          >
            <h2
              data-testid="pause-heading"
              className={`font-display text-xl sm:text-2xl [@media(max-height:460px)]:text-base ${isCJK ? 'tracking-[0.28em]' : 'tracking-[0.24em]'} text-[#f2ebdd]`}
            >
              {t.menu.paused}
            </h2>

            <button
              type="button"
              onClick={() => engineRef.current?.togglePause()}
              className="w-full py-2 [@media(max-height:460px)]:py-1.5 font-display text-xs tracking-[0.22em] uppercase border border-[#e6c373]/78 bg-[#e6c373]/10 text-[#f5ecd9] hover:bg-[#e6c373]/22 transition-colors cursor-pointer"
            >
              {t.menu.resume}
            </button>

            <div className="w-full grid grid-cols-1 sm:grid-cols-2 [@media(max-height:460px)]:grid-cols-2 gap-2.5 sm:gap-3 [@media(max-height:460px)]:gap-2 text-left">
              {/* Independent 3-channel audio mixer: Music / Effects / Ambience */}
              <div
                className="w-full border border-[#d6c39c]/22 bg-[#0b0e14]/75 px-3.5 py-2.5 [@media(max-height:460px)]:px-2.5 [@media(max-height:460px)]:py-1.5 flex flex-col gap-2 [@media(max-height:460px)]:gap-1"
                data-testid="audio-mixer"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-hud text-[10px] tracking-[0.22em] uppercase text-[#a89f8d]">
                    {t.menu.audioMixer}
                  </span>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleMute()}
                    className="font-mono-hud text-[10px] tracking-[0.14em] uppercase text-[#c7bea9] hover:text-[#ffe599] transition-colors cursor-pointer"
                  >
                    {hud.muted ? t.menu.soundOff : t.menu.soundOn}
                  </button>
                </div>

                {/* Music channel */}
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <button
                      type="button"
                      data-testid="toggle-music-btn"
                      onClick={() => engineRef.current?.toggleMusicMute()}
                      className="font-display tracking-[0.14em] uppercase text-[#dfd6c3] hover:text-[#ffe599] transition-colors cursor-pointer"
                    >
                      {t.menu.music}
                    </button>
                    <span className="font-mono-hud text-[10px] text-[#e6c373]">
                      {hud.muted || hud.musicMuted ? t.menu.musicOff : `${Math.round(hud.musicVolume * 100)}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    aria-label={t.menu.music}
                    data-testid="music-volume-slider"
                    value={hud.musicMuted ? 0 : Math.round(hud.musicVolume * 100)}
                    onChange={(e) => engineRef.current?.setMusicVolume(Number(e.target.value) / 100)}
                    className="w-full h-1 accent-[#e6c373] bg-[#2a2f3a] cursor-pointer"
                  />
                </div>

                {/* SFX channel */}
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-display tracking-[0.14em] uppercase text-[#dfd6c3]">
                      {t.menu.sfx}
                    </span>
                    <span className="font-mono-hud text-[10px] text-[#e6c373]">
                      {hud.muted ? t.menu.soundOff : `${Math.round(hud.sfxVolume * 100)}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    aria-label={t.menu.sfx}
                    data-testid="sfx-volume-slider"
                    value={hud.muted ? 0 : Math.round(hud.sfxVolume * 100)}
                    onChange={(e) => engineRef.current?.setSfxVolume(Number(e.target.value) / 100)}
                    className="w-full h-1 accent-[#e6c373] bg-[#2a2f3a] cursor-pointer"
                  />
                </div>

                {/* Ambience channel */}
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <button
                      type="button"
                      data-testid="toggle-ambience-btn"
                      onClick={() => engineRef.current?.toggleAmbienceMute()}
                      className="font-display tracking-[0.14em] uppercase text-[#dfd6c3] hover:text-[#ffe599] transition-colors cursor-pointer"
                    >
                      {t.menu.ambience}
                    </button>
                    <span className="font-mono-hud text-[10px] text-[#e6c373]">
                      {hud.muted || hud.ambienceMuted
                        ? t.menu.ambienceOff
                        : `${Math.round(hud.ambienceVolume * 100)}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    aria-label={t.menu.ambience}
                    data-testid="ambience-volume-slider"
                    value={hud.ambienceMuted ? 0 : Math.round(hud.ambienceVolume * 100)}
                    onChange={(e) => engineRef.current?.setAmbienceVolume(Number(e.target.value) / 100)}
                    className="w-full h-1 accent-[#e6c373] bg-[#2a2f3a] cursor-pointer"
                  />
                </div>
              </div>

              {/* Right Column: Pause Gameplay Options + Compact Controls Reference */}
              <div className="flex flex-col gap-2.5 [@media(max-height:460px)]:gap-1.5">
                <div
                  className="w-full border border-[#d6c39c]/22 bg-[#0b0e14]/75 px-3.5 py-2.5 [@media(max-height:460px)]:px-2.5 [@media(max-height:460px)]:py-1.5 flex flex-col gap-1.5 [@media(max-height:460px)]:gap-1"
                  data-testid="pause-options"
                >
                  <span className="font-mono-hud text-[10px] tracking-[0.22em] uppercase text-[#a89f8d]">
                    {t.menu.options}
                  </span>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={touchControlsEnabled}
                    data-testid="toggle-touch-controls-btn"
                    onClick={() => setTouchControlsEnabled((prev) => !prev)}
                    className="w-full flex items-center justify-between gap-2 py-0.5 text-[11px] cursor-pointer group"
                  >
                    <span className="font-display tracking-[0.12em] uppercase text-[#dfd6c3] group-hover:text-[#ffe599] transition-colors">
                      {t.menu.touchControls}
                    </span>
                    <span
                      className={`font-mono-hud text-[10px] tracking-[0.1em] uppercase px-2 py-0.5 border shrink-0 ${
                        touchControlsEnabled
                          ? 'border-[#e6c373]/85 bg-[#e6c373]/18 text-[#ffe9a6]'
                          : 'border-[#5a606c]/55 bg-[#121620] text-[#8d887e]'
                      }`}
                    >
                      {touchControlsEnabled ? t.menu.toggleOn : t.menu.toggleOff}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={showTimerHud}
                    data-testid="toggle-timer-hud-btn"
                    onClick={() => setShowTimerHud((prev) => !prev)}
                    className="w-full flex items-center justify-between gap-2 py-0.5 text-[11px] cursor-pointer group"
                  >
                    <span className="font-display tracking-[0.12em] uppercase text-[#dfd6c3] group-hover:text-[#ffe599] transition-colors">
                      {t.menu.showTimerHud}
                    </span>
                    <span
                      className={`font-mono-hud text-[10px] tracking-[0.1em] uppercase px-2 py-0.5 border shrink-0 ${
                        showTimerHud
                          ? 'border-[#e6c373]/85 bg-[#e6c373]/18 text-[#ffe9a6]'
                          : 'border-[#5a606c]/55 bg-[#121620] text-[#8d887e]'
                      }`}
                    >
                      {showTimerHud ? t.menu.toggleOn : t.menu.toggleOff}
                    </span>
                  </button>
                </div>

                {/* Compact Controls Reference + Remap Button */}
                <div
                  className="w-full border border-[#d6c39c]/18 bg-[#0b0e14]/65 px-3.5 py-2 [@media(max-height:460px)]:px-2.5 [@media(max-height:460px)]:py-1.5 flex-1 flex flex-col justify-between gap-2"
                  data-testid="pause-controls-summary"
                >
                  <div>
                    <p className="font-mono-hud text-[9px] tracking-[0.2em] uppercase text-[#9c927f] mb-0.5">
                      {t.menu.controlsSummaryTitle}
                    </p>
                    <p className="text-[10.5px] [@media(max-height:460px)]:text-[10px] leading-snug text-[#cfc6b4]">
                      {touchControlsEnabled
                        ? t.menu.controlsTouch
                        : hud.gamepadActive
                          ? t.menu.controlsGamepad
                          : t.menu.controlsDesktop}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="pause-configure-controls-btn"
                    onClick={() => setControlsOpen(true)}
                    className="w-full py-1.5 px-2.5 font-display text-[10px] tracking-[0.16em] uppercase border border-[#e6c373]/60 bg-[#e6c373]/10 text-[#ffeec0] hover:bg-[#e6c373]/24 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t.menu.configureControls}
                  </button>
                </div>
              </div>
            </div>

            <div className="w-full grid grid-cols-2 gap-2.5 [@media(max-height:460px)]:gap-2">
              <button
                type="button"
                data-testid="pause-restart-btn"
                onClick={handleRestartRequest}
                className="w-full py-2 [@media(max-height:460px)]:py-1.5 font-display text-xs tracking-[0.2em] uppercase border border-[#6e737b]/55 text-[#d4cbb8] hover:border-[#e6c373]/70 transition-colors cursor-pointer"
              >
                {t.menu.restart}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="w-full py-2 [@media(max-height:460px)]:py-1.5 font-display text-xs tracking-[0.2em] uppercase border border-[#4a4f57]/55 text-[#a69f90] hover:text-[#e6dfd1] transition-colors cursor-pointer"
              >
                {t.menu.exit}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION MODAL (Prevents accidental save overwrite or mid-run reset) */}
      {confirmModal !== null && (
        <div
          data-testid="confirm-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060b]/84 px-4"
        >
          <div className="w-full max-w-sm border border-[#e6c373]/48 bg-[#0e131d] px-6 py-6 flex flex-col items-center gap-4 text-center shadow-[0_24px_64px_rgba(0,0,0,0.88)]">
            <h3 className="font-display text-lg tracking-[0.18em] uppercase text-[#f6eedb]">
              {confirmModal.kind === 'new-game' ? t.menu.confirmNewGameTitle : t.menu.confirmRestartTitle}
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed text-[#cbc2b0]">
              {(confirmModal.kind === 'new-game'
                ? t.menu.confirmNewGameBody
                : t.menu.confirmRestartBody
              ).replace(
                '{count}',
                String(hud.bossRush.active ? hud.bossRush.bossIndex : hud.defeatedBosses.length)
              )}
            </p>
            <div className="w-full flex items-center gap-2.5 pt-1">
              <button
                type="button"
                data-testid="confirm-modal-cancel"
                onClick={handleConfirmModalCancel}
                className="flex-1 py-2.5 font-display text-xs tracking-[0.18em] uppercase border border-[#5a606c]/60 text-[#bfb7a6] hover:border-[#d6c39c]/70 hover:text-[#f5eedf] transition-colors cursor-pointer"
              >
                {t.menu.cancelAction}
              </button>
              <button
                type="button"
                data-testid="confirm-modal-accept"
                onClick={handleConfirmModalAccept}
                className="flex-1 py-2.5 font-display text-xs tracking-[0.18em] uppercase border border-[#c94b5a]/85 bg-[#c94b5a]/22 text-[#fff0f2] hover:bg-[#c94b5a]/36 transition-colors cursor-pointer"
              >
                {t.menu.confirmAction}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER / RETURN TO YOUR TOMB MODAL */}
      {hud.screenState === 'gameover' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#05060a]/90 px-4 overflow-hidden"
          data-testid="death-screen"
        >
          {/* Subtle drifting funerary dust particles */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {[
              { left: '14%', top: '72%', size: 2, opacity: 0.35 },
              { left: '24%', top: '34%', size: 2, opacity: 0.25 },
              { left: '36%', top: '80%', size: 3, opacity: 0.28 },
              { left: '48%', top: '22%', size: 2, opacity: 0.22 },
              { left: '62%', top: '76%', size: 2, opacity: 0.32 },
              { left: '74%', top: '38%', size: 3, opacity: 0.24 },
              { left: '84%', top: '68%', size: 2, opacity: 0.3 },
              { left: '53%', top: '62%', size: 2, opacity: 0.2 },
            ].map((mote, i) => (
              <span
                key={i}
                className="absolute rounded-full bg-[#e6c373] animate-pulse"
                style={{
                  left: mote.left,
                  top: mote.top,
                  width: `${mote.size}px`,
                  height: `${mote.size}px`,
                  opacity: mote.opacity,
                  animationDuration: `${3.2 + (i % 4) * 0.9}s`,
                }}
              />
            ))}
          </div>

          <div
            key={`over-${locale}`}
            className="relative animate-locale-swap w-full max-w-md max-h-[90dvh] overflow-y-auto border border-[#d6c39c]/30 bg-[#0b0d13]/96 px-6 sm:px-8 py-7 sm:py-10 flex flex-col items-center gap-5 sm:gap-7 text-center shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
          >
            {/* Subtle minimalist eclipse crest */}
            <svg viewBox="0 0 64 24" className="w-16 h-6 opacity-75" aria-hidden="true">
              <line x1="2" y1="12" x2="22" y2="12" stroke="#c9b489" strokeWidth="0.75" opacity="0.5" />
              <line x1="42" y1="12" x2="62" y2="12" stroke="#c9b489" strokeWidth="0.75" opacity="0.5" />
              <circle cx="32" cy="12" r="7" fill="none" stroke="#e6c373" strokeWidth="1" opacity="0.85" />
              <circle cx="32" cy="12" r="5" fill="#0b0d13" />
            </svg>

            <div className="flex flex-col items-center gap-2">
              <h2
                data-testid="death-heading"
                className={`font-display text-xl sm:text-2xl ${isCJK ? 'tracking-[0.26em]' : 'tracking-[0.22em]'} text-[#f2ead9] uppercase leading-snug`}
              >
                {t.status.journeyNotOver}
              </h2>
              {lastDefeatBossLocalized && (
                <p className="text-xs sm:text-sm italic tracking-[0.06em] text-[#9f9688] mt-0.5">
                  {t.status.struckBy.includes('{boss}')
                    ? t.status.struckBy.replace('{boss}', lastDefeatBossLocalized)
                    : `${t.status.struckBy} ${lastDefeatBossLocalized}`}
                </p>
              )}
            </div>

            <div className="w-full flex justify-center gap-8 border-t border-b border-[#d6c39c]/16 py-3.5 font-mono-hud">
              <div className="flex flex-col">
                <span className="text-[10px] tracking-[0.18em] text-[#8d857b]">{t.status.seals}</span>
                <span className="text-lg text-[#ebe3d3]" data-testid="death-seals-count">
                  {hud.bossRush.active
                    ? `${hud.bossRush.bossIndex}/${hud.bossRush.totalBosses}`
                    : `${hud.defeatedBosses.length}/12`}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] tracking-[0.18em] text-[#8d857b]">{t.status.deaths}</span>
                <span className="text-lg text-[#ebe3d3]">
                  {hud.bossRush.active ? hud.bossRush.deaths : hud.deaths}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] tracking-[0.18em] text-[#8d857b]">{t.status.time}</span>
                <span className="text-lg text-[#ebe3d3]">
                  {hud.bossRush.active
                    ? formatSplitTimeMs(Math.round(hud.bossRush.elapsedSeconds * 1000))
                    : formatTime(hud.elapsedSeconds)}
                </span>
              </div>
            </div>

            <div className="w-full flex flex-col gap-3">
              <button
                type="button"
                data-start="true"
                data-testid="retry-boss-btn"
                onClick={() => engineRef.current?.retryFromCheckpoint()}
                className="w-full py-3 font-display text-xs tracking-[0.24em] uppercase border border-[#e6c373]/78 bg-[#e6c373]/12 text-[#f7f0e0] hover:bg-[#e6c373]/24 transition-colors cursor-pointer"
              >
                {t.menu.tryAgain}
              </button>
              {hud.bossRush.active && (
                <button
                  type="button"
                  data-testid="retry-boss-rush-full-btn"
                  onClick={() => engineRef.current?.restartBossRushFromScratch()}
                  className="w-full py-2.5 font-display text-xs tracking-[0.2em] uppercase border border-[#ff8e59]/68 bg-[#d94d38]/18 text-[#ffedd9] hover:bg-[#d94d38]/30 transition-colors cursor-pointer"
                >
                  {t.bossRush.restartRunButton}
                </button>
              )}
              <button
                type="button"
                data-testid="return-tomb-btn"
                onClick={() => engineRef.current?.returnToTomb()}
                className="w-full py-3 font-display text-xs tracking-[0.22em] uppercase border border-[#d6c39c]/36 bg-[#131722]/85 text-[#dfd6c3] hover:border-[#e6c373]/72 hover:text-[#fff2cc] transition-colors cursor-pointer"
              >
                {hud.bossRush.active
                  ? hud.bossRush.launchedFromMenu
                    ? t.bossRush.returnToTemple
                    : t.bossRush.exitBossRush
                  : t.menu.returnToTomb}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
