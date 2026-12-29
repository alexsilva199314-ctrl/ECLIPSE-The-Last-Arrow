import { useEffect, useState } from 'react';
import { ALL_LORE_IDS } from '../game/narrative/LoreDatabase';
import { ELEMENT_ORDER, ELEMENTAL_PATHS } from '../game/progression/ElementalProgressionManager';
import type { BossId, ElementId } from '../game/types';
import type { LoreId, Translations } from '../i18n';

interface MemoryJournalModalProps {
  t: Translations;
  isCJK: boolean;
  defeatedBosses: BossId[];
  discoveredLoreIds: string[];
  onClose: () => void;
  onRematch: (bossId: BossId) => void;
}

const ELEMENT_ACCENT: Record<ElementId, string> = {
  earth: '#e6c373',
  nature: '#76e6c1',
  water: '#6bc5e8',
  fire: '#ff9e44',
};

export function MemoryJournalModal({
  t,
  isCJK,
  defeatedBosses,
  discoveredLoreIds,
  onClose,
  onRematch,
}: MemoryJournalModalProps) {
  const [tab, setTab] = useState<'memorials' | 'lore'>('memorials');
  const [expandedBossId, setExpandedBossId] = useState<BossId | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const discoveredSet = new Set(discoveredLoreIds);
  const defeatedSet = new Set(defeatedBosses);

  return (
    <div
      data-testid="memory-journal-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060c]/86 px-3 sm:px-6 py-4 select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl max-h-[88dvh] flex flex-col border border-[#d6c39c]/42 bg-[#0b0f18]/98 shadow-[0_24px_70px_rgba(0,0,0,0.92)]">
        <span className="pointer-events-none absolute top-1.5 left-1.5 w-3 h-3 border-t border-l border-[#e6c373]/60" aria-hidden="true" />
        <span className="pointer-events-none absolute top-1.5 right-1.5 w-3 h-3 border-t border-r border-[#e6c373]/60" aria-hidden="true" />
        <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-3 h-3 border-b border-l border-[#e6c373]/60" aria-hidden="true" />
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-3 h-3 border-b border-r border-[#e6c373]/60" aria-hidden="true" />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#d6c39c]/20 px-5 sm:px-7 py-4">
          <div className="flex flex-col gap-1">
            <h2
              className={`font-display text-lg sm:text-2xl uppercase text-[#f6eedc] ${
                isCJK ? 'tracking-[0.22em]' : 'tracking-[0.18em]'
              }`}
            >
              {t.journal.title}
            </h2>
            <p className="font-mono-hud text-[0.625rem] sm:text-[0.6875rem] tracking-[0.12em] uppercase text-[#a89f8d]">
              {t.journal.subtitle}
            </p>
          </div>
          <button
            type="button"
            data-testid="journal-close-btn"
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

        {/* Tabs */}
        <div className="grid grid-cols-2 border-b border-[#d6c39c]/20 bg-[#080b12]/70">
          <button
            type="button"
            data-testid="journal-tab-memorials"
            onClick={() => setTab('memorials')}
            className={`py-2.5 px-4 font-display text-xs tracking-[0.18em] uppercase transition-colors cursor-pointer border-b-2 ${
              tab === 'memorials'
                ? 'border-[#e6c373] text-[#fff4d4] bg-[#e6c373]/10'
                : 'border-transparent text-[#9c9484] hover:text-[#e5dcc9]'
            }`}
          >
            {t.journal.tabMemorials} ({defeatedBosses.length}/12)
          </button>
          <button
            type="button"
            data-testid="journal-tab-lore"
            onClick={() => setTab('lore')}
            className={`py-2.5 px-4 font-display text-xs tracking-[0.18em] uppercase transition-colors cursor-pointer border-b-2 ${
              tab === 'lore'
                ? 'border-[#e6c373] text-[#fff4d4] bg-[#e6c373]/10'
                : 'border-transparent text-[#9c9484] hover:text-[#e5dcc9]'
            }`}
          >
            {t.journal.tabLore} ({discoveredLoreIds.length}/{ALL_LORE_IDS.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
          {tab === 'memorials' ? (
            <>
              {defeatedBosses.length === 0 && (
                <p className="text-center text-xs sm:text-sm italic text-[#aba292] py-2">
                  {t.journal.emptyMemorials}
                </p>
              )}
              {ELEMENT_ORDER.map((el) => {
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
                        const defeated = defeatedSet.has(bossId);
                        const bossText = t.bosses[bossId];
                        const memorial = t.memorial.entries[bossId];
                        const expanded = expandedBossId === bossId;
                        return (
                          <div
                            key={bossId}
                            className={`border px-3.5 py-2.5 transition-colors ${
                              defeated
                                ? 'border-[#d6c39c]/28 bg-[#101521]/85'
                                : 'border-[#3c414d]/30 bg-[#0b0e15]/50 opacity-65'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-display text-xs sm:text-sm tracking-[0.12em] text-[#f3ecdc]">
                                  {defeated ? bossText.name : '???'}
                                </p>
                                <p className="text-[0.6875rem] italic text-[#9e9688]">
                                  {defeated ? bossText.epithet : t.journal.undefeated}
                                </p>
                              </div>
                              {defeated && (
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    data-testid={`journal-read-${bossId}`}
                                    onClick={() =>
                                      setExpandedBossId(expanded ? null : bossId)
                                    }
                                    className="px-2.5 py-1.5 font-mono-hud text-[0.625rem] tracking-[0.14em] uppercase border border-[#d6c39c]/36 text-[#dfd6c3] hover:border-[#e6c373] hover:text-[#fff3cf] transition-colors cursor-pointer"
                                  >
                                    {expanded ? t.journal.hideMemorial : t.journal.readMemorial}
                                  </button>
                                  <button
                                    type="button"
                                    data-testid={`journal-rematch-${bossId}`}
                                    onClick={() => onRematch(bossId)}
                                    className="px-3 py-1.5 font-display text-[0.625rem] tracking-[0.16em] uppercase border border-[#e6c373]/78 bg-[#e6c373]/14 text-[#fff3cf] hover:bg-[#e6c373]/26 transition-colors cursor-pointer"
                                  >
                                    {t.journal.quickRematch}
                                  </button>
                                </div>
                              )}
                            </div>

                            {defeated && expanded && (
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
            </>
          ) : (
            <div className="space-y-2.5">
              {discoveredLoreIds.length === 0 && (
                <p className="text-center text-xs sm:text-sm italic text-[#aba292] py-2">
                  {t.journal.emptyLore}
                </p>
              )}
              {ALL_LORE_IDS.map((loreId) => {
                const found = discoveredSet.has(loreId);
                const entry = t.lore[loreId as LoreId];
                if (!found) {
                  return (
                    <div
                      key={loreId}
                      className="border border-[#363b47]/35 bg-[#0a0d14]/55 px-3.5 py-2 flex items-center justify-between text-[#747067]"
                    >
                      <span className="font-mono-hud text-[0.625rem] tracking-[0.18em] uppercase">
                        {t.journal.undiscovered}
                      </span>
                      <span className="font-mono-hud text-[0.625rem]">···</span>
                    </div>
                  );
                }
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
