import { useEffect, useState } from 'react';
import endingThroneKingUrl from '../assets/images/ending_throne_king_1798036521844.jpg';
import introFallEclipseUrl from '../assets/images/intro_fall_eclipse_1798036514630.jpg';
import { ALL_LORE_IDS } from '../game/narrative/LoreDatabase';
import { ELEMENT_ORDER, ELEMENTAL_PATHS } from '../game/progression/ElementalProgressionManager';
import { ALL_ACHIEVEMENT_IDS, type AchievementId } from '../game/progression/MasterySeals';
import type { BossId, ElementId } from '../game/types';
import type { LoreId, Translations } from '../i18n';

export type EncyclopediaTab = 'memorials' | 'lore' | 'cinematics' | 'achievements';

interface EncyclopediaModalProps {
  t: Translations;
  isCJK: boolean;
  unlockedAchievements?: string[];
  activeTab?: EncyclopediaTab;
  onTabChange?: (next: EncyclopediaTab) => void;
  onClose: () => void;
  onWatchIntro: () => void;
  onWatchEnding: () => void;
}

const ELEMENT_ACCENT: Record<ElementId, string> = {
  earth: '#e6c373',
  nature: '#76e6c1',
  water: '#6bc5e8',
  fire: '#ff9e44',
};

export function EncyclopediaModal({
  t,
  isCJK,
  unlockedAchievements = [],
  activeTab,
  onTabChange,
  onClose,
  onWatchIntro,
  onWatchEnding,
}: EncyclopediaModalProps) {
  const [internalTab, setInternalTab] = useState<EncyclopediaTab>(activeTab ?? 'memorials');
  const tab = activeTab ?? internalTab;
  const setTab = (next: EncyclopediaTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };
  const [expandedBossId, setExpandedBossId] = useState<BossId | null>('guardian');
  const unlockedSet = new Set(unlockedAchievements);
  const unlockedCount = ALL_ACHIEVEMENT_IDS.filter((id) => unlockedSet.has(id)).length;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  return (
    <div
      data-testid="encyclopedia-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#04060c]/88 px-3 sm:px-6 py-4 select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-3xl max-h-[88dvh] flex flex-col border border-[#d6c39c]/45 bg-[#0b0f18]/98 shadow-[0_24px_75px_rgba(0,0,0,0.94)]">
        <span className="pointer-events-none absolute top-1.5 left-1.5 w-3 h-3 border-t border-l border-[#e6c373]/65" aria-hidden="true" />
        <span className="pointer-events-none absolute top-1.5 right-1.5 w-3 h-3 border-t border-r border-[#e6c373]/65" aria-hidden="true" />
        <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-3 h-3 border-b border-l border-[#e6c373]/65" aria-hidden="true" />
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-3 h-3 border-b border-r border-[#e6c373]/65" aria-hidden="true" />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#d6c39c]/22 px-5 sm:px-7 py-4">
          <div className="flex flex-col gap-1">
            <h2
              className={`font-display text-lg sm:text-2xl uppercase text-[#f6eedc] ${
                isCJK ? 'tracking-[0.22em]' : 'tracking-[0.18em]'
              }`}
            >
              {t.encyclopedia.title}
            </h2>
            <p className="font-mono-hud text-[0.625rem] sm:text-[0.6875rem] tracking-[0.12em] uppercase text-[#a89f8d]">
              {t.encyclopedia.subtitle}
            </p>
          </div>
          <button
            type="button"
            data-testid="encyclopedia-close-btn"
            onClick={onClose}
            aria-label={t.ranking.close}
            className="w-9 h-9 shrink-0 flex items-center justify-center border border-[#d6c39c]/32 bg-[#111622] text-[#d6cbb8] hover:border-[#e6c373] hover:text-[#fff3cf] transition-colors cursor-pointer"
          >
            <svg viewBox="0 0 20 20" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7">
              <line x1="5" y1="5" x2="15" y2="15" />
              <line x1="15" y1="5" x2="5" y2="15" />
            </svg>
          </button>
        </div>

        {/* 4-Tab Navigation: Guardians / World Lore / Mastery Seals / Cinematics */}
        <div className="grid grid-cols-4 border-b border-[#d6c39c]/20 bg-[#080b12]/75">
          <button
            type="button"
            data-testid="encyclopedia-tab-memorials"
            onClick={() => setTab('memorials')}
            className={`py-2.5 px-1.5 sm:px-3 font-display text-[0.625rem] sm:text-xs tracking-[0.12em] sm:tracking-[0.16em] uppercase transition-colors cursor-pointer border-b-2 ${
              tab === 'memorials'
                ? 'border-[#e6c373] text-[#fff4d4] bg-[#e6c373]/10'
                : 'border-transparent text-[#9c9484] hover:text-[#e5dcc9]'
            }`}
          >
            {t.encyclopedia.tabMemorials} (12)
          </button>
          <button
            type="button"
            data-testid="encyclopedia-tab-lore"
            onClick={() => setTab('lore')}
            className={`py-2.5 px-1.5 sm:px-3 font-display text-[0.625rem] sm:text-xs tracking-[0.12em] sm:tracking-[0.16em] uppercase transition-colors cursor-pointer border-b-2 ${
              tab === 'lore'
                ? 'border-[#e6c373] text-[#fff4d4] bg-[#e6c373]/10'
                : 'border-transparent text-[#9c9484] hover:text-[#e5dcc9]'
            }`}
          >
            {t.encyclopedia.tabLore} ({ALL_LORE_IDS.length})
          </button>
          <button
            type="button"
            data-testid="encyclopedia-tab-achievements"
            onClick={() => setTab('achievements')}
            className={`py-2.5 px-1.5 sm:px-3 font-display text-[0.625rem] sm:text-xs tracking-[0.12em] sm:tracking-[0.16em] uppercase transition-colors cursor-pointer border-b-2 ${
              tab === 'achievements'
                ? 'border-[#e6c373] text-[#fff4d4] bg-[#e6c373]/10'
                : 'border-transparent text-[#9c9484] hover:text-[#e5dcc9]'
            }`}
          >
            {t.encyclopedia.tabAchievements} ({unlockedCount}/{ALL_ACHIEVEMENT_IDS.length})
          </button>
          <button
            type="button"
            data-testid="encyclopedia-tab-cinematics"
            onClick={() => setTab('cinematics')}
            className={`py-2.5 px-1.5 sm:px-3 font-display text-[0.625rem] sm:text-xs tracking-[0.12em] sm:tracking-[0.16em] uppercase transition-colors cursor-pointer border-b-2 ${
              tab === 'cinematics'
                ? 'border-[#e6c373] text-[#fff4d4] bg-[#e6c373]/10'
                : 'border-transparent text-[#9c9484] hover:text-[#e5dcc9]'
            }`}
          >
            {t.encyclopedia.tabCinematics} (2)
          </button>
        </div>

        {/* Scrollable Archive Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
          {tab === 'memorials' &&
            ELEMENT_ORDER.map((el) => {
              const bosses = ELEMENTAL_PATHS[el];
              const accent = ELEMENT_ACCENT[el];
              return (
                <div key={el} className="space-y-2">
                  <div className="flex items-center gap-2 border-b border-[#d6c39c]/14 pb-1">
                    <span
                      className="w-2 h-2 rotate-45 shrink-0"
                      style={{ backgroundColor: accent }}
                      aria-hidden="true"
                    />
                    <span className="font-mono-hud text-[0.625rem] tracking-[0.22em] uppercase text-[#bfb5a2]">
                      {t.elements[el]}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {bosses.map((bossId) => {
                      const bossText = t.bosses[bossId];
                      const memorial = t.memorial.entries[bossId];
                      const expanded = expandedBossId === bossId;
                      return (
                        <div
                          key={bossId}
                          className="border border-[#d6c39c]/28 bg-[#101521]/85 px-3.5 py-2.5 transition-colors"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-display text-xs sm:text-sm tracking-[0.12em] text-[#f3ecdc]">
                                {bossText.name}
                              </p>
                              <p className="text-[0.6875rem] italic text-[#9e9688]">{bossText.epithet}</p>
                            </div>
                            <button
                              type="button"
                              data-testid={`encyclopedia-read-${bossId}`}
                              onClick={() => setExpandedBossId(expanded ? null : bossId)}
                              className="px-3 py-1.5 font-mono-hud text-[0.625rem] tracking-[0.14em] uppercase border border-[#d6c39c]/36 text-[#dfd6c3] hover:border-[#e6c373] hover:text-[#fff3cf] transition-colors cursor-pointer shrink-0"
                            >
                              {expanded ? t.journal.hideMemorial : t.journal.readMemorial}
                            </button>
                          </div>

                          {expanded && (
                            <div className="mt-3 pt-3 border-t border-[#d6c39c]/16 space-y-2 text-xs sm:text-sm leading-relaxed text-[#dbd2c0]">
                              {memorial.paragraphs.map((para, idx) => (
                                <p key={idx}>{para}</p>
                              ))}
                              <p className="pt-1 italic text-[#e8cf8b] border-l-2 border-[#e6c373]/60 pl-3">
                                “{memorial.finalLine}”
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

          {tab === 'lore' && (
            <div className="space-y-2.5">
              {ALL_LORE_IDS.map((loreId) => {
                const entry = t.lore[loreId as LoreId];
                return (
                  <div
                    key={loreId}
                    className="border border-[#d6c39c]/28 bg-[#101521]/85 px-4 py-3 space-y-1.5"
                  >
                    <p className="font-display text-xs tracking-[0.18em] uppercase text-[#e6c373]">
                      {entry.title}
                    </p>
                    <p className="text-xs sm:text-sm italic leading-relaxed text-[#e6dfd0]">
                      {entry.text}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'cinematics' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-1">
              {/* Intro Cinematic Card */}
              <div className="border border-[#d6c39c]/32 bg-[#0f1420]/90 flex flex-col overflow-hidden">
                <div className="relative aspect-video w-full overflow-hidden bg-[#05070d] border-b border-[#d6c39c]/20">
                  <img
                    src={introFallEclipseUrl}
                    alt={t.encyclopedia.introTitle}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover pixel-canvas"
                    style={{ imageRendering: 'pixelated' }}
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090d16]/85 via-transparent to-transparent" />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="font-display text-sm tracking-[0.16em] uppercase text-[#f6eedc]">
                      {t.encyclopedia.introTitle}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#beb5a2]">
                      {t.encyclopedia.introDescription}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="encyclopedia-watch-intro"
                    onClick={onWatchIntro}
                    className="w-full py-2.5 font-display text-xs tracking-[0.2em] uppercase border border-[#e6c373]/80 bg-[#e6c373]/16 text-[#fff4d6] hover:bg-[#e6c373]/28 transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                      <polygon points="4,2 14,8 4,14" />
                    </svg>
                    <span>{t.encyclopedia.watchVideo}</span>
                  </button>
                </div>
              </div>

              {/* Ending Cinematic Card */}
              <div className="border border-[#d6c39c]/32 bg-[#0f1420]/90 flex flex-col overflow-hidden">
                <div className="relative aspect-video w-full overflow-hidden bg-[#05070d] border-b border-[#d6c39c]/20">
                  <img
                    src={endingThroneKingUrl}
                    alt={t.encyclopedia.endingTitle}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover pixel-canvas"
                    style={{ imageRendering: 'pixelated' }}
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090d16]/85 via-transparent to-transparent" />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="font-display text-sm tracking-[0.16em] uppercase text-[#f6eedc]">
                      {t.encyclopedia.endingTitle}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#beb5a2]">
                      {t.encyclopedia.endingDescription}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="encyclopedia-watch-ending"
                    onClick={onWatchEnding}
                    className="w-full py-2.5 font-display text-xs tracking-[0.2em] uppercase border border-[#e6c373]/80 bg-[#e6c373]/16 text-[#fff4d6] hover:bg-[#e6c373]/28 transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                      <polygon points="4,2 14,8 4,14" />
                    </svg>
                    <span>{t.encyclopedia.watchVideo}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'achievements' && (
            <div className="space-y-3" data-testid="encyclopedia-achievements-panel">
              <div className="flex items-center justify-between gap-2 border-b border-[#d6c39c]/16 pb-2">
                <p className="text-xs italic text-[#b5ac9a]">{t.encyclopedia.achievementsSubtitle}</p>
                <span className="font-mono-hud text-xs text-[#ffe082] shrink-0">
                  {unlockedCount}/{ALL_ACHIEVEMENT_IDS.length}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ALL_ACHIEVEMENT_IDS.map((achId: AchievementId) => {
                  const unlocked = unlockedSet.has(achId);
                  const copy = t.encyclopedia.achievements[achId];
                  return (
                    <div
                      key={achId}
                      data-testid={`achievement-card-${achId}`}
                      data-unlocked={unlocked ? 'true' : 'false'}
                      className={`border px-3.5 py-3 flex items-start gap-3 transition-colors ${
                        unlocked
                          ? 'border-[#e6c373]/55 bg-[#141a28]/90'
                          : 'border-[#d6c39c]/16 bg-[#0b0f18]/70 opacity-65'
                      }`}
                    >
                      <div className="mt-0.5 shrink-0">
                        <svg viewBox="0 0 22 22" className="w-5 h-5" aria-hidden="true">
                          <polygon
                            points="11,1.5 20.5,11 11,20.5 1.5,11"
                            fill={unlocked ? '#e6c373' : 'rgba(20,24,34,0.85)'}
                            stroke={unlocked ? '#fff4d4' : '#575e6b'}
                            strokeWidth="1.3"
                          />
                          {unlocked && (
                            <polygon points="11,6 16,11 11,16 6,11" fill="#fff7df" />
                          )}
                        </svg>
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <p
                            className={`font-display text-xs tracking-[0.14em] uppercase ${
                              unlocked ? 'text-[#fff4d6]' : 'text-[#9d9586]'
                            }`}
                          >
                            {copy.title}
                          </p>
                          {!unlocked && (
                            <span className="font-mono-hud text-[0.5625rem] tracking-[0.14em] uppercase text-[#757a85]">
                              · {t.encyclopedia.achievementLocked}
                            </span>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-[#c6bda9]">
                          {copy.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-[#d6c39c]/18 px-5 sm:px-7 py-3 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 font-display text-xs tracking-[0.2em] uppercase border border-[#d6c39c]/42 bg-[#111622] text-[#e7decb] hover:border-[#e6c373] hover:text-[#fff3cf] transition-colors cursor-pointer"
          >
            {t.ranking.close}
          </button>
        </div>
      </div>
    </div>
  );
}
