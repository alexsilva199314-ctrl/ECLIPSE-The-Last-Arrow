import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BossId } from '../game/types';
import type { Translations } from '../i18n';

interface MemorialModalProps {
  bossId: BossId;
  t: Translations;
  isCJK: boolean;
  onClose: () => void;
  onRematch?: () => void;
}

function MemorialEmblem({ bossId }: { bossId: BossId }) {
  switch (bossId) {
    case 'guardian':
    case 'matriarch':
    case 'worldroot':
      return (
        <svg viewBox="0 0 64 64" className="w-12 h-12 text-[#e6c373]" aria-hidden="true">
          <polygon
            points="32,8 50,24 44,54 20,54 14,24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            opacity="0.72"
          />
          <polygon points="32,20 40,32 32,44 24,32" fill="currentColor" opacity="0.24" />
          <circle cx="32" cy="32" r="4" fill="#f7e2a8" />
          <line x1="20" y1="54" x2="44" y2="54" stroke="currentColor" strokeWidth="2" opacity="0.8" />
        </svg>
      );
    case 'stag':
    case 'choir':
    case 'saint':
      return (
        <svg viewBox="0 0 64 64" className="w-12 h-12 text-[#86e0c2]" aria-hidden="true">
          <path
            d="M32 50 L32 28 M32 34 L18 22 L12 12 M18 22 L24 14 M32 34 L46 22 L52 12 M46 22 L40 14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.82"
          />
          <circle cx="32" cy="40" r="3.5" fill="#d9fff0" />
        </svg>
      );
    case 'king':
    case 'leviathan':
    case 'tide':
      return (
        <svg viewBox="0 0 64 64" className="w-12 h-12 text-[#7bc9eb]" aria-hidden="true">
          <path
            d="M14 40 L19 20 L27 30 L32 16 L37 30 L45 20 L50 40 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            opacity="0.82"
          />
          <path
            d="M12 48 Q22 44 32 48 T52 48"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            opacity="0.6"
          />
          <circle cx="32" cy="30" r="3.2" fill="#d6f4ff" />
        </svg>
      );
    case 'colossus':
    case 'oracle':
    case 'furnace':
      return (
        <svg viewBox="0 0 64 64" className="w-12 h-12 text-[#ff9f56]" aria-hidden="true">
          <line x1="32" y1="10" x2="32" y2="54" stroke="currentColor" strokeWidth="1.8" opacity="0.85" />
          <line x1="20" y1="24" x2="44" y2="24" stroke="currentColor" strokeWidth="1.8" opacity="0.8" />
          <polygon points="32,12 37,24 32,48 27,24" fill="currentColor" opacity="0.2" />
          <circle cx="32" cy="24" r="3.2" fill="#ffe1b0" />
        </svg>
      );
  }
}

export function MemorialModal({ bossId, t, isCJK, onClose, onRematch }: MemorialModalProps) {
  const entry = t.memorial.entries[bossId];
  const paragraphs = entry.paragraphs;

  const fullText = useMemo(
    () => `${paragraphs.join('\n\n')}\n\n${entry.finalLine}`,
    [paragraphs, entry.finalLine]
  );

  const [visibleChars, setVisibleChars] = useState(0);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const fullyRevealed = visibleChars >= fullText.length;
  const fullyRevealedRef = useRef(fullyRevealed);
  fullyRevealedRef.current = fullyRevealed;

  useEffect(() => {
    setVisibleChars(0);
  }, [bossId, fullText]);

  useEffect(() => {
    if (fullyRevealed) return;
    const timer = window.setInterval(() => {
      setVisibleChars((prev) => {
        const next = prev + 2;
        return next >= fullText.length ? fullText.length : next;
      });
    }, 24);
    return () => window.clearInterval(timer);
  }, [fullyRevealed, fullText]);

  const handleClose = useCallback(() => {
    onCloseRef.current();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        handleClose();
      } else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') {
        e.preventDefault();
        if (!fullyRevealedRef.current) {
          setVisibleChars(fullText.length);
        } else {
          handleClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullText.length, handleClose]);

  const visibleSlice = fullText.slice(0, visibleChars);
  const parts = visibleSlice.split('\n\n');
  const shownParagraphs = parts.slice(0, paragraphs.length);
  const shownFinal = parts.length > paragraphs.length ? parts[paragraphs.length] : '';

  return (
    <div
      data-testid="memorial-modal"
      data-boss-id={bossId}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#04060b]/84 px-4 py-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      <div className="relative w-full max-w-xl max-h-[90dvh] overflow-y-auto border border-[#d6c39c]/38 bg-[#0c1017]/96 px-6 sm:px-10 py-6 sm:py-9 shadow-[0_24px_70px_rgba(0,0,0,0.88)] text-center flex flex-col items-center gap-4 sm:gap-5">
        {/* Top corner ornaments */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 w-3.5 h-3.5 border-t border-l border-[#e6c373]/48" />
        <div className="pointer-events-none absolute top-2.5 right-2.5 w-3.5 h-3.5 border-t border-r border-[#e6c373]/48" />
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 w-3.5 h-3.5 border-b border-l border-[#e6c373]/48" />
        <div className="pointer-events-none absolute bottom-2.5 right-2.5 w-3.5 h-3.5 border-b border-r border-[#e6c373]/48" />

        <div className="flex flex-col items-center gap-2">
          <MemorialEmblem bossId={bossId} />
          <span className="font-mono-hud text-[0.625rem] tracking-[0.28em] uppercase text-[#a99e8b]">
            {t.memorial.monumentLabel}
          </span>
          <h2
            data-testid="memorial-title"
            className={`font-display text-xl sm:text-2xl ${
              isCJK ? 'tracking-[0.24em]' : 'tracking-[0.18em]'
            } text-[#f4ede0]`}
          >
            {entry.title}
          </h2>
          <div className="w-24 h-px bg-[#e6c373]/48 mt-1" />
        </div>

        <div
          className="w-full flex flex-col gap-3.5 text-left sm:text-center min-h-[10.5rem] cursor-pointer"
          onClick={() => {
            if (!fullyRevealed) setVisibleChars(fullText.length);
          }}
        >
          {paragraphs.map((_, idx) => {
            const txt = shownParagraphs[idx] ?? '';
            return (
              <p
                key={idx}
                className="text-sm sm:text-[0.9375rem] leading-relaxed text-[#dbd3c3]"
                style={{ opacity: txt.length > 0 ? 1 : 0 }}
              >
                {txt || '\u00A0'}
              </p>
            );
          })}

          <div className="pt-2 border-t border-[#d6c39c]/18">
            <p
              className={`font-display text-xs sm:text-sm italic ${
                isCJK ? 'tracking-[0.16em]' : 'tracking-[0.1em]'
              } text-[#e6c373] transition-opacity duration-500`}
              style={{ opacity: shownFinal.length > 0 ? 1 : 0 }}
            >
              “{shownFinal || '\u00A0'}”
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {onRematch && (
            <button
              type="button"
              data-testid="memorial-rematch-button"
              onClick={onRematch}
              className="px-5 py-2 font-display text-xs tracking-[0.2em] uppercase border border-[#c94b5a]/70 bg-[#c94b5a]/14 text-[#f8e4e6] hover:border-[#e6c373] hover:bg-[#c94b5a]/28 hover:text-[#fff6dc] transition-colors cursor-pointer inline-flex items-center gap-2"
            >
              <svg viewBox="0 0 20 20" className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M4 16L15 5" />
                <path d="M10 5h5v5" />
                <path d="M5 11l4 4" />
              </svg>
              <span>{t.memorial.rematch}</span>
            </button>
          )}
          {!fullyRevealed ? (
            <button
              type="button"
              onClick={() => setVisibleChars(fullText.length)}
              className="px-6 py-2 font-display text-xs tracking-[0.22em] uppercase border border-[#d6c39c]/40 text-[#c9c0ae] hover:border-[#e6c373]/75 hover:text-[#fff2cc] transition-colors cursor-pointer"
            >
              {t.memorial.continueHint}
            </button>
          ) : (
            <button
              type="button"
              data-testid="memorial-close-button"
              onClick={handleClose}
              className="px-8 py-2 font-display text-xs tracking-[0.24em] uppercase border border-[#e6c373]/75 bg-[#e6c373]/12 text-[#f7f0e0] hover:bg-[#e6c373]/24 transition-colors cursor-pointer"
            >
              {t.memorial.close}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
