import type { RecentViewMode } from '../../lib/recentViewMode';

interface RecentViewModeControlsProps {
    viewMode: RecentViewMode;
    isSaving: boolean;
    onChange: (viewMode: RecentViewMode) => void;
    t: Function;
}

export function RecentViewModeControls({
    viewMode,
    isSaving,
    onChange,
    t,
}: RecentViewModeControlsProps) {
    const buttonClass = (mode: RecentViewMode) =>
        `rounded-md p-1.5 transition disabled:cursor-wait disabled:opacity-50 ${
            viewMode === mode
                ? 'bg-white text-blue-600 shadow-sm dark:bg-gray-600 dark:text-blue-300'
                : 'text-gray-500 hover:bg-gray-100/80 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-gray-600/70 dark:hover:text-gray-100'
        }`;

    return (
        <div
            className="inline-flex items-center rounded-lg border border-gray-300/70 bg-white/70 p-1 shadow-sm dark:border-gray-600/70 dark:bg-gray-700/60"
            role="group"
            aria-label={t('recentViewMode')}
            aria-busy={isSaving}
        >
            <button
                type="button"
                onClick={() => onChange('grid')}
                disabled={isSaving}
                className={buttonClass('grid')}
                aria-label={t('comfortableGridView')}
                aria-pressed={viewMode === 'grid'}
                title={t('comfortableGridView')}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <rect x="3" y="3" width="7" height="7" rx="1" />
                    <rect x="14" y="3" width="7" height="7" rx="1" />
                    <rect x="3" y="14" width="7" height="7" rx="1" />
                    <rect x="14" y="14" width="7" height="7" rx="1" />
                </svg>
            </button>
            <button
                type="button"
                onClick={() => onChange('compact')}
                disabled={isSaving}
                className={buttonClass('compact')}
                aria-label={t('compactGridView')}
                aria-pressed={viewMode === 'compact'}
                title={t('compactGridView')}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <rect x="3" y="3" width="4" height="4" rx=".5" />
                    <rect x="10" y="3" width="4" height="4" rx=".5" />
                    <rect x="17" y="3" width="4" height="4" rx=".5" />
                    <rect x="3" y="10" width="4" height="4" rx=".5" />
                    <rect x="10" y="10" width="4" height="4" rx=".5" />
                    <rect x="17" y="10" width="4" height="4" rx=".5" />
                    <rect x="3" y="17" width="4" height="4" rx=".5" />
                    <rect x="10" y="17" width="4" height="4" rx=".5" />
                    <rect x="17" y="17" width="4" height="4" rx=".5" />
                </svg>
            </button>
            <button
                type="button"
                onClick={() => onChange('list')}
                disabled={isSaving}
                className={buttonClass('list')}
                aria-label={t('listView')}
                aria-pressed={viewMode === 'list'}
                title={t('listView')}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M8 6h13M8 12h13M8 18h13" />
                    <path d="M3 6h.01M3 12h.01M3 18h.01" />
                </svg>
            </button>
        </div>
    );
}
