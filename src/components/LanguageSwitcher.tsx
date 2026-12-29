import type { Locale } from '../i18n';

interface LanguageSwitcherProps {
  locale: Locale;
  onChange: (next: Locale) => void;
  labels: Record<Locale, string>;
  compact?: boolean;
}

function FlagBR() {
  return (
    <svg viewBox="0 0 24 16" className="w-5 h-[0.8125rem] block rounded-[1px]" aria-hidden="true">
      <rect width="24" height="16" fill="#009c3b" />
      <polygon points="12,2.2 21.2,8 12,13.8 2.8,8" fill="#ffdf00" />
      <circle cx="12" cy="8" r="3.4" fill="#002776" />
      <path d="M8.8,7.4 Q12,6.2 15.2,8.4" fill="none" stroke="#ffffff" strokeWidth="0.7" />
    </svg>
  );
}

function FlagUS() {
  return (
    <svg viewBox="0 0 24 16" className="w-5 h-[0.8125rem] block rounded-[1px]" aria-hidden="true">
      <rect width="24" height="16" fill="#b22234" />
      <rect y="2" width="24" height="1.6" fill="#f5f5f5" />
      <rect y="5.2" width="24" height="1.6" fill="#f5f5f5" />
      <rect y="8.4" width="24" height="1.6" fill="#f5f5f5" />
      <rect y="11.6" width="24" height="1.6" fill="#f5f5f5" />
      <rect y="14.6" width="24" height="1.4" fill="#f5f5f5" />
      <rect width="10.5" height="8.8" fill="#3c3b6e" />
      <circle cx="2.2" cy="2.1" r="0.55" fill="#ffffff" />
      <circle cx="5.2" cy="2.1" r="0.55" fill="#ffffff" />
      <circle cx="8.2" cy="2.1" r="0.55" fill="#ffffff" />
      <circle cx="3.7" cy="4.4" r="0.55" fill="#ffffff" />
      <circle cx="6.7" cy="4.4" r="0.55" fill="#ffffff" />
      <circle cx="2.2" cy="6.7" r="0.55" fill="#ffffff" />
      <circle cx="5.2" cy="6.7" r="0.55" fill="#ffffff" />
      <circle cx="8.2" cy="6.7" r="0.55" fill="#ffffff" />
    </svg>
  );
}

function FlagCN() {
  return (
    <svg viewBox="0 0 24 16" className="w-5 h-[0.8125rem] block rounded-[1px]" aria-hidden="true">
      <rect width="24" height="16" fill="#de2910" />
      <polygon
        points="4.8,2.2 5.4,4.0 7.3,4.0 5.8,5.1 6.4,6.9 4.8,5.8 3.2,6.9 3.8,5.1 2.3,4.0 4.2,4.0"
        fill="#ffde00"
      />
      <circle cx="8.6" cy="2.4" r="0.55" fill="#ffde00" />
      <circle cx="9.8" cy="4.0" r="0.55" fill="#ffde00" />
      <circle cx="9.6" cy="6.0" r="0.55" fill="#ffde00" />
      <circle cx="8.2" cy="7.3" r="0.55" fill="#ffde00" />
    </svg>
  );
}

const FLAG_ITEMS: Array<{ code: Locale; render: () => React.ReactNode }> = [
  { code: 'pt-BR', render: () => <FlagBR /> },
  { code: 'en', render: () => <FlagUS /> },
  { code: 'zh-CN', render: () => <FlagCN /> },
];

export function LanguageSwitcher({ locale, onChange, labels, compact = false }: LanguageSwitcherProps) {
  return (
    <div
      className={`pointer-events-auto flex items-center ${compact ? 'gap-1' : 'gap-1.5'} p-1 border border-[#d6c39c]/32 bg-[#0c1016]/82`}
      role="group"
      aria-label="Language"
      data-testid="language-switcher"
    >
      {FLAG_ITEMS.map(({ code, render }) => {
        const active = locale === code;
        return (
          <button
            key={code}
            type="button"
            tabIndex={-1}
            data-locale={code}
            aria-label={labels[code]}
            aria-pressed={active}
            title={labels[code]}
            onClick={(e) => {
              e.currentTarget.blur();
              if (!active) onChange(code);
            }}
            className={`relative flex items-center justify-center p-1 border transition-all duration-200 cursor-pointer ${
              active
                ? 'border-[#e6c373] bg-[#e6c373]/18 opacity-100 scale-105'
                : 'border-transparent bg-transparent opacity-65 hover:opacity-100 hover:border-[#d6c39c]/45'
            }`}
          >
            {render()}
            {active && (
              <span
                className="absolute -bottom-[3px] left-1.5 right-1.5 h-[1.5px] bg-[#ffe599]"
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
