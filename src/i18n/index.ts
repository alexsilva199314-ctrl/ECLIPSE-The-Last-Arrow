import { en } from './en';
import { ptBR } from './pt-BR';
import type { Locale, Translations } from './types';
import { zhCN } from './zh-CN';

export type { Locale, LoreId, Translations } from './types';

export const LOCALE_STORAGE_KEY = 'eclipse_last_arrow_locale_v1';

export const TRANSLATIONS: Record<Locale, Translations> = {
  'pt-BR': ptBR,
  en,
  'zh-CN': zhCN,
};

export const SUPPORTED_LOCALES: Locale[] = ['pt-BR', 'en', 'zh-CN'];

export function isValidLocale(value: string | null | undefined): value is Locale {
  return value === 'pt-BR' || value === 'en' || value === 'zh-CN';
}

export function detectInitialLocale(): Locale {
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isValidLocale(stored)) return stored;
  } catch {
    // ignore storage access errors
  }
  try {
    const lang = (navigator.language || '').toLowerCase();
    if (lang.startsWith('pt')) return 'pt-BR';
    if (lang.startsWith('zh')) return 'zh-CN';
  } catch {
    // ignore navigator access errors
  }
  return 'pt-BR';
}

export function saveLocale(locale: Locale): void {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // ignore storage access errors
  }
}

export function getTranslations(locale: Locale): Translations {
  return TRANSLATIONS[locale] ?? ptBR;
}
