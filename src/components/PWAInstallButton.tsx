import { useEffect, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Translations } from '../i18n';

interface PWAInstallButtonProps {
  t: Translations;
  isCJK: boolean;
  isMobile?: boolean;
  compact?: boolean;
}

export function PWAInstallButton({
  t,
  isCJK,
  isMobile = false,
  compact = false,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, guidePlatform, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        setShowGuide(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuide]);

  // Already running as an installed standalone desktop/mobile app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'unavailable') {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const guideSteps =
    guidePlatform === 'ios'
      ? t.pwa.iosSteps
      : guidePlatform === 'android' || (isMobile && guidePlatform !== 'iframe')
        ? t.pwa.androidSteps
        : guidePlatform === 'iframe'
          ? t.pwa.iframeSteps
          : t.pwa.desktopSteps;

  const buttonLabel = isMobile ? t.pwa.installMobileButton : t.pwa.installButton;
  const modalTitle = isMobile ? t.pwa.modalMobileTitle : t.pwa.modalTitle;
  const modalSubtitle = isMobile ? t.pwa.modalMobileSubtitle : t.pwa.modalSubtitle;

  return (
    <>
      <button
        type="button"
        data-ui-interactive="true"
        data-testid="pwa-install-button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap font-display uppercase border border-[#d6c39c]/38 bg-[#0d1118]/78 text-[#cfc6b2] hover:text-[#ffe599] hover:border-[#e6c373]/78 transition-colors cursor-pointer ${
          compact
            ? 'w-full px-3 py-1.5 min-h-[2.125rem] text-[0.625rem] tracking-[0.16em]'
            : 'px-4 py-1.5 text-[0.6875rem] tracking-[0.2em]'
        }`}
      >
        {isMobile ? (
          <svg
            viewBox="0 0 24 24"
            className="w-3.5 h-3.5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <rect x="6" y="2.5" width="12" height="19" rx="2" />
            <path d="M12 7.5v5.5m0 0l-2.2-2.2M12 13l2.2-2.2" />
            <circle cx="12" cy="18" r="0.8" fill="currentColor" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            className="w-3.5 h-3.5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="12" rx="1" />
            <path d="M8 20h8" />
            <path d="M12 16v4" />
            <path d="M12 7v5m0 0l-2.2-2.2M12 12l2.2-2.2" />
          </svg>
        )}
        <span>{buttonLabel}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#06080d]/84 px-4 py-4"
          data-testid="pwa-install-guide-modal"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="animate-fade-reveal w-full max-w-md max-h-[90dvh] overflow-y-auto border border-[#e6c373]/50 bg-[#0e121a] p-6 sm:p-8 flex flex-col items-center gap-5 text-center shadow-[0_20px_60px_rgba(0,0,0,0.86)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center gap-2">
              <img
                src="/icon.svg"
                alt={t.metaTitle}
                className="w-12 h-12 border border-[#e6c373]/40"
              />
              <h2
                className={`font-display text-xl text-[#f5eedf] ${
                  isCJK ? 'tracking-[0.22em]' : 'tracking-[0.18em]'
                }`}
              >
                {modalTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#bfb6a4] leading-relaxed">
                {modalSubtitle}
              </p>
            </div>

            <ol className="w-full space-y-2.5 text-left border-t border-b border-[#d6c39c]/22 py-4 text-xs sm:text-sm text-[#e0d8c6]">
              {guideSteps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                  <span className="font-mono-hud text-[0.6875rem] text-[#e6c373] mt-0.5 shrink-0">
                    {idx + 1}.
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>

            <p className="text-[0.6875rem] italic text-[#9e9686]">{t.pwa.offlineReadyNote}</p>

            <button
              type="button"
              data-ui-interactive="true"
              data-testid="pwa-install-guide-close"
              onClick={() => setShowGuide(false)}
              className="px-8 py-2.5 min-h-[2.625rem] font-display text-xs tracking-[0.22em] uppercase border border-[#e6c373]/75 text-[#f5ecd9] hover:bg-[#e6c373]/18 transition-colors cursor-pointer"
            >
              {t.memorial.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
