import type { CSSProperties } from 'react';
import type { RecentViewMode } from './recentViewMode';

export const RECENT_ZOOM_MIN = 50;
export const RECENT_ZOOM_MAX = 200;
export const RECENT_ZOOM_STEP = 10;
export const RECENT_ZOOM_DEFAULT = 100;

type RecentGridStyle = CSSProperties & {
    '--recent-grid-cols-xs': number;
    '--recent-grid-cols-sm': number;
    '--recent-grid-cols-md': number;
    '--recent-grid-cols-lg': number;
    '--recent-grid-cols-xl': number;
};

interface GridColumnCounts {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
}

export function normalizeRecentZoom(value: unknown): number {
    const numericValue = typeof value === 'number'
        ? value
        : Number.parseInt(String(value ?? ''), 10);

    if (!Number.isFinite(numericValue)) {
        return RECENT_ZOOM_DEFAULT;
    }

    const steppedValue = Math.round(numericValue / RECENT_ZOOM_STEP) * RECENT_ZOOM_STEP;
    return Math.min(RECENT_ZOOM_MAX, Math.max(RECENT_ZOOM_MIN, steppedValue));
}

export function getGridZoomStyle(zoom: number, columns: GridColumnCounts): RecentGridStyle {
    const normalizedZoom = normalizeRecentZoom(zoom);
    const scale = RECENT_ZOOM_DEFAULT / normalizedZoom;
    const columnCount = (base: number) => {
        const scaledColumns = base * scale;
        const wholeColumns = normalizedZoom > RECENT_ZOOM_DEFAULT
            ? Math.floor(scaledColumns)
            : Math.ceil(scaledColumns);
        return Math.min(10, Math.max(1, wholeColumns));
    };

    return {
        '--recent-grid-cols-xs': columnCount(columns.xs),
        '--recent-grid-cols-sm': columnCount(columns.sm),
        '--recent-grid-cols-md': columnCount(columns.md),
        '--recent-grid-cols-lg': columnCount(columns.lg),
        '--recent-grid-cols-xl': columnCount(columns.xl),
    };
}

export function getRecentGridStyle(
    zoom: number,
    viewMode: Exclude<RecentViewMode, 'list'> = 'grid',
): RecentGridStyle {
    return viewMode === 'compact'
        ? getGridZoomStyle(zoom, { xs: 2, sm: 3, md: 5, lg: 6, xl: 8 })
        : getGridZoomStyle(zoom, { xs: 1, sm: 2, md: 3, lg: 4, xl: 5 });
}
