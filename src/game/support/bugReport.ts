export const CREATOR_BUG_REPORT_EMAIL = 'alexsilva199314@gmail.com';

export const BUG_REPORT_CATEGORIES = [
  'gameplay',
  'controls',
  'visual',
  'audio',
  'ranking',
  'other',
] as const;

export type BugReportCategory = (typeof BUG_REPORT_CATEGORIES)[number];

export const BUG_REPORT_MIN_LENGTH = 10;
export const BUG_REPORT_MAX_LENGTH = 1500;
export const BUG_REPORT_LOCATION_MAX_LENGTH = 120;
export const BUG_REPORT_DEVICE_MAX_LENGTH = 240;

const CATEGORY_SET = new Set<string>(BUG_REPORT_CATEGORIES);
const LOCALE_SET = new Set<string>(['pt-BR', 'en', 'zh-CN']);

export interface SanitizedBugReport {
  category: BugReportCategory;
  description: string;
  location: string;
  deviceInfo: string;
  locale: 'pt-BR' | 'en' | 'zh-CN';
}

export type BugReportValidationResult =
  | { ok: true; honeypotTriggered: true }
  | { ok: true; honeypotTriggered: false; data: SanitizedBugReport }
  | {
      ok: false;
      reason: 'invalid_payload' | 'invalid_category' | 'description_too_short' | 'description_too_long';
    };

/** Strips ASCII control chars (including CR/LF) for safe single-line metadata & email headers */
export function sanitizeSingleLine(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/** Strips unsafe ASCII control chars while preserving normal newlines for bug descriptions */
export function sanitizeMultiline(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function validateBugReportPayload(raw: unknown): BugReportValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, reason: 'invalid_payload' };
  }

  const record = raw as Record<string, unknown>;

  // Anti-spam honeypot: bots filling hidden "website" field get silent OK without relaying email
  if (typeof record.website === 'string' && record.website.trim().length > 0) {
    return { ok: true, honeypotTriggered: true };
  }

  const category = typeof record.category === 'string' ? record.category.trim() : '';
  if (!CATEGORY_SET.has(category)) {
    return { ok: false, reason: 'invalid_category' };
  }

  if (typeof record.description !== 'string') {
    return { ok: false, reason: 'description_too_short' };
  }
  const rawTrimmed = record.description
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();

  if (rawTrimmed.length < BUG_REPORT_MIN_LENGTH) {
    return { ok: false, reason: 'description_too_short' };
  }
  if (rawTrimmed.length > BUG_REPORT_MAX_LENGTH) {
    return { ok: false, reason: 'description_too_long' };
  }

  const location = sanitizeSingleLine(record.location, BUG_REPORT_LOCATION_MAX_LENGTH);
  const deviceInfo = sanitizeSingleLine(record.deviceInfo, BUG_REPORT_DEVICE_MAX_LENGTH);
  const rawLocale = typeof record.locale === 'string' ? record.locale.trim() : 'pt-BR';
  const locale = (LOCALE_SET.has(rawLocale) ? rawLocale : 'pt-BR') as 'pt-BR' | 'en' | 'zh-CN';

  return {
    ok: true,
    honeypotTriggered: false,
    data: {
      category: category as BugReportCategory,
      description: rawTrimmed,
      location,
      deviceInfo,
      locale,
    },
  };
}

export function formatBugReportPlainText(data: SanitizedBugReport): string {
  const lines = [
    `[ECLIPSE — THE LAST ARROW] Anonymous Bug Report`,
    `Category: ${data.category}`,
    `Locale: ${data.locale}`,
    `Location: ${data.location || 'Not specified'}`,
    `Device: ${data.deviceInfo || 'Not specified'}`,
    '',
    'Description:',
    data.description,
  ];
  return lines.join('\n');
}

export function buildBugReportMailto(data: SanitizedBugReport): string {
  const subject = `[ECLIPSE Bug] ${data.category.toUpperCase()}`;
  const body = formatBugReportPlainText(data);
  return `mailto:${CREATOR_BUG_REPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * Bounded in-memory sliding-window rate limiter to protect the anonymous bug report endpoint
 * from abuse without storing persistent IP logs.
 */
export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxKeys: number;

  constructor(maxRequests = 4, windowMs = 10 * 60 * 1000, maxKeys = 500) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.maxKeys = maxKeys;
  }

  public check(key: string, now = Date.now()): { allowed: boolean; retryAfterSec: number } {
    const cutoff = now - this.windowMs;
    const prev = this.hits.get(key) ?? [];
    const recent = prev.filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      this.hits.set(key, recent);
      return { allowed: false, retryAfterSec };
    }

    recent.push(now);
    this.hits.set(key, recent);

    // Keep memory bounded by pruning expired/oldest entries
    if (this.hits.size > this.maxKeys) {
      for (const [k, list] of this.hits.entries()) {
        const active = list.filter((ts) => ts > cutoff);
        if (active.length === 0) {
          this.hits.delete(k);
        } else {
          this.hits.set(k, active);
        }
        if (this.hits.size <= this.maxKeys) break;
      }
      if (this.hits.size > this.maxKeys) {
        const firstKey = this.hits.keys().next().value;
        if (firstKey !== undefined) this.hits.delete(firstKey);
      }
    }

    return { allowed: true, retryAfterSec: 0 };
  }
}
