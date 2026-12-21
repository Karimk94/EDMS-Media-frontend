import { useCallback, useEffect, useRef, useState } from 'react';
import {
    RECENT_VIEW_MODE_DEFAULT,
    type RecentViewMode,
    normalizeRecentViewMode,
} from '../lib/recentViewMode';
import { useUserPreferences } from './useUserPreferences';

export function useRecentViewModePreference(
    persistedViewMode: RecentViewMode | undefined,
    onSaveError?: (error: unknown) => void,
) {
    const { updateRecentViewMode } = useUserPreferences();
    const [viewMode, setViewMode] = useState<RecentViewMode>(RECENT_VIEW_MODE_DEFAULT);
    const [isSaving, setIsSaving] = useState(false);
    const viewModeRef = useRef<RecentViewMode>(RECENT_VIEW_MODE_DEFAULT);
    const confirmedViewModeRef = useRef<RecentViewMode>(RECENT_VIEW_MODE_DEFAULT);
    const isSavingRef = useRef(false);
    const onSaveErrorRef = useRef(onSaveError);

    useEffect(() => {
        onSaveErrorRef.current = onSaveError;
    }, [onSaveError]);

    const applyLocalViewMode = useCallback((value: unknown) => {
        const nextViewMode = normalizeRecentViewMode(value);
        viewModeRef.current = nextViewMode;
        setViewMode(nextViewMode);
        localStorage.setItem('recent_view_mode', nextViewMode);
    }, []);

    useEffect(() => {
        if (isSavingRef.current) {
            return;
        }

        const localViewMode = localStorage.getItem('recent_view_mode');
        const restoredViewMode = normalizeRecentViewMode(persistedViewMode ?? localViewMode);
        confirmedViewModeRef.current = restoredViewMode;
        applyLocalViewMode(restoredViewMode);
    }, [applyLocalViewMode, persistedViewMode]);

    const updateViewMode = useCallback(async (value: RecentViewMode) => {
        const nextViewMode = normalizeRecentViewMode(value);
        if (nextViewMode === viewModeRef.current || isSavingRef.current) {
            return;
        }

        const previousViewMode = confirmedViewModeRef.current;
        isSavingRef.current = true;
        setIsSaving(true);
        applyLocalViewMode(nextViewMode);

        try {
            await updateRecentViewMode(nextViewMode);
            confirmedViewModeRef.current = nextViewMode;
        } catch (error) {
            applyLocalViewMode(previousViewMode);
            onSaveErrorRef.current?.(error);
        } finally {
            isSavingRef.current = false;
            setIsSaving(false);
        }
    }, [applyLocalViewMode, updateRecentViewMode]);

    return {
        viewMode,
        isSaving,
        updateViewMode,
    };
}
