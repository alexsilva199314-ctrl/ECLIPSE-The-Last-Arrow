import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import {
  buildPixBrCode,
  CREATOR_KOFI_DISPLAY,
  CREATOR_KOFI_URL,
  CREATOR_PIX_KEY,
} from '../game/support/pixPayload';
import type { Locale, Translations } from '../i18n';

interface SupportModalProps {
  t: Translations;
  locale: Locale;
  isCJK: boolean;
  onClose: () => void;
}

type SupportTab = 'pix' | 'kofi';

const PIX_AMOUNT_PRESETS: Array<number | null> = [null, 5, 10, 25];

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'true');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function SupportModal({ t, locale, isCJK, onClose }: SupportModalProps) {
  const [tab, setTab] = useState<SupportTab>(locale === 'pt-BR' ? 'pix' : 'kofi');
  const [amountBrl, setAmountBrl] = useState<number | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedKind, setCopiedKind] = useState<'pix-key' | 'pix-code' | 'kofi' | null>(null);

  const pixBrCode = useMemo(() => buildPixBrCode({ amountBrl }), [amountBrl]);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(pixBrCode, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0b0f18',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [pixBrCode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleCopy = async (kind: 'pix-key' | 'pix-code' | 'kofi', value: string) => {
    const ok = await copyTextSafe(value);
    if (ok) {
      setCopiedKind(kind);
      window.setTimeout(() => {
        setCopiedKind((prev) => (prev === kind ? null : prev));
      }, 2200);
    }
  };

  return (
    <div
      data-testid="support-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#05070d]/84 px-3 sm:px-6 py-4"
    >
      <div className="relative w-full max-w-md max-h-[92dvh] flex flex-col border border-[#e6c373]/52 bg-[#0c1018] shadow-[0_24px_64px_rgba(0,0,0,0.88)] overflow-hidden">
        {/* Corner ornaments */}
        <span className="pointer-events-none absolute top-1.5 left-1.5 w-2.5 h-2.5 border-t border-l border-[#e6c373]/60" aria-hidden="true" />
        <span className="pointer-events-none absolute top-1.5 right-1.5 w-2.5 h-2.5 border-t border-r border-[#e6c373]/60" aria-hidden="true" />
        <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-2.5 h-2.5 border-b border-l border-[#e6c373]/60" aria-hidden="true" />
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-2.5 h-2.5 border-b border-r border-[#e6c373]/60" aria-hidden="true" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3 border-b border-[#d6c39c]/22">
          <div className="min-w-0">
            <h2
              className={`font-display text-base sm:text-lg uppercase text-[#f6eedb] truncate ${
                isCJK ? 'tracking-[0.22em]' : 'tracking-[0.18em]'
              }`}
            >
              {t.support.title}
            </h2>
            <p className="text-xs text-[#b8af9c] mt-0.5 leading-snug">
              {t.support.subtitle}
            </p>
          </div>
          <button
            type="button"
            data-testid="support-modal-close"
            onClick={onClose}
            aria-label={t.ranking.close}
            className="w-9 h-9 shrink-0 flex items-center justify-center border border-[#d6c39c]/35 text-[#cfc6b4] hover:border-[#e6c373] hover:text-[#fff4d4] transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Payment Method Tabs */}
        <div className="flex items-center gap-1.5 px-5 py-2.5 border-b border-[#d6c39c]/18 bg-[#090c13]">
          <button
            type="button"
            data-testid="support-tab-kofi"
            onClick={() => setTab('kofi')}
            className={`flex-1 py-2 px-3 font-display text-[0.6875rem] tracking-[0.14em] uppercase border transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'kofi'
                ? 'border-[#e6c373]/85 bg-[#e6c373]/18 text-[#fff3cc]'
                : 'border-[#4a4f5c]/45 bg-[#0e131d] text-[#a8a090] hover:border-[#d6c39c]/60 hover:text-[#ece3d0]'
            }`}
          >
            {t.support.tabKofi}
          </button>
          <button
            type="button"
            data-testid="support-tab-pix"
            onClick={() => setTab('pix')}
            className={`flex-1 py-2 px-3 font-display text-[0.6875rem] tracking-[0.14em] uppercase border transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'pix'
                ? 'border-[#e6c373]/85 bg-[#e6c373]/18 text-[#fff3cc]'
                : 'border-[#4a4f5c]/45 bg-[#0e131d] text-[#a8a090] hover:border-[#d6c39c]/60 hover:text-[#ece3d0]'
            }`}
          >
            {t.support.tabPix}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {tab === 'kofi' && (
            <div className="flex flex-col items-center text-center gap-4 py-2">
              <div className="w-12 h-12 border border-[#e6c373]/55 bg-[#131926] flex items-center justify-center text-[#ffe599]">
                <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <path d="M18 8h1a4 4 0 0 1 0 8h-1" />
                  <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" />
                  <path d="M9.5 13.8c0-1 .8-1.8 1.8-1.8.6 0 1.1.3 1.4.8.3-.5.8-.8 1.4-.8 1 0 1.8.8 1.8 1.8 0 1.6-2.4 3-3.2 3.4-.8-.4-3.2-1.8-3.2-3.4z" fill="currentColor" stroke="none" opacity="0.85" />
                </svg>
              </div>

              <div className="flex flex-col gap-1.5">
                <p className="font-display text-sm tracking-[0.14em] uppercase text-[#f6eedb]">
                  {t.support.kofiTitle}
                </p>
                <p className="text-xs leading-relaxed text-[#c6bda9]">
                  {t.support.kofiDescription}
                </p>
                <p className="font-mono-hud text-xs text-[#e6c373] pt-1">
                  {CREATOR_KOFI_DISPLAY}
                </p>
              </div>

              <div className="w-full flex flex-col gap-2 pt-1">
                <a
                  href={CREATOR_KOFI_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="support-kofi-link"
                  className="w-full py-3 px-4 font-display text-xs tracking-[0.2em] uppercase border border-[#e6c373]/88 bg-gradient-to-r from-[#e6c373]/22 via-[#181f2e] to-[#e6c373]/18 text-[#fff4d2] hover:border-[#fff0c2] hover:bg-[#e6c373]/30 transition-colors text-center"
                >
                  {t.support.openKofiButton}
                </a>
                <button
                  type="button"
                  data-testid="support-copy-kofi-btn"
                  onClick={() => void handleCopy('kofi', CREATOR_KOFI_URL)}
                  className="w-full py-2 px-4 font-mono-hud text-[0.6875rem] tracking-[0.14em] uppercase border border-[#d6c39c]/36 bg-[#101520] text-[#dfd6c3] hover:border-[#e6c373]/75 hover:text-[#fff3cc] transition-colors cursor-pointer"
                >
                  {copiedKind === 'kofi' ? t.support.copied : t.support.copyKofiLink}
                </button>
              </div>
            </div>
          )}

          {tab === 'pix' && (
            <div className="flex flex-col items-center text-center gap-3.5">
              <p className="text-xs text-[#c6bda9] leading-relaxed">
                {t.support.pixDescription}
              </p>

              {/* Amount selector (Free amount or quick presets) */}
              <div className="w-full flex items-center justify-center gap-1.5">
                {PIX_AMOUNT_PRESETS.map((preset) => {
                  const active = amountBrl === preset;
                  return (
                    <button
                      key={preset === null ? 'free' : preset}
                      type="button"
                      onClick={() => setAmountBrl(preset)}
                      className={`px-2.5 py-1.5 font-mono-hud text-[0.6563rem] tracking-[0.08em] border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-[#e6c373]/85 bg-[#e6c373]/18 text-[#fff3cc]'
                          : 'border-[#5a606c]/55 bg-[#101520] text-[#b4ab98] hover:border-[#d6c39c]/65 hover:text-[#f2ead8]'
                      }`}
                    >
                      {preset === null ? t.support.pixFreeAmount : `R$ ${preset}`}
                    </button>
                  );
                })}
              </div>

              {/* Scannable Pix QR Code */}
              <div className="p-2.5 bg-white border-2 border-[#e6c373]/75 shadow-[0_8px_28px_rgba(0,0,0,0.65)]">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="QR Code Pix"
                    referrerPolicy="no-referrer"
                    data-testid="support-pix-qr"
                    className="w-[11rem] h-[11rem] block"
                  />
                ) : (
                  <div className="w-[11rem] h-[11rem] flex items-center justify-center text-xs text-[#1a202c]">
                    Pix
                  </div>
                )}
              </div>

              {/* Pix Key display */}
              <div className="w-full border border-[#d6c39c]/24 bg-[#101520]/88 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left">
                <div className="min-w-0">
                  <p className="font-mono-hud text-[0.5938rem] tracking-[0.16em] uppercase text-[#a39a88]">
                    {t.support.pixKeyLabel}
                  </p>
                  <p
                    data-testid="support-pix-key"
                    className="font-mono-hud text-sm tracking-[0.08em] text-[#fff2cc] tabular-nums select-all"
                  >
                    {CREATOR_PIX_KEY}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="support-copy-pix-key-btn"
                  onClick={() => void handleCopy('pix-key', CREATOR_PIX_KEY)}
                  className="px-3 py-1.5 font-display text-[0.625rem] tracking-[0.14em] uppercase border border-[#e6c373]/75 bg-[#e6c373]/14 text-[#fff3cc] hover:bg-[#e6c373]/28 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedKind === 'pix-key' ? t.support.copied : t.support.copyPixKey}
                </button>
              </div>

              {/* Copy full Pix Copia e Cola */}
              <button
                type="button"
                data-testid="support-copy-pix-code-btn"
                onClick={() => void handleCopy('pix-code', pixBrCode)}
                className="w-full py-2.5 px-4 font-display text-xs tracking-[0.16em] uppercase border border-[#e6c373]/80 bg-[#e6c373]/16 text-[#fff4d0] hover:bg-[#e6c373]/28 transition-colors cursor-pointer"
              >
                {copiedKind === 'pix-code' ? t.support.copied : t.support.copyPixBrCode}
              </button>
            </div>
          )}

          <p className="text-[0.6875rem] text-center text-[#9d9584] border-t border-[#d6c39c]/16 pt-3">
            {t.support.thankYouNote}
          </p>
        </div>
      </div>
    </div>
  );
}
