const TABLE_NAME_STORAGE_PREFIX = 'greeting_card_table_name_';
const CAROUSEL_AUTOROTATE_KEY = 'greeting_card_carousel_autorotate';

export function getSavedTableName(userId?: string): string | null {
  if (!userId) return null;
  try {
    const val = localStorage.getItem(`${TABLE_NAME_STORAGE_PREFIX}${userId}`);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

export function saveTableName(userId: string, name: string): void {
  try {
    const trimmed = name.trim();
    if (!trimmed) {
      localStorage.removeItem(`${TABLE_NAME_STORAGE_PREFIX}${userId}`);
    } else {
      localStorage.setItem(`${TABLE_NAME_STORAGE_PREFIX}${userId}`, trimmed);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function getCarouselAutoRotatePref(): boolean {
  try {
    const raw = localStorage.getItem(CAROUSEL_AUTOROTATE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function setCarouselAutoRotatePref(enabled: boolean): void {
  try {
    localStorage.setItem(CAROUSEL_AUTOROTATE_KEY, String(enabled));
  } catch {
    // Ignore storage quota errors
  }
}

export function getUserInitials(name?: string | null): string {
  if (!name || !name.trim()) return 'P';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}
