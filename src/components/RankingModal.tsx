import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BOSS_PROGRESSION_TABLE,
  BOSS_RUSH_ORDER,
} from '../game/progression/ElementalProgressionManager';
import {
  formatRankingTime,
  formatSplitTimeMs,
  getCountryByCode,
} from '../game/ranking/countries';
import {
  fetchTopBossRushRankings,
  fetchTopDeathlessRankings,
  fetchTopRankings,
  type BossRushRankingEntry,
  type RankingEntry,
} from '../game/ranking/RankingService';
import type { BossId, ElementId } from '../game/types';
import type { Locale, Translations } from '../i18n';

export type RankingTab = 'all' | 'deathless' | 'boss-rush';

interface RankingModalProps {
  t: Translations;
  locale: Locale;
  isCJK: boolean;
  initialTab?: RankingTab;
  highlightEntryId?: string | null;
  onClose: () => void;
}

const ELEMENT_ACCENT: Record<ElementId, string> = {
  earth: '#e6c373',
  nature: '#76e6c1',
  water: '#6bc5e8',
  fire: '#ff9e44',
};

export function RankingModal({
  t,
  locale,
  isCJK,
  initialTab = 'all',
  highlightEntryId = null,
  onClose,
}: RankingModalProps) {
  const [activeTab, setActiveTab] = useState<RankingTab>(initialTab);
  const [entries, setEntries] = useState<RankingEntry[]>([]);
  const [deathlessEntries, setDeathlessEntries] = useState<RankingEntry[]>([]);
  const [bossRushEntries, setBossRushEntries] = useState<BossRushRankingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [bossFilter, setBossFilter] = useState<'total' | BossId>('total');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const loadRankings = useCallback(async () => {
    setLoading(true);
    setHasError(false);
    try {
      const [campaignList, deathlessList, rushList] = await Promise.all([
        fetchTopRankings(100),
        fetchTopDeathlessRankings(100),
        fetchTopBossRushRankings(100),
      ]);
      setEntries(campaignList);
      setDeathlessEntries(deathlessList);
      setBossRushEntries(rushList);
      const initialExpanded: Record<string, boolean> = {};
      rushList.slice(0, 3).forEach((entry) => {
        initialExpanded[entry.id] = true;
      });
      if (highlightEntryId) {
        initialExpanded[highlightEntryId] = true;
      }
      setExpandedIds(initialExpanded);
    } catch {
      setHasError(true);
    } finally {
      setLoading(false);
    }
  }, [highlightEntryId]);

  useEffect(() => {
    void loadRankings();
  }, [loadRankings]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const filteredCampaignEntries = useMemo(() => {
    if (activeTab === 'deathless') {
      return deathlessEntries;
    }
    return entries;
  }, [entries, deathlessEntries, activeTab]);

  const sortedBossRushEntries = useMemo(() => {
    const copy = [...bossRushEntries];
    if (bossFilter === 'total') {
      copy.sort((a, b) => {
        if (a.totalTimeMs !== b.totalTimeMs) return a.totalTimeMs - b.totalTimeMs;
        if (a.deaths !== b.deaths) return a.deaths - b.deaths;
        return a.createdAtMs - b.createdAtMs;
      });
    } else {
      copy.sort((a, b) => {
        const ta = a.bossTimesMs[bossFilter] ?? Number.MAX_SAFE_INTEGER;
        const tb = b.bossTimesMs[bossFilter] ?? Number.MAX_SAFE_INTEGER;
        if (ta !== tb) return ta - tb;
        if (a.totalTimeMs !== b.totalTimeMs) return a.totalTimeMs - b.totalTimeMs;
        return a.deaths - b.deaths;
      });
    }
    return copy;
  }, [bossRushEntries, bossFilter]);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div
      data-testid="ranking-modal"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#04060c]/86 px-3 sm:px-6 py-4 select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-3xl max-h-[88dvh] flex flex-col border border-[#d6c39c]/42 bg-[#0b0f18]/98 shadow-[0_24px_70px_rgba(0,0,0,0.9)]">
        {/* Corner ornaments */}
        <span className="pointer-events-none absolute top-1.5 left-1.5 w-3 h-3 border-t border-l border-[#e6c373]/60" aria-hidden="true" />
        <span className="pointer-events-none absolute top-1.5 right-1.5 w-3 h-3 border-t border-r border-[#e6c373]/60" aria-hidden="true" />
        <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-3 h-3 border-b border-l border-[#e6c373]/60" aria-hidden="true" />
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-3 h-3 border-b border-r border-[#e6c373]/60" aria-hidden="true" />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#d6c39c]/20 px-5 sm:px-7 py-4 sm:py-5">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2.5">
              <svg
                viewBox="0 0 24 24"
                className="w-5 h-5 text-[#e6c373] shrink-0"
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
              <h2
                className={`font-display text-lg sm:text-2xl uppercase text-[#f6eedc] ${
                  isCJK ? 'tracking-[0.22em]' : 'tracking-[0.18em]'
                }`}
              >
                {t.ranking.title}
              </h2>
            </div>
            <p className="font-mono-hud text-[0.625rem] sm:text-[0.6875rem] tracking-[0.14em] uppercase text-[#a89f8d]">
              {activeTab === 'boss-rush' ? t.ranking.bossRushSubtitle : t.ranking.subtitle}
            </p>
          </div>

          <button
            type="button"
            data-testid="ranking-close-btn"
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

        {/* Ranking Mode Tabs: Geral / Sem Mortes / Boss Rush */}
        <div className="grid grid-cols-3 border-b border-[#d6c39c]/20 bg-[#080b12]/70">
          <button
            type="button"
            data-testid="ranking-tab-all"
            onClick={() => setActiveTab('all')}
            className={`py-2.5 px-2 sm:px-4 font-display text-[0.6875rem] sm:text-xs tracking-[0.15em] uppercase transition-colors cursor-pointer border-b-2 ${
              activeTab === 'all'
                ? 'border-[#e6c373] text-[#fff4d4] bg-[#e6c373]/10'
                : 'border-transparent text-[#9c9484] hover:text-[#e5dcc9]'
            }`}
          >
            {t.ranking.filterAll}
          </button>
          <button
            type="button"
            data-testid="ranking-tab-deathless"
            onClick={() => setActiveTab('deathless')}
            className={`py-2.5 px-2 sm:px-4 font-display text-[0.6875rem] sm:text-xs tracking-[0.15em] uppercase transition-colors cursor-pointer border-b-2 inline-flex items-center justify-center gap-1.5 ${
              activeTab === 'deathless'
                ? 'border-[#ffe082] text-[#fff6d6] bg-[#ffe082]/10'
                : 'border-transparent text-[#9c9484] hover:text-[#e5dcc9]'
            }`}
          >
            <svg viewBox="0 0 20 20" className="w-3.5 h-3.5 text-[#ffe082] shrink-0" fill="currentColor" aria-hidden="true">
              <path d="M2.5 14.5L4 6.5l4 3.5L10 4.5l2 5.5 4-3.5 1.5 8h-15z" />
              <rect x="3" y="15.5" width="14" height="1.5" />
            </svg>
            <span className="truncate">{t.ranking.filterDeathless}</span>
          </button>
          <button
            type="button"
            data-testid="ranking-tab-boss-rush"
            onClick={() => setActiveTab('boss-rush')}
            className={`py-2.5 px-2 sm:px-4 font-display text-[0.6875rem] sm:text-xs tracking-[0.15em] uppercase transition-colors cursor-pointer border-b-2 inline-flex items-center justify-center gap-1.5 ${
              activeTab === 'boss-rush'
                ? 'border-[#ff8e59] text-[#ffebd8] bg-[#d94d38]/14'
                : 'border-transparent text-[#9c9484] hover:text-[#e5dcc9]'
            }`}
          >
            <span className="truncate">{t.ranking.filterBossRush}</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
              <span className="w-6 h-6 rounded-full border-2 border-[#e6c373]/30 border-t-[#e6c373] animate-spin" />
              <p className="font-mono-hud text-xs tracking-[0.16em] uppercase text-[#b5ac9a]">
                {t.ranking.loading}
              </p>
            </div>
          ) : hasError ? (
            <div className="py-12 flex flex-col items-center justify-center gap-4 text-center">
              <p className="text-sm text-[#d2c6b2] max-w-sm">{t.ranking.errorLoad}</p>
              <button
                type="button"
                onClick={() => void loadRankings()}
                className="px-5 py-2 font-display text-xs tracking-[0.2em] uppercase border border-[#e6c373]/72 text-[#f6edd9] hover:bg-[#e6c373]/18 transition-colors cursor-pointer"
              >
                {t.ranking.retry}
              </button>
            </div>
          ) : activeTab === 'boss-rush' ? (
            <div className="space-y-4">
              {/* Boss Rush Sort/Filter bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#d6c39c]/16">
                <label className="flex items-center gap-2 text-xs text-[#b5ac9a]">
                  <span className="font-mono-hud text-[0.625rem] tracking-[0.14em] uppercase">
                    {t.ranking.bossFilterLabel}:
                  </span>
                  <select
                    data-testid="boss-rush-sort-select"
                    value={bossFilter}
                    onChange={(e) => setBossFilter(e.target.value as 'total' | BossId)}
                    className="px-2.5 py-1 text-xs bg-[#0d121d] border border-[#d6c39c]/32 text-[#f4ecdc] focus:outline-none focus:border-[#e6c373] cursor-pointer"
                  >
                    <option value="total">{t.ranking.bossFilterAll}</option>
                    {BOSS_RUSH_ORDER.map((bossId, idx) => (
                      <option key={bossId} value={bossId}>
                        #{idx + 1} · {t.bosses[bossId].name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {sortedBossRushEntries.length === 0 ? (
                <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
                  <svg viewBox="0 0 40 40" className="w-10 h-10 opacity-50" aria-hidden="true">
                    <circle cx="20" cy="20" r="14" fill="none" stroke="#ff8e59" strokeWidth="1.2" />
                    <circle cx="20" cy="20" r="10.5" fill="#0b0f18" />
                  </svg>
                  <p className="text-sm italic text-[#b6ad9b] max-w-md">{t.ranking.emptyBossRush}</p>
                </div>
              ) : (
                <div className="space-y-2.5" data-testid="boss-rush-ranking-list">
                  {sortedBossRushEntries.map((entry, idx) => {
                    const rank = idx + 1;
                    const country = getCountryByCode(entry.countryCode);
                    const countryLabel = country ? country.names[locale] : entry.countryCode;
                    const flag = country?.flag ?? '🌐';
                    const isHighlighted = highlightEntryId !== null && entry.id === highlightEntryId;
                    const isExpanded = Boolean(expandedIds[entry.id]);

                    const rankColor =
                      rank === 1
                        ? 'text-[#ffe082]'
                        : rank === 2
                          ? 'text-[#d4dce6]'
                          : rank === 3
                            ? 'text-[#dfa26e]'
                            : 'text-[#8e877a]';

                    return (
                      <div
                        key={entry.id}
                        className={`border transition-colors ${
                          isHighlighted
                            ? 'border-[#e6c373]/75 bg-[#e6c373]/12'
                            : 'border-[#d6c39c]/22 bg-[#0e1320]/75'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleExpanded(entry.id)}
                          className="w-full px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-[#141b2c]/70 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className={`font-mono-hud text-xs font-semibold w-6 text-center shrink-0 ${rankColor}`}>
                              #{rank}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-display text-xs sm:text-sm tracking-[0.06em] text-[#f4ecdc] truncate">
                                  {entry.playerName}
                                </span>
                                {entry.deaths === 0 && (
                                  <span
                                    title={t.ranking.deathlessBadge}
                                    aria-label={t.ranking.deathlessBadge}
                                    className="inline-flex items-center shrink-0 text-[#ffe082]"
                                  >
                                    <svg viewBox="0 0 20 20" className="w-3.5 h-3.5" fill="currentColor" aria-hidden="true">
                                      <path d="M2.5 14.5L4 6.5l4 3.5L10 4.5l2 5.5 4-3.5 1.5 8h-15z" />
                                      <rect x="3" y="15.5" width="14" height="1.5" />
                                    </svg>
                                  </span>
                                )}
                              </div>
                              <p className="text-[0.6875rem] text-[#afa696] whitespace-nowrap">
                                <span className="mr-1" aria-hidden="true">{flag}</span>
                                <span>{countryLabel}</span>
                                <span className="mx-1.5 text-[#5a606c]">·</span>
                                <span className={entry.deaths === 0 ? 'text-[#ffe082]' : ''}>
                                  {entry.deaths} {t.ranking.deathsCol.toLowerCase()}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            {bossFilter !== 'total' && (
                              <div className="text-right">
                                <p className="font-mono-hud text-[0.5625rem] uppercase tracking-[0.12em] text-[#ffad85]">
                                  {t.bosses[bossFilter].shortName}
                                </p>
                                <p className="font-mono-hud text-xs sm:text-sm text-[#ffd29e]">
                                  {formatSplitTimeMs(entry.bossTimesMs[bossFilter] ?? 0)}
                                </p>
                              </div>
                            )}
                            <div className="text-right">
                              <p className="font-mono-hud text-[0.5625rem] uppercase tracking-[0.12em] text-[#9b9282]">
                                {t.ranking.totalTimeCol}
                              </p>
                              <p className="font-mono-hud text-xs sm:text-sm font-semibold text-[#ffe082]">
                                {formatSplitTimeMs(entry.totalTimeMs)}
                              </p>
                            </div>
                            <span className="font-mono-hud text-[0.625rem] tracking-[0.1em] uppercase text-[#bfb6a4] border border-[#d6c39c]/28 px-2 py-1">
                              {isExpanded ? t.ranking.hideSplits : t.ranking.showSplits}
                            </span>
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="border-t border-[#d6c39c]/16 px-3.5 py-3 bg-[#080c15]/80 space-y-2.5">
                            <div className="flex items-center justify-between text-[0.625rem] font-mono-hud uppercase tracking-[0.16em] text-[#a79e8d]">
                              <span>{t.ranking.bossSplitsLabel}</span>
                              <span className="text-[#ffe082]">
                                {t.ranking.totalTimeCol}: {formatSplitTimeMs(entry.totalTimeMs)}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {BOSS_RUSH_ORDER.map((bossId, bossIdx) => {
                                const isFocused = bossFilter === bossId;
                                const meta = BOSS_PROGRESSION_TABLE[bossId];
                                return (
                                  <div
                                    key={bossId}
                                    className={`flex items-center justify-between gap-2 text-[0.6875rem] border px-2.5 py-1.5 ${
                                      isFocused
                                        ? 'border-[#ff8e59]/60 bg-[#ff8e59]/18 text-[#fff3df]'
                                        : 'border-[#d6c39c]/16 bg-[#0d121d]/85 text-[#d8cfc0]'
                                    }`}
                                  >
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <span className="font-mono-hud text-[0.5938rem] text-[#8f8778] w-4 shrink-0">
                                        {String(bossIdx + 1).padStart(2, '0')}
                                      </span>
                                      <span
                                        className="w-1.5 h-1.5 rotate-45 shrink-0"
                                        style={{ backgroundColor: ELEMENT_ACCENT[meta.element] }}
                                        aria-hidden="true"
                                      />
                                      <span className="truncate">{t.bosses[bossId].shortName}</span>
                                    </div>
                                    <span className="font-mono-hud text-[#f4d78b] shrink-0">
                                      {formatSplitTimeMs(entry.bossTimesMs[bossId] ?? 0)}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : filteredCampaignEntries.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
              <svg viewBox="0 0 40 40" className="w-10 h-10 opacity-50" aria-hidden="true">
                <circle cx="20" cy="20" r="14" fill="none" stroke="#e6c373" strokeWidth="1.2" />
                <circle cx="20" cy="20" r="10.5" fill="#0b0f18" />
              </svg>
              <p className="text-sm italic text-[#b6ad9b] max-w-md">
                {activeTab === 'deathless' ? t.ranking.emptyDeathless : t.ranking.empty}
              </p>
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#d6c39c]/22 font-mono-hud text-[0.625rem] tracking-[0.18em] uppercase text-[#988f7e]">
                    <th className="py-2 pr-2 w-10 text-center">{t.ranking.rankCol}</th>
                    <th className="py-2 px-2">{t.ranking.playerCol}</th>
                    <th className="py-2 px-2">{t.ranking.countryCol}</th>
                    <th className="py-2 px-2 text-right">{t.ranking.timeCol}</th>
                    <th className="py-2 pl-2 text-right hidden sm:table-cell">{t.ranking.deathsCol}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d6c39c]/10">
                  {filteredCampaignEntries.map((entry, idx) => {
                    const rank = idx + 1;
                    const country = getCountryByCode(entry.countryCode);
                    const countryLabel = country ? country.names[locale] : entry.countryCode;
                    const flag = country?.flag ?? '🌐';
                    const isHighlighted = highlightEntryId !== null && entry.id === highlightEntryId;

                    const rankColor =
                      rank === 1
                        ? 'text-[#ffe082]'
                        : rank === 2
                          ? 'text-[#d4dce6]'
                          : rank === 3
                            ? 'text-[#dfa26e]'
                            : 'text-[#8e877a]';

                    return (
                      <tr
                        key={entry.id}
                        className={`transition-colors ${
                          isHighlighted
                            ? 'bg-[#e6c373]/16 text-[#fff7e1]'
                            : 'hover:bg-[#141a27]/75 text-[#e6dfd1]'
                        }`}
                      >
                        <td className={`py-2.5 pr-2 text-center font-mono-hud text-xs font-semibold ${rankColor}`}>
                          {rank}
                        </td>
                        <td className="py-2.5 px-2 font-display text-xs sm:text-sm tracking-[0.06em] max-w-[9.6875rem] sm:max-w-[14.375rem]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="truncate">{entry.playerName}</span>
                            {entry.deaths === 0 && (
                              <span
                                data-testid="zero-deaths-badge"
                                title={t.ranking.deathlessBadge}
                                aria-label={t.ranking.deathlessBadge}
                                className="inline-flex items-center shrink-0 text-[#ffe082]"
                              >
                                <svg
                                  viewBox="0 0 20 20"
                                  className="w-3.5 h-3.5 drop-shadow-[0_0_4px_rgba(255,224,130,0.45)]"
                                  fill="currentColor"
                                  aria-hidden="true"
                                >
                                  <path d="M2.5 14.5L4 6.5l4 3.5L10 4.5l2 5.5 4-3.5 1.5 8h-15z" />
                                  <rect x="3" y="15.5" width="14" height="1.5" />
                                </svg>
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-xs text-[#cfc6b4] whitespace-nowrap">
                          <span className="mr-1.5" aria-hidden="true">{flag}</span>
                          <span>{countryLabel}</span>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-hud text-xs sm:text-sm text-[#f4d78b] whitespace-nowrap">
                          {formatRankingTime(entry.completionTimeSeconds)}
                        </td>
                        <td
                          className={`py-2.5 pl-2 text-right font-mono-hud text-xs hidden sm:table-cell ${
                            entry.deaths === 0 ? 'text-[#ffe082] font-semibold' : 'text-[#a9a08f]'
                          }`}
                        >
                          {entry.deaths}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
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
