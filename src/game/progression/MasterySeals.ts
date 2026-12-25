export type AchievementId =
  | 'first_eclipse'
  | 'deathless_campaign'
  | 'boss_rush_clear'
  | 'boss_rush_deathless'
  | 'boss_rush_speed'
  | 'lore_scholar'
  | 'sharpshooter'
  | 'recall_master';

export const ALL_ACHIEVEMENT_IDS: readonly AchievementId[] = [
  'first_eclipse',
  'deathless_campaign',
  'boss_rush_clear',
  'boss_rush_deathless',
  'boss_rush_speed',
  'lore_scholar',
  'sharpshooter',
  'recall_master',
] as const;

export const ACHIEVEMENTS_STORAGE_KEY = 'eclipse_last_arrow_achievements_v1';
export const BOSS_RUSH_SPEED_THRESHOLD_SECONDS = 240; // 4:00.0

const VALID_ACHIEVEMENT_SET = new Set<string>(ALL_ACHIEVEMENT_IDS);

export function isAchievementId(value: string): value is AchievementId {
  return VALID_ACHIEVEMENT_SET.has(value);
}

export function loadUnlockedAchievements(): AchievementId[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(parsed.filter((id): id is AchievementId => typeof id === 'string' && isAchievementId(id)))
    );
  } catch {
    return [];
  }
}

export function saveUnlockedAchievements(ids: readonly AchievementId[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const unique = Array.from(new Set(ids.filter((id) => isAchievementId(id))));
    window.localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(unique));
  } catch {
    // ignore storage quota errors
  }
}
