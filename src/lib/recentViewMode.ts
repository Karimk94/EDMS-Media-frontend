export const RECENT_VIEW_MODE_DEFAULT = 'grid' as const;
export const RECENT_VIEW_MODES = ['grid', 'compact', 'list'] as const;

export type RecentViewMode = typeof RECENT_VIEW_MODES[number];

export function normalizeRecentViewMode(value: unknown): RecentViewMode {
    return RECENT_VIEW_MODES.includes(value as RecentViewMode)
        ? value as RecentViewMode
        : RECENT_VIEW_MODE_DEFAULT;
}
