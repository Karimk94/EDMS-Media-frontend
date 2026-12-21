import { RECENT_ZOOM_MAX, RECENT_ZOOM_MIN } from '../../lib/recentZoom';

interface GridZoomControlsProps {
    zoom: number;
    isSaving: boolean;
    onZoomIn: () => void;
    onZoomOut: () => void;
    onReset: () => void;
    labelKey: 'recentZoom' | 'folderZoom';
    t: Function;
}

export function GridZoomControls({
    zoom,
    isSaving,
    onZoomIn,
    onZoomOut,
    onReset,
    labelKey,
    t,
}: GridZoomControlsProps) {
    return (
        <div
            className={`inline-flex items-center rounded-lg border border-gray-300/70 bg-white/70 p-1 shadow-sm transition-opacity hover:opacity-100 dark:border-gray-600/70 dark:bg-gray-700/60 ${isSaving ? 'opacity-60' : 'opacity-85'}`}
            role="group"
            aria-label={t(labelKey)}
            aria-busy={isSaving}
        >
            <button
                type="button"
                onClick={onZoomOut}
                disabled={zoom <= RECENT_ZOOM_MIN}
                className="rounded-md p-1.5 text-gray-500 transition hover:bg-gray-100/80 hover:text-gray-800 disabled:cursor-not-allowed disabled:opacity-30 dark:text-gray-400 dark:hover:bg-gray-600/70 dark:hover:text-gray-100"
                aria-label={t('zoomOut')}
                title={t('zoomOut')}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M5 12h14" />
                </svg>
            </button>
            <button
                type="button"
                onClick={onReset}
                className="min-w-14 rounded-md px-2 py-1 text-sm font-medium text-gray-500 transition hover:bg-gray-100/80 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-gray-600/70 dark:hover:text-gray-100"
                title={t('resetZoom')}
                aria-label={`${t('resetZoom')}: ${zoom}%`}
            >
                {zoom}%
            </button>
            <button
                type="button"
                onClick={onZoomIn}
                disabled={zoom >= RECENT_ZOOM_MAX}
                className="rounded-md p-1.5 text-gray-500 transition hover:bg-gray-100/80 hover:text-gray-800 disabled:cursor-not-allowed disabled:opacity-30 dark:text-gray-400 dark:hover:bg-gray-600/70 dark:hover:text-gray-100"
                aria-label={t('zoomIn')}
                title={t('zoomIn')}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M12 5v14M5 12h14" />
                </svg>
            </button>
        </div>
    );
}
