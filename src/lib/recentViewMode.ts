export const RECENT_VIEW_MODE_DEFAULT = 'grid' as const;
export const RECENT_VIEW_MODES = ['grid', 'compact', 'list'] as const;

export type RecentViewMode = typeof RECENT_VIEW_MODES[number];

const RECENT_VIEW_PAGE_SIZES: Record<RecentViewMode, number> = {
    grid: 20,
    compact: 40,
    list: 20,
};

export function normalizeRecentViewMode(value: unknown): RecentViewMode {
    return RECENT_VIEW_MODES.includes(value as RecentViewMode)
        ? value as RecentViewMode
        : RECENT_VIEW_MODE_DEFAULT;
}

export function getRecentViewPageSize(viewMode: unknown): number {
    return RECENT_VIEW_PAGE_SIZES[normalizeRecentViewMode(viewMode)];
}
