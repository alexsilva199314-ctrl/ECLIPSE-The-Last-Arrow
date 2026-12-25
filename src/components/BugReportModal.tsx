import { useEffect, useMemo, useState } from 'react';
import {
  BUG_REPORT_CATEGORIES,
  BUG_REPORT_LOCATION_MAX_LENGTH,
  BUG_REPORT_MAX_LENGTH,
  BUG_REPORT_MIN_LENGTH,
  buildBugReportMailto,
  formatBugReportPlainText,
  type BugReportCategory,
  type SanitizedBugReport,
} from '../game/support/bugReport';
import type { Locale, Translations } from '../i18n';

interface BugReportModalProps {
  t: Translations;
  locale: Locale;
  isCJK: boolean;
  isMobile: boolean;
  touchControlsEnabled: boolean;
  onClose: () => void;
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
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

export function BugReportModal({
  t,
  locale,
  isCJK,
  isMobile,
  touchControlsEnabled,
  onClose,
}: BugReportModalProps) {
  const [category, setCategory] = useState<BugReportCategory>('gameplay');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fallbackReport, setFallbackReport] = useState<SanitizedBugReport | null>(null);
  const [copied, setCopied] = useState(false);

  const deviceInfo = useMemo(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 0;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 0;
    const mode = isMobile ? 'Mobile' : 'Desktop';
    const input = touchControlsEnabled ? 'Touch' : 'Keyboard/Mouse/Gamepad';
    return `${mode} ${vw}x${vh} | ${input} | ${locale}`;
  }, [isMobile, touchControlsEnabled, locale]);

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

  const trimmedLen = description.trim().length;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    if (trimmedLen < BUG_REPORT_MIN_LENGTH) {
      setErrorMsg(t.bugReport.errorTooShort);
      setFallbackReport(null);
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setFallbackReport(null);

    const payload: SanitizedBugReport = {
      category,
      description: description.trim().slice(0, BUG_REPORT_MAX_LENGTH),
      location: location.trim().slice(0, BUG_REPORT_LOCATION_MAX_LENGTH),
      deviceInfo,
      locale,
    };

    try {
      const response = await fetch('/api/report-bug', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          website: honeypot,
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; delivered?: boolean; error?: string }
        | null;

      if (response.ok && data?.ok && data?.delivered) {
        setSubmitted(true);
        return;
      }

      if (response.status === 429 || data?.error === 'rate_limited') {
        setErrorMsg(t.bugReport.errorRateLimited);
        return;
      }

      if (data?.error === 'description_too_short') {
        setErrorMsg(t.bugReport.errorTooShort);
        return;
      }

      setErrorMsg(t.bugReport.errorFallback);
      setFallbackReport(payload);
    } catch {
      setErrorMsg(t.bugReport.errorFallback);
      setFallbackReport(payload);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyFallback = async () => {
    if (!fallbackReport) return;
    const ok = await copyTextSafe(formatBugReportPlainText(fallbackReport));
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleResetForm = () => {
    setDescription('');
    setLocation('');
    setErrorMsg(null);
    setFallbackReport(null);
    setSubmitted(false);
  };

  return (
    <div
      data-testid="bug-report-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05070d]/86 px-3 sm:px-6 py-4"
    >
      <div className="relative w-full max-w-lg max-h-[92dvh] flex flex-col border border-[#e6c373]/50 bg-[#0c1018] shadow-[0_24px_64px_rgba(0,0,0,0.9)] overflow-hidden">
        {/* Antique corner ornaments */}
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
              {t.bugReport.title}
            </h2>
            <p className="text-xs text-[#b8af9c] mt-0.5 leading-snug">
              {t.bugReport.subtitle}
            </p>
          </div>
          <button
            type="button"
            data-testid="bug-report-close"
            onClick={onClose}
            aria-label={t.ranking.close}
            className="w-9 h-9 shrink-0 flex items-center justify-center border border-[#d6c39c]/35 text-[#cfc6b4] hover:border-[#e6c373] hover:text-[#fff4d4] transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
          {submitted ? (
            <div
              data-testid="bug-report-success"
              className="flex flex-col items-center text-center gap-4 py-6"
            >
              <div className="w-12 h-12 border border-[#76e6c1]/65 bg-[#11241f] flex items-center justify-center text-[#8ff0cf]">
                <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <div className="space-y-1.5">
                <p className="font-display text-base tracking-[0.16em] uppercase text-[#fff3d2]">
                  {t.bugReport.successTitle}
                </p>
                <p className="text-xs sm:text-sm text-[#c8bfac] leading-relaxed max-w-sm">
                  {t.bugReport.successBody}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 w-full">
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="px-4 py-2 font-mono-hud text-[11px] tracking-[0.12em] uppercase border border-[#d6c39c]/36 bg-[#101520] text-[#dfd6c3] hover:border-[#e6c373] hover:text-[#fff3cc] transition-colors cursor-pointer"
                >
                  {t.bugReport.sendAnother}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 font-display text-xs tracking-[0.18em] uppercase border border-[#e6c373]/80 bg-[#e6c373]/18 text-[#fff4d0] hover:bg-[#e6c373]/30 transition-colors cursor-pointer"
                >
                  {t.ranking.close}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              {/* Anonymous notice */}
              <div className="border border-[#d6c39c]/20 bg-[#090d14] px-3 py-2 flex items-center gap-2 text-[11px] text-[#c8bfac]">
                <span className="w-1.5 h-1.5 rotate-45 bg-[#76e6c1] shrink-0" aria-hidden="true" />
                <span>{t.bugReport.anonymousBadge}</span>
              </div>

              {/* Hidden anti-spam honeypot */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                aria-hidden="true"
                className="sr-only"
              />

              {/* Category selector */}
              <div className="flex flex-col gap-1.5">
                <span className="font-mono-hud text-[10px] tracking-[0.14em] uppercase text-[#a89f8d]">
                  {t.bugReport.categoryLabel}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {BUG_REPORT_CATEGORIES.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        data-testid={`bug-category-${cat}`}
                        onClick={() => setCategory(cat)}
                        className={`px-2.5 py-2 text-[11px] border transition-colors cursor-pointer text-left truncate ${
                          active
                            ? 'border-[#e6c373]/85 bg-[#e6c373]/18 text-[#fff3cc]'
                            : 'border-[#4a4f5c]/50 bg-[#0f141f] text-[#b8b09f] hover:border-[#d6c39c]/60 hover:text-[#f2ead8]'
                        }`}
                      >
                        {t.bugReport.categories[cat]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional location */}
              <label className="flex flex-col gap-1">
                <span className="font-mono-hud text-[10px] tracking-[0.14em] uppercase text-[#a89f8d]">
                  {t.bugReport.locationLabel}
                </span>
                <input
                  type="text"
                  data-testid="bug-report-location"
                  value={location}
                  maxLength={BUG_REPORT_LOCATION_MAX_LENGTH}
                  placeholder={t.bugReport.locationPlaceholder}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#080b12] border border-[#d6c39c]/32 text-[#f6efe0] placeholder:text-[#6f6b63] focus:outline-none focus:border-[#e6c373]"
                />
              </label>

              {/* Description */}
              <label className="flex flex-col gap-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-mono-hud text-[10px] tracking-[0.14em] uppercase text-[#a89f8d]">
                    {t.bugReport.descriptionLabel}
                  </span>
                  <span className="font-mono-hud text-[10px] text-[#857e70] tabular-nums">
                    {trimmedLen}/{BUG_REPORT_MAX_LENGTH}
                  </span>
                </span>
                <textarea
                  data-testid="bug-report-description"
                  rows={4}
                  value={description}
                  maxLength={BUG_REPORT_MAX_LENGTH}
                  placeholder={t.bugReport.descriptionPlaceholder}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#080b12] border border-[#d6c39c]/32 text-[#f6efe0] placeholder:text-[#6f6b63] focus:outline-none focus:border-[#e6c373] resize-y min-h-[96px]"
                />
              </label>

              {/* Technical context preview */}
              <div className="border border-[#d6c39c]/16 bg-[#090c13] px-3 py-2">
                <p className="font-mono-hud text-[9.5px] tracking-[0.12em] uppercase text-[#8f8778]">
                  {t.bugReport.contextLabel}
                </p>
                <p className="font-mono-hud text-[10.5px] text-[#b8b09e] mt-0.5 break-all">
                  {deviceInfo}
                </p>
              </div>

              {/* Error & fallback */}
              {errorMsg && (
                <div className="border border-[#c94b5a]/55 bg-[#201015] px-3.5 py-2.5 space-y-2.5">
                  <p className="text-xs text-[#f59ea6] leading-relaxed">{errorMsg}</p>
                  {fallbackReport && (
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={buildBugReportMailto(fallbackReport)}
                        data-testid="bug-report-mailto-fallback"
                        className="flex-1 min-w-[160px] py-2 px-3 text-center font-display text-[11px] tracking-[0.14em] uppercase border border-[#e6c373]/80 bg-[#e6c373]/18 text-[#fff3cc] hover:bg-[#e6c373]/30 transition-colors"
                      >
                        {t.bugReport.openEmailButton}
                      </a>
                      <button
                        type="button"
                        data-testid="bug-report-copy-fallback"
                        onClick={() => void handleCopyFallback()}
                        className="py-2 px-3 font-mono-hud text-[10.5px] tracking-[0.12em] uppercase border border-[#d6c39c]/40 bg-[#101520] text-[#dfd6c3] hover:border-[#e6c373] hover:text-[#fff3cc] transition-colors cursor-pointer"
                      >
                        {copied ? t.bugReport.copied : t.bugReport.copyReportButton}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={submitting}
                data-testid="bug-report-submit"
                className="w-full py-3 px-4 font-display text-xs tracking-[0.2em] uppercase border border-[#e6c373]/85 bg-gradient-to-r from-[#e6c373]/22 via-[#181f2e] to-[#e6c373]/18 text-[#fff4d2] hover:border-[#fff0c2] hover:bg-[#e6c373]/30 disabled:opacity-55 transition-colors cursor-pointer"
              >
                {submitting ? t.bugReport.submitting : t.bugReport.submitButton}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
