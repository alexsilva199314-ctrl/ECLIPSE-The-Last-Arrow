interface FullscreenButtonProps {
  isFullscreen: boolean;
  onToggle: () => void;
  enterLabel: string;
  exitLabel: string;
  compact?: boolean;
}

export function FullscreenButton({
  isFullscreen,
  onToggle,
  enterLabel,
  exitLabel,
  compact = false,
}: FullscreenButtonProps) {
  const label = isFullscreen ? exitLabel : enterLabel;
  return (
    <button
      type="button"
      tabIndex={-1}
      data-ui-interactive="true"
      data-testid="fullscreen-button"
      data-fullscreen={isFullscreen ? 'true' : 'false'}
      aria-label={label}
      aria-pressed={isFullscreen}
      title={label}
      onClick={(e) => {
        e.currentTarget.blur();
        onToggle();
      }}
      className={`${
        compact ? 'w-8 h-8' : 'w-[2.125rem] h-[2.125rem]'
      } pointer-events-auto flex items-center justify-center border border-[#d6c39c]/32 bg-[#0c1016]/82 text-[#dfd6c3] hover:border-[#e6c373] hover:text-[#fff3cc] hover:shadow-[0_0_12px_rgba(230,195,115,0.28)] active:scale-90 transition-all duration-150 cursor-pointer`}
    >
      {isFullscreen ? (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M9 3v4a2 2 0 0 1-2 2H3" />
          <path d="M21 9h-4a2 2 0 0 1-2-2V3" />
          <path d="M3 15h4a2 2 0 0 1 2 2v4" />
          <path d="M15 21v-4a2 2 0 0 1 2-2h4" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M3 9V5a2 2 0 0 1 2-2h4" />
          <path d="M15 3h4a2 2 0 0 1 2 2v4" />
          <path d="M21 15v4a2 2 0 0 1-2 2h-4" />
          <path d="M9 21H5a2 2 0 0 1-2-2v-4" />
        </svg>
      )}
    </button>
  );
}
