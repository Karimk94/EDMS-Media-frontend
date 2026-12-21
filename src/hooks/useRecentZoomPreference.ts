import { useCallback, useEffect, useRef, useState } from 'react';
import {
    RECENT_ZOOM_DEFAULT,
    RECENT_ZOOM_STEP,
    normalizeRecentZoom,
} from '../lib/recentZoom';
import { useUserPreferences } from './useUserPreferences';

type SaveErrorHandler = (error: unknown) => void;
type GridZoomScope = 'recent' | 'folder';

function useGridZoomPreference(
    persistedZoom: number | undefined,
    scope: GridZoomScope,
    onSaveError?: SaveErrorHandler,
) {
    const { updateRecentZoom, updateFolderZoom } = useUserPreferences();
    const [zoom, setZoom] = useState(RECENT_ZOOM_DEFAULT);
    const [isSaving, setIsSaving] = useState(false);
    const storageKey = `${scope}_zoom`;
    const updatePersistedZoom = scope === 'recent' ? updateRecentZoom : updateFolderZoom;

    const mountedRef = useRef(true);
    const zoomRef = useRef(RECENT_ZOOM_DEFAULT);
    const persistedZoomRef = useRef(RECENT_ZOOM_DEFAULT);
    const pendingZoomRef = useRef<number | null>(null);
    const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isSavingRef = useRef(false);
    const onSaveErrorRef = useRef(onSaveError);
    const runSaveQueueRef = useRef<() => Promise<void>>(async () => undefined);

    useEffect(() => {
        onSaveErrorRef.current = onSaveError;
    }, [onSaveError]);

    const applyLocalZoom = useCallback((value: number) => {
        const normalizedZoom = normalizeRecentZoom(value);
        zoomRef.current = normalizedZoom;
        if (mountedRef.current) {
            setZoom(normalizedZoom);
        }
        localStorage.setItem(storageKey, String(normalizedZoom));
    }, [storageKey]);

    runSaveQueueRef.current = async () => {
        if (isSavingRef.current || pendingZoomRef.current === null) {
            return;
        }

        isSavingRef.current = true;
        if (mountedRef.current) {
            setIsSaving(true);
        }

        try {
            while (pendingZoomRef.current !== null) {
                const nextZoom = pendingZoomRef.current;
                pendingZoomRef.current = null;

                try {
                    await updatePersistedZoom(nextZoom);
                    persistedZoomRef.current = nextZoom;
                } catch (error) {
                    localStorage.setItem(storageKey, String(zoomRef.current));
                    if (pendingZoomRef.current === null && zoomRef.current === nextZoom) {
                        applyLocalZoom(persistedZoomRef.current);
                    }
                    onSaveErrorRef.current?.(error);
                }
            }
        } finally {
            isSavingRef.current = false;
            if (mountedRef.current) {
                setIsSaving(false);
            }
            if (pendingZoomRef.current !== null) {
                void runSaveQueueRef.current();
            }
        }
    };

    const updateZoom = useCallback((value: number) => {
        const nextZoom = normalizeRecentZoom(value);
        if (nextZoom === zoomRef.current) {
            return;
        }

        applyLocalZoom(nextZoom);
        pendingZoomRef.current = nextZoom;

        if (saveTimerRef.current) {
            clearTimeout(saveTimerRef.current);
        }
        saveTimerRef.current = setTimeout(() => {
            saveTimerRef.current = null;
            void runSaveQueueRef.current();
        }, 250);
    }, [applyLocalZoom]);

    const zoomIn = useCallback(() => {
        updateZoom(zoomRef.current + RECENT_ZOOM_STEP);
    }, [updateZoom]);

    const zoomOut = useCallback(() => {
        updateZoom(zoomRef.current - RECENT_ZOOM_STEP);
    }, [updateZoom]);

    const resetZoom = useCallback(() => {
        updateZoom(RECENT_ZOOM_DEFAULT);
    }, [updateZoom]);

    useEffect(() => {
        if (isSavingRef.current || pendingZoomRef.current !== null) {
            return;
        }

        const localZoom = localStorage.getItem(storageKey);
        const restoredZoom = normalizeRecentZoom(persistedZoom ?? localZoom);
        persistedZoomRef.current = restoredZoom;
        applyLocalZoom(restoredZoom);
    }, [applyLocalZoom, persistedZoom, storageKey]);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            if (saveTimerRef.current) {
                clearTimeout(saveTimerRef.current);
                saveTimerRef.current = null;
            }
            if (pendingZoomRef.current !== null) {
                void runSaveQueueRef.current();
            }
        };
    }, []);

    return {
        zoom,
        isSaving,
        updateZoom,
        zoomIn,
        zoomOut,
        resetZoom,
    };
}

export function useRecentZoomPreference(
    persistedZoom: number | undefined,
    onSaveError?: SaveErrorHandler,
) {
    return useGridZoomPreference(persistedZoom, 'recent', onSaveError);
}

export function useFolderZoomPreference(
    persistedZoom: number | undefined,
    onSaveError?: SaveErrorHandler,
) {
    return useGridZoomPreference(persistedZoom, 'folder', onSaveError);
}
