import { useOnlineStatus } from '../hooks/usePWAInstall';
import type { Translations } from '../i18n';

interface OfflineIndicatorProps {
  t: Translations;
}

export function OfflineIndicator({ t }: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      data-testid="offline-indicator"
      className="fixed bottom-4 left-4 z-40 pointer-events-none flex items-center gap-2 border border-[#e6c373]/45 bg-[#0d1118]/90 px-3 py-1.5 font-mono-hud text-[0.625rem] tracking-[0.16em] uppercase text-[#e6dfd1]"
    >
      <span className="h-1.5 w-1.5 bg-[#e6c373]" />
      <span>{t.pwa.offlineBadge}</span>
    </div>
  );
}
