import { useEffect, useState } from 'react';
import {
  BOSS_PROGRESSION_TABLE,
  BOSS_RUSH_ORDER,
} from '../game/progression/ElementalProgressionManager';
import {
  COUNTRIES,
  formatSplitTimeMs,
  getDefaultCountryForLocale,
} from '../game/ranking/countries';
import {
  PLAYER_NAME_MAX_LENGTH,
  sanitizeBossRushInput,
  submitBossRushRankingEntry,
} from '../game/ranking/RankingService';
import type { BossId, ElementId, HudSnapshot } from '../game/types';
import type { Locale, Translations } from '../i18n';

interface BossRushModalProps {
  t: Translations;
  locale: Locale;
  isCJK: boolean;
  bossRush: HudSnapshot['bossRush'];
  onStart: () => void;
  onClose: () => void;
  onOpenBossRushRanking: (highlightEntryId?: string) => void;
}

const ELEMENT_ACCENT: Record<ElementId, string> = {
  earth: '#e6c373',
  nature: '#76e6c1',
  water: '#6bc5e8',
  fire: '#ff9e44',
};

export function BossRushModal({
  t,
  locale,
  isCJK,
  bossRush,
  onStart,
  onClose,
  onOpenBossRushRanking,
}: BossRushModalProps) {
  const [playerName, setPlayerName] = useState<string>('');
  const [countryCode, setCountryCode] = useState<string>(() => getDefaultCountryForLocale(locale));
  const [submitting, setSubmitting] = useState(false);
  const [submittedEntryId, setSubmittedEntryId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (document.querySelector('[data-testid="ranking-modal"]')) {
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const totalMs = Math.max(1000, Math.round(bossRush.elapsedSeconds * 1000));

  const handleSubmitBossRushRanking = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (bossRush.immortalUsed || submitting || submittedEntryId) return;

    const check = sanitizeBossRushInput({
      playerName,
      countryCode,
      bossTimesMs: bossRush.bossSplitsMs,
      totalTimeMs: totalMs,
      deaths: bossRush.deaths,
    });
    if (!check.ok) {
      setSubmitError(t.ranking.invalidNameError);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const saved = await submitBossRushRankingEntry({
        playerName: check.data.playerName,
        countryCode: check.data.countryCode,
        bossTimesMs: check.data.bossTimesMs,
        totalTimeMs: check.data.totalTimeMs,
        deaths: check.data.deaths,
      });
      setSubmittedEntryId(saved.id);
    } catch {
      setSubmitError(t.ranking.submitError);
    } finally {
      setSubmitting(false);
    }
  };

  if (bossRush.completed) {
    return (
      <div
        data-testid="boss-rush-victory-modal"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#04050a]/88 px-3 sm:px-6 py-4 select-none"
      >
        <div className="relative w-full max-w-2xl max-h-[90dvh] flex flex-col border border-[#e6c373]/55 bg-[#0b0e17]/98 shadow-[0_24px_75px_rgba(0,0,0,0.92)]">
          <span className="pointer-events-none absolute top-1.5 left-1.5 w-3 h-3 border-t border-l border-[#ffdf85]/70" aria-hidden="true" />
          <span className="pointer-events-none absolute top-1.5 right-1.5 w-3 h-3 border-t border-r border-[#ffdf85]/70" aria-hidden="true" />
          <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-3 h-3 border-b border-l border-[#ffdf85]/70" aria-hidden="true" />
          <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-3 h-3 border-b border-r border-[#ffdf85]/70" aria-hidden="true" />

          <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 sm:py-6 space-y-5">
            {/* Title */}
            <div className="text-center space-y-1.5">
              {bossRush.newRecord && (
                <p className="font-mono-hud text-[10px] tracking-[0.26em] uppercase text-[#ffe082]">
                  ★ {t.bossRush.newRecord} ★
                </p>
              )}
              <h2
                className={`font-display text-xl sm:text-2xl uppercase text-[#fff5dc] ${
                  isCJK ? 'tracking-[0.22em]' : 'tracking-[0.18em]'
                }`}
              >
                {t.bossRush.victoryTitle}
              </h2>
              <p className="text-xs sm:text-sm italic text-[#c4bba8]">{t.bossRush.victorySubtitle}</p>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-3 gap-2 border-t border-b border-[#e6c373]/22 py-3 text-center font-mono-hud">
              <div className="flex flex-col">
                <span className="text-[10px] tracking-[0.16em] text-[#968d7d] uppercase">
                  {t.status.seals}
                </span>
                <span className="text-base sm:text-lg text-[#f7f0df]">12/12</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] tracking-[0.16em] text-[#968d7d] uppercase">
                  {t.ranking.totalTimeCol}
                </span>
                <span className="text-base sm:text-lg text-[#ffe082]" data-testid="boss-rush-total-time">
                  {formatSplitTimeMs(totalMs)}
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[10px] tracking-[0.16em] text-[#968d7d] uppercase">
                  {t.status.deaths}
                </span>
                <span className="inline-flex items-center gap-1 text-base sm:text-lg text-[#f7f0df]">
                  {bossRush.deaths}
                  {bossRush.deaths === 0 && (
                    <svg viewBox="0 0 20 20" className="w-3.5 h-3.5 text-[#ffe082]" fill="currentColor" aria-hidden="true">
                      <path d="M2.5 14.5L4 6.5l4 3.5L10 4.5l2 5.5 4-3.5 1.5 8h-15z" />
                      <rect x="3" y="15.5" width="14" height="1.5" />
                    </svg>
                  )}
                </span>
              </div>
            </div>

            {/* Per-Boss Split Breakdown (all 12 bosses ordered #1 -> #12 by difficulty) */}
            <div className="space-y-2.5" data-testid="boss-rush-victory-splits">
              <p className="font-mono-hud text-[10px] tracking-[0.2em] uppercase text-[#b8ae9b]">
                {t.ranking.bossSplitsLabel}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {BOSS_RUSH_ORDER.map((bossId: BossId, idx: number) => {
                  const splitMs = bossRush.bossSplitsMs[bossId] ?? 0;
                  const meta = BOSS_PROGRESSION_TABLE[bossId];
                  return (
                    <div
                      key={bossId}
                      className="flex items-center justify-between gap-2 border border-[#d6c39c]/20 bg-[#0e1320]/80 px-3 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono-hud text-[10px] text-[#8f8778] w-5 shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span
                          className="w-1.5 h-1.5 rotate-45 shrink-0"
                          style={{ backgroundColor: ELEMENT_ACCENT[meta.element] }}
                          aria-hidden="true"
                        />
                        <span className="text-[#dfd6c3] truncate">{t.bosses[bossId].shortName}</span>
                      </div>
                      <span className="font-mono-hud text-[#f4d78b] shrink-0">
                        {formatSplitTimeMs(splitMs)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Register in Global Boss Rush Ranking */}
            <div className="border border-[#e6c373]/30 bg-[#0e1320]/85 px-4 py-3.5 space-y-3">
              <p className="font-display text-xs tracking-[0.18em] uppercase text-[#f4e4bc]">
                {t.ranking.registerBossRushTitle}
              </p>
              {bossRush.immortalUsed ? (
                <div
                  data-testid="boss-rush-ranking-immortal-blocked"
                  className="flex flex-col items-start gap-2.5"
                >
                  <p className="text-xs text-[#e6c373] leading-relaxed">
                    {t.ranking.immortalBlockedNotice}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenBossRushRanking()}
                    className="px-3.5 py-2 font-mono-hud text-[10px] tracking-[0.14em] uppercase border border-[#d6c39c]/32 text-[#d6cbb8] hover:border-[#e6c373] hover:text-[#fff3cf] transition-colors cursor-pointer"
                  >
                    {t.ranking.viewBossRushRanking}
                  </button>
                </div>
              ) : submittedEntryId ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-[#8fe8b9]">{t.ranking.submittedSuccess}</p>
                  <button
                    type="button"
                    data-testid="boss-rush-view-ranking-btn"
                    onClick={() => onOpenBossRushRanking(submittedEntryId)}
                    className="px-4 py-2 font-display text-[11px] tracking-[0.18em] uppercase border border-[#e6c373]/80 bg-[#e6c373]/16 text-[#fff3cf] hover:bg-[#e6c373]/28 transition-colors cursor-pointer"
                  >
                    {t.ranking.viewBossRushRanking}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitBossRushRanking} className="space-y-2.5">
                  <p className="text-[11px] text-[#a69d8c] leading-snug">
                    {t.ranking.anonymousNote}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="flex flex-col gap-1 text-left">
                      <span className="font-mono-hud text-[10px] tracking-[0.14em] uppercase text-[#a69d8c]">
                        {t.ranking.nameLabel}
                      </span>
                      <input
                        type="text"
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        maxLength={PLAYER_NAME_MAX_LENGTH}
                        placeholder={t.ranking.namePlaceholder}
                        className="px-3 py-1.5 text-xs bg-[#080b12] border border-[#d6c39c]/35 text-[#f4ecdc] focus:outline-none focus:border-[#e6c373]"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-left">
                      <span className="font-mono-hud text-[10px] tracking-[0.14em] uppercase text-[#a69d8c]">
                        {t.ranking.countryLabel}
                      </span>
                      <select
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        className="px-3 py-1.5 text-xs bg-[#080b12] border border-[#d6c39c]/35 text-[#f4ecdc] focus:outline-none focus:border-[#e6c373]"
                      >
                        {COUNTRIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.flag} {c.names[locale]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {submitError && <p className="text-xs text-[#f28590]">{submitError}</p>}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      data-testid="boss-rush-submit-ranking-btn"
                      className="px-4 py-2 font-display text-[11px] tracking-[0.18em] uppercase border border-[#e6c373]/80 bg-[#e6c373]/18 text-[#fff4d6] hover:bg-[#e6c373]/30 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {submitting ? t.ranking.submitting : t.ranking.submitButton}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenBossRushRanking()}
                      className="px-3.5 py-2 font-mono-hud text-[10px] tracking-[0.14em] uppercase border border-[#d6c39c]/32 text-[#d6cbb8] hover:border-[#e6c373] hover:text-[#fff3cf] transition-colors cursor-pointer"
                    >
                      {t.ranking.viewBossRushRanking}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="border-t border-[#d6c39c]/20 px-5 sm:px-7 py-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="boss-rush-replay-btn"
              onClick={onStart}
              className="w-full py-2.5 font-display text-xs tracking-[0.2em] uppercase border border-[#e6c373]/80 bg-[#e6c373]/16 text-[#fff4d6] hover:bg-[#e6c373]/28 transition-colors cursor-pointer"
            >
              {t.bossRush.playAgain}
            </button>
            <button
              type="button"
              data-testid="boss-rush-exit-btn"
              onClick={onClose}
              className="w-full py-2.5 font-display text-xs tracking-[0.2em] uppercase border border-[#d6c39c]/38 bg-[#121724] text-[#dfd6c3] hover:border-[#e6c373] hover:text-[#fff3cf] transition-colors cursor-pointer"
            >
              {bossRush.launchedFromMenu ? t.ending.returnToTitle : t.menu.returnToTomb}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Pre-Run Altar Screen
  return (
    <div
      data-testid="boss-rush-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04050a]/86 px-3 sm:px-6 py-3 sm:py-4 select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-testid="boss-rush-altar-card"
        className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto border border-[#d96d54]/55 bg-[#0c0e16]/98 px-6 py-6 [@media(max-height:460px)]:px-4 [@media(max-height:460px)]:py-3 shadow-[0_24px_75px_rgba(0,0,0,0.92)] flex flex-col gap-5 [@media(max-height:460px)]:gap-2.5 text-center"
      >
        <span className="pointer-events-none absolute top-1.5 left-1.5 w-3 h-3 border-t border-l border-[#ff9b6a]/65" aria-hidden="true" />
        <span className="pointer-events-none absolute top-1.5 right-1.5 w-3 h-3 border-t border-r border-[#ff9b6a]/65" aria-hidden="true" />
        <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-3 h-3 border-b border-l border-[#ff9b6a]/65" aria-hidden="true" />
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-3 h-3 border-b border-r border-[#ff9b6a]/65" aria-hidden="true" />

        <div className="space-y-1.5 [@media(max-height:460px)]:space-y-0.5">
          <h2
            className={`font-display text-xl sm:text-2xl [@media(max-height:460px)]:text-base uppercase text-[#fff1d9] ${
              isCJK ? 'tracking-[0.22em]' : 'tracking-[0.18em]'
            }`}
          >
            {t.bossRush.title}
          </h2>
          <p className="text-xs sm:text-sm [@media(max-height:460px)]:text-[11px] italic text-[#c4b8a6]">
            {t.bossRush.subtitle}
          </p>
        </div>

        <div className="border-t border-b border-[#d6c39c]/18 py-3.5 [@media(max-height:460px)]:py-2 space-y-2 [@media(max-height:460px)]:space-y-1 text-left text-xs [@media(max-height:460px)]:text-[11px] text-[#e0d6c3]">
          <div className="flex items-start gap-2">
            <span className="text-[#ff8f5e] shrink-0">◆</span>
            <span>{t.bossRush.difficultyOrderNote}</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[#ff8f5e] shrink-0">◆</span>
            <span>{t.bossRush.warningWindow}</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[#ff8f5e] shrink-0">◆</span>
            <span>{t.bossRush.warningSkills}</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-[#e6c373] shrink-0">◆</span>
            <span className="text-[#b8b09e]">{t.bossRush.warningSave}</span>
          </div>
        </div>

        <div className="flex items-center justify-between px-3.5 py-2 border border-[#d6c39c]/22 bg-[#090c14] font-mono-hud text-xs">
          <span className="uppercase tracking-[0.14em] text-[#9c9383]">{t.bossRush.bestTime}</span>
          <span className="text-[#ffe082]">
            {bossRush.bestTimeSeconds !== null
              ? formatSplitTimeMs(Math.round(bossRush.bestTimeSeconds * 1000))
              : t.bossRush.noBestTime}
          </span>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-testid="boss-rush-start-btn"
            onClick={onStart}
            className="w-full py-3 font-display text-xs tracking-[0.22em] uppercase border border-[#ff8e59]/85 bg-[#d94d38]/24 text-[#fff3df] hover:bg-[#d94d38]/38 transition-colors cursor-pointer"
          >
            {t.bossRush.startButton}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onOpenBossRushRanking()}
              className="py-2 font-display text-[11px] tracking-[0.16em] uppercase border border-[#e6c373]/48 text-[#ecd8a4] hover:border-[#e6c373] hover:text-[#fff4d6] transition-colors cursor-pointer"
            >
              {t.menu.ranking}
            </button>
            <button
              type="button"
              data-testid="boss-rush-close-btn"
              onClick={onClose}
              className="py-2 font-display text-[11px] tracking-[0.16em] uppercase border border-[#5a606c]/55 text-[#bdb4a2] hover:border-[#d6c39c]/70 hover:text-[#f5eedf] transition-colors cursor-pointer"
            >
              {t.ranking.close}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
