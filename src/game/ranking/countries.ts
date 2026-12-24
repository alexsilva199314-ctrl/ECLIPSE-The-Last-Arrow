import type { Locale } from '../../i18n';

export interface CountryOption {
  code: string;
  flag: string;
  names: Record<Locale, string>;
}

export const COUNTRIES: CountryOption[] = [
  { code: 'BR', flag: '🇧🇷', names: { 'pt-BR': 'Brasil', en: 'Brazil', 'zh-CN': '巴西' } },
  { code: 'US', flag: '🇺🇸', names: { 'pt-BR': 'Estados Unidos', en: 'United States', 'zh-CN': '美国' } },
  { code: 'PT', flag: '🇵🇹', names: { 'pt-BR': 'Portugal', en: 'Portugal', 'zh-CN': '葡萄牙' } },
  { code: 'CN', flag: '🇨🇳', names: { 'pt-BR': 'China', en: 'China', 'zh-CN': '中国' } },
  { code: 'JP', flag: '🇯🇵', names: { 'pt-BR': 'Japão', en: 'Japan', 'zh-CN': '日本' } },
  { code: 'AR', flag: '🇦🇷', names: { 'pt-BR': 'Argentina', en: 'Argentina', 'zh-CN': '阿根廷' } },
  { code: 'MX', flag: '🇲🇽', names: { 'pt-BR': 'México', en: 'Mexico', 'zh-CN': '墨西哥' } },
  { code: 'CL', flag: '🇨🇱', names: { 'pt-BR': 'Chile', en: 'Chile', 'zh-CN': '智利' } },
  { code: 'CO', flag: '🇨🇴', names: { 'pt-BR': 'Colômbia', en: 'Colombia', 'zh-CN': '哥伦比亚' } },
  { code: 'PE', flag: '🇵🇪', names: { 'pt-BR': 'Peru', en: 'Peru', 'zh-CN': '秘鲁' } },
  { code: 'UY', flag: '🇺🇾', names: { 'pt-BR': 'Uruguai', en: 'Uruguay', 'zh-CN': '乌拉圭' } },
  { code: 'PY', flag: '🇵🇾', names: { 'pt-BR': 'Paraguai', en: 'Paraguay', 'zh-CN': '巴拉圭' } },
  { code: 'ES', flag: '🇪🇸', names: { 'pt-BR': 'Espanha', en: 'Spain', 'zh-CN': '西班牙' } },
  { code: 'FR', flag: '🇫🇷', names: { 'pt-BR': 'França', en: 'France', 'zh-CN': '法国' } },
  { code: 'DE', flag: '🇩🇪', names: { 'pt-BR': 'Alemanha', en: 'Germany', 'zh-CN': '德国' } },
  { code: 'IT', flag: '🇮🇹', names: { 'pt-BR': 'Itália', en: 'Italy', 'zh-CN': '意大利' } },
  { code: 'GB', flag: '🇬🇧', names: { 'pt-BR': 'Reino Unido', en: 'United Kingdom', 'zh-CN': '英国' } },
  { code: 'CA', flag: '🇨🇦', names: { 'pt-BR': 'Canadá', en: 'Canada', 'zh-CN': '加拿大' } },
  { code: 'KR', flag: '🇰🇷', names: { 'pt-BR': 'Coreia do Sul', en: 'South Korea', 'zh-CN': '韩国' } },
  { code: 'TW', flag: '🇹🇼', names: { 'pt-BR': 'Taiwan', en: 'Taiwan', 'zh-CN': '中国台湾' } },
  { code: 'AU', flag: '🇦🇺', names: { 'pt-BR': 'Austrália', en: 'Australia', 'zh-CN': '澳大利亚' } },
  { code: 'NZ', flag: '🇳🇿', names: { 'pt-BR': 'Nova Zelândia', en: 'New Zealand', 'zh-CN': '新西兰' } },
  { code: 'NL', flag: '🇳🇱', names: { 'pt-BR': 'Países Baixos', en: 'Netherlands', 'zh-CN': '荷兰' } },
  { code: 'BE', flag: '🇧🇪', names: { 'pt-BR': 'Bélgica', en: 'Belgium', 'zh-CN': '比利时' } },
  { code: 'CH', flag: '🇨🇭', names: { 'pt-BR': 'Suíça', en: 'Switzerland', 'zh-CN': '瑞士' } },
  { code: 'SE', flag: '🇸🇪', names: { 'pt-BR': 'Suécia', en: 'Sweden', 'zh-CN': '瑞典' } },
  { code: 'NO', flag: '🇳🇴', names: { 'pt-BR': 'Noruega', en: 'Norway', 'zh-CN': '挪威' } },
  { code: 'PL', flag: '🇵🇱', names: { 'pt-BR': 'Polônia', en: 'Poland', 'zh-CN': '波兰' } },
  { code: 'RU', flag: '🇷🇺', names: { 'pt-BR': 'Rússia', en: 'Russia', 'zh-CN': '俄罗斯' } },
  { code: 'TR', flag: '🇹🇷', names: { 'pt-BR': 'Turquia', en: 'Turkey', 'zh-CN': '土耳其' } },
  { code: 'IN', flag: '🇮🇳', names: { 'pt-BR': 'Índia', en: 'India', 'zh-CN': '印度' } },
  { code: 'ID', flag: '🇮🇩', names: { 'pt-BR': 'Indonésia', en: 'Indonesia', 'zh-CN': '印度尼西亚' } },
  { code: 'PH', flag: '🇵🇭', names: { 'pt-BR': 'Filipinas', en: 'Philippines', 'zh-CN': '菲律宾' } },
  { code: 'ZA', flag: '🇿🇦', names: { 'pt-BR': 'África do Sul', en: 'South Africa', 'zh-CN': '南非' } },
  { code: 'AO', flag: '🇦🇴', names: { 'pt-BR': 'Angola', en: 'Angola', 'zh-CN': '安哥拉' } },
  { code: 'MZ', flag: '🇲🇿', names: { 'pt-BR': 'Moçambique', en: 'Mozambique', 'zh-CN': '莫桑比克' } },
  { code: 'EC', flag: '🇪🇨', names: { 'pt-BR': 'Equador', en: 'Ecuador', 'zh-CN': '厄瓜多尔' } },
  { code: 'BO', flag: '🇧🇴', names: { 'pt-BR': 'Bolívia', en: 'Bolivia', 'zh-CN': '玻利维亚' } },
  { code: 'VE', flag: '🇻🇪', names: { 'pt-BR': 'Venezuela', en: 'Venezuela', 'zh-CN': '委内瑞拉' } },
  { code: 'IE', flag: '🇮🇪', names: { 'pt-BR': 'Irlanda', en: 'Ireland', 'zh-CN': '爱尔兰' } },
];

const COUNTRY_BY_CODE = new Map<string, CountryOption>(
  COUNTRIES.map((c) => [c.code, c])
);

export function getDefaultCountryForLocale(locale: Locale): string {
  if (locale === 'pt-BR') return 'BR';
  if (locale === 'zh-CN') return 'CN';
  return 'US';
}

export function getCountryByCode(code: string): CountryOption | null {
  return COUNTRY_BY_CODE.get(code.toUpperCase()) ?? null;
}

export function formatRankingTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatSplitTimeMs(totalMs: number): string {
  const safeMs = Math.max(0, Math.round(Number.isFinite(totalMs) ? totalMs : 0));
  const tenthsTotal = Math.floor(safeMs / 100);
  const tenths = tenthsTotal % 10;
  const totalSec = Math.floor(tenthsTotal / 10);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

