"use client";

import Image from 'next/image';
import { useQueryClient } from '@tanstack/react-query';
import { enGB } from 'date-fns/locale/en-GB';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect, useState, useRef } from 'react';
import { registerLocale } from 'react-datepicker';
import { useDocumentModals } from '../../hooks/useDocumentModals';
import { useDocuments } from '../../hooks/useDocuments';
import type { Person } from '../../hooks/usePersons';
import { useProcessingStatus } from '../../hooks/useProcessingStatus';
import { useReviewStatus } from '../../hooks/useReviewStatus';
import { useFolderZoomPreference, useRecentZoomPreference } from '../../hooks/useRecentZoomPreference';
import { useRecentViewModePreference } from '../../hooks/useRecentViewModePreference';
import { useClearCache, useProcessDocuments } from '../../hooks/useSystemOperations';
import { UploadableFile } from '../../interfaces';
import { PersonOption } from '../../models/PersonOption';
import { useToast } from '../context/ToastContext';
import { useUser } from '../context/UserContext';
import { useTranslations } from '../hooks/useTranslations';
import { DocumentItemSkeleton } from './DocumentItemSkeleton';
import { DocumentList } from './DocumentList';
import { DocumentModals } from './DocumentModals';
import { FilterBar } from './FilterBar';
import { Folders } from './Folders';
import { GridZoomControls } from './GridZoomControls';
import { RecentViewModeControls } from './RecentViewModeControls';
import { Header } from './Header';
import { Pagination } from './Pagination';
import { PeopleBrowser } from './PeopleBrowser';
import { Sidebar } from './Sidebar';
import { SidebarSkeleton } from './SidebarSkeleton';
import { Spinner, PageSpinner } from './Spinner';
import { stripBasePath, withBasePath } from '../../lib/basePath';
import {
    getRecentGridStyle,
} from '../../lib/recentZoom';
import { getRecentViewPageSize } from '../../lib/recentViewMode';

// Lazy-loaded modals — only loaded on user interaction
const UploadModal = React.lazy(() => import('./UploadModal').then(m => ({ default: m.UploadModal })));
const FolderUploadModal = React.lazy(() => import('./FolderUploadModal').then(m => ({ default: m.FolderUploadModal })));
const DualUploadModal = React.lazy(() => import('./DualUploadModal').then(m => ({ default: m.DualUploadModal })));
const ClearCacheModal = React.lazy(() => import('./ClearCacheModal').then(m => ({ default: m.ClearCacheModal })));

type ActiveSection = 'recent' | 'favorites' | 'folders' | 'people';

registerLocale('en-GB', enGB);

interface MainDashboardProps {
    initialSection?: ActiveSection;
    initialFolderId?: string | null;
}

export function MainDashboard({ initialSection = 'recent', initialFolderId = null }: MainDashboardProps) {
    const { user, logout, isAuthenticated, isLoading: isLoadingUser, currentLang, currentTheme, allowedSections, writableSections } = useUser();

    // Compute hidden sections from allowed sections
    const allSections = ['recent', 'favorites', 'folders'] as const;
    const hiddenSections = allSections.filter(s => !allowedSections.includes(s));

    // Determine if current section is writable
    const isSectionWritable = (section: ActiveSection) =>
        section !== 'people' && writableSections.includes(section);
    const router = useRouter();
    const searchParams = useSearchParams();
    const personEnglishFilter = searchParams.get('personEnglish')?.trim() || '';
    const personArabicFilter = searchParams.get('personArabic')?.trim() || '';
    const personFilterName = personEnglishFilter || personArabicFilter;
    const initialPersonFilter = personFilterName
        ? new PersonOption({
            value: personFilterName,
            label: personEnglishFilter && personArabicFilter
                ? `${personEnglishFilter} - ${personArabicFilter}`
                : personFilterName,
            name_english: personEnglishFilter || undefined,
            name_arabic: personArabicFilter || undefined,
        })
        : null;

    const [activeSection, setActiveSection] = useState<ActiveSection>(initialSection);
    const [activeFolder, setActiveFolder] = useState<'images' | 'videos' | 'files' | null>(null);

    const queryClient = useQueryClient();

    const [isClient, setIsClient] = useState(false);
    useEffect(() => { setIsClient(true); }, []);

    // Route guard
    useEffect(() => {
        if (user && !isLoadingUser && initialSection !== 'people' && !allowedSections.includes(initialSection)) {
            const sectionRoutes: Record<string, string> = {
                recent: '/',
                favorites: '/favorites',
                folders: '/folders',            };
            const order = ['recent', 'favorites', 'folders'];
            const firstAllowed = order.find(s => allowedSections.includes(s as any));
            router.push(firstAllowed ? sectionRoutes[firstAllowed] : '/');
        }
    }, [user, isLoadingUser, allowedSections, initialSection, router]);

    // --- Filters & Pagination ---
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [dateFrom, setDateFrom] = useState<Date | null>(null);
    const [dateTo, setDateTo] = useState<Date | null>(null);
    const [selectedPerson, setSelectedPerson] = useState<PersonOption[] | null>(
        initialPersonFilter ? [initialPersonFilter] : null
    );
    const isPeopleDirectory = activeSection === 'people' && !selectedPerson?.length;
    const [personCondition, setPersonCondition] = useState<'any' | 'all'>('any');
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [selectedYears, setSelectedYears] = useState<number[]>([]);
    const [filterMediaType, setFilterMediaType] = useState<'image' | 'video' | 'pdf' | null>(null);
    const [isFolderSearchFetching, setIsFolderSearchFetching] = useState<boolean>(false);
    const [folderSearchMeta, setFolderSearchMeta] = useState<{ tokens: string[], required_concepts: string[], relaxed?: boolean, media_type?: 'image' | 'video' | 'pdf' | null } | null>(null);

    const lang = currentLang;
    const theme = currentTheme;
    const t = useTranslations(lang);
    const { showToast } = useToast();
    const {
        zoom: recentZoom,
        isSaving: isRecentZoomSaving,
        zoomIn: zoomRecentIn,
        zoomOut: zoomRecentOut,
        resetZoom: resetRecentZoom,
    } = useRecentZoomPreference(
        user?.recent_zoom,
        () => showToast(t('failedToSaveRecentZoom'), 'error'),
    );
    const {
        viewMode: recentViewMode,
        isSaving: isRecentViewModeSaving,
        updateViewMode: updateRecentViewMode,
    } = useRecentViewModePreference(
        user?.recent_view_mode,
        () => showToast(t('failedToSaveRecentViewMode'), 'error'),
    );
    const {
        zoom: folderZoom,
        isSaving: isFolderZoomSaving,
        zoomIn: zoomFolderIn,
        zoomOut: zoomFolderOut,
        resetZoom: resetFolderZoom,
    } = useFolderZoomPreference(
        user?.folder_zoom,
        () => showToast(t('failedToSaveFolderZoom'), 'error'),
    );
    const documentGridZoom = activeSection === 'recent'
        ? recentViewMode === 'list'
            ? undefined
            : recentZoom
        : activeSection === 'folders' && activeFolder
            ? folderZoom
            : undefined;
    const documentsPageSize = activeSection === 'recent'
        ? getRecentViewPageSize(recentViewMode)
        : 20;

    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [initialLoadDone, setInitialLoadDone] = useState(false);
    const [isPageChanging, setIsPageChanging] = useState(false);
    const [isSearching, setIsSearching] = useState(false);
    const mainRef = useRef<HTMLElement>(null);
    
    // Track previous isFetching state to detect the falling edge (fetching → not fetching)
    const wasFetchingRef = useRef(false);

    // --- Custom Hooks ---
    const API_PROXY_URL = withBasePath('/api');

    const documentModals = useDocumentModals();

    const { processingDocs, addProcessingDocs, removeProcessingDocs, clearProcessingDocs, isProcessing } =
        useProcessingStatus({ user, activeSection, activeFolder, apiURL: API_PROXY_URL });

    // Whether the current section grants write (editor) access to this user.
    const sectionIsWritable = isSectionWritable(activeSection);

    // A "Viewer" by security level may only ever see documents that an editor
    // has marked as "Completed" (review status === 'verified'), regardless of
    // any per-tab can_write permission. This guarantees that incomplete
    // documents — which are already hidden from a viewer in the Folders section
    // — are also hidden from the Recent and Favorites sections, so a viewer
    // never sees a document before it is finished by the editors.
    const isViewer = (user?.security_level || '').trim().toLowerCase() === 'viewer';
    // Apply the completed-only filter whenever the user is a Viewer OR the
    // current section is not writable (e.g. an editor with read-only access).
    const mustFilterCompleted = isViewer || !sectionIsWritable;

    // --- Documents ---
    // Pass reviewStatus='verified' to server so SQL query and count only include
    // completed documents for viewers. This ensures total_pages and pagination are 100% correct.
    const {
        data: documentsData,
        isLoading: isDocumentsLoading,
        isFetching: isDocumentsFetching,
        error: documentsError
    } = useDocuments({
        activeSection, activeFolder, currentPage, searchTerm,
        dateFrom, dateTo, selectedPerson, personCondition,
        selectedTags, selectedYears, filterMediaType, lang,
        reviewStatus: mustFilterCompleted ? 'verified' : null,
        isEnabled: !!user && !isPeopleDirectory,
        pageSize: documentsPageSize
    });

    const documents = documentsData?.documents || [];

    // Keep currently open modal doc synchronized when documents list updates
    useEffect(() => {
        if (documentModals.selectedDoc && documentsData?.documents) {
            const freshDoc = documentsData.documents.find(d => d.doc_id === documentModals.selectedDoc?.doc_id);
            if (freshDoc) {
                documentModals.setSelectedDoc(freshDoc);
            }
        }
    }, [documentsData?.documents]);
    const totalPages = documentsData?.total_pages || 1;
    // Use isFetching to show a skeleton during pagination while the current query is retained.
    const isLoading = isDocumentsLoading;
    const isFetchingDocuments = isDocumentsFetching;
    const error = documentsError instanceof Error ? documentsError.message : (documentsError ? String(documentsError) : null);

    // Fetch review statuses for the documents currently in view. Editors use
    // these to render status badges; viewers use them to filter the grid so
    // only "Completed" (verified) documents are visible.
    const visibleDocIds = React.useMemo(() => documents.map(d => d.doc_id), [documents]);
    const { statuses: reviewStatuses, isLoading: isReviewStatusLoading, isError: isReviewStatusError } = useReviewStatus(
        visibleDocIds,
        API_PROXY_URL,
        sectionIsWritable
    );

    // Viewers (or read-only sections) may only see documents that an editor has
    // marked as "Completed" (review status === 'verified'). Editors see all.
    // If the review-status request fails, fail open (show documents) rather than
    // leaving the viewer stuck on a loading skeleton forever.
    const visibleDocuments = React.useMemo(() => {
        if (!mustFilterCompleted) return documents;
        // Server has already filtered completed documents in SQL when mustFilterCompleted is true.
        // As a safeguard, if review statuses are loaded, filter any unverified doc.
        if (isReviewStatusError || Object.keys(reviewStatuses).length === 0) return documents;
        return documents.filter(doc => reviewStatuses[doc.doc_id] === undefined || reviewStatuses[doc.doc_id] === 'verified');
    }, [documents, mustFilterCompleted, reviewStatuses, isReviewStatusError]);

    // When a viewer's section has 0 verified documents total
    const isViewerFilteredEmpty = mustFilterCompleted && documents.length === 0;

    // --- Upload & Cache ---
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [isFolderUploadModalOpen, setIsFolderUploadModalOpen] = useState(false);
    const [isDualUploadModalOpen, setIsDualUploadModalOpen] = useState(false);
    const [dualUploadParentId, setDualUploadParentId] = useState<string | null>(null);
    const [dualUploadParentName, setDualUploadParentName] = useState<string>('');
    const [uploadParentId, setUploadParentId] = useState<string | null>(null);
    const [uploadParentName, setUploadParentName] = useState<string>('');
    /** Files pre-seeded from an OS drag-and-drop onto the folder grid */
    const [uploadInitialFiles, setUploadInitialFiles] = useState<File[] | undefined>(undefined);
    const [isClearCacheModalOpen, setIsClearCacheModalOpen] = useState(false);
    const [folderRefreshTrigger, setFolderRefreshTrigger] = useState(0);

    const clearCacheMutation = useClearCache();
    const processDocumentsMutation = useProcessDocuments();
    useEffect(() => { setActiveSection(initialSection); }, [initialSection]);

    useEffect(() => {
        const main = mainRef.current;
        if (!main || (activeSection === 'recent' && recentViewMode === 'list')
            || (activeSection !== 'recent' && !(activeSection === 'folders' && activeFolder))) {
            return;
        }

        const handleZoomWheel = (event: WheelEvent) => {
            if (!(event.ctrlKey || event.metaKey) || event.deltaY === 0) {
                return;
            }

            event.preventDefault();
            if (event.deltaY < 0) {
                if (activeSection === 'recent') {
                    zoomRecentIn();
                } else {
                    zoomFolderIn();
                }
            } else {
                if (activeSection === 'recent') {
                    zoomRecentOut();
                } else {
                    zoomFolderOut();
                }
            }
        };

        main.addEventListener('wheel', handleZoomWheel, { passive: false });
        return () => main.removeEventListener('wheel', handleZoomWheel);
    }, [activeFolder, activeSection, recentViewMode, zoomFolderIn, zoomFolderOut, zoomRecentIn, zoomRecentOut]);

    // Auth redirect
    useEffect(() => {
        if (!isAuthenticated && !isLoadingUser) {
            const currentPath = typeof window !== 'undefined' ? stripBasePath(window.location.pathname) : '/';
            if (currentPath.startsWith('/login')) {
                return;
            }

            const currentLang = searchParams.get('lang');
            const currentTheme = searchParams.get('theme');
            const params = new URLSearchParams();
            if (currentLang) params.set('lang', currentLang);
            if (currentTheme) params.set('theme', currentTheme);

            if (typeof window !== 'undefined') {
                if (currentPath !== '/' && !currentPath.startsWith('/login')) {
                    params.set('redirect', currentPath + window.location.search);
                }
            }

            const queryString = params.toString();
            router.replace(queryString ? `/login?${queryString}` : '/login');
        }
    }, [isAuthenticated, isLoadingUser, router, searchParams]);

    // Close sidebar on initial load
    useEffect(() => {
        if (!initialLoadDone && !isDocumentsLoading) {
            setIsSidebarOpen(false);
            setInitialLoadDone(true);
        }
    }, [isDocumentsLoading, initialLoadDone]);

    // Reset searching/page-changing states when fetching completes.
    // Detects the falling edge (wasFetching → notFetching) reliably across
    // React Query cache hits.
    useEffect(() => {
        if (wasFetchingRef.current && !isDocumentsFetching) {
            // Fetch just finished — clear any active transition states
            if (isSearching) setIsSearching(false);
            if (isPageChanging) setIsPageChanging(false);
        }
        wasFetchingRef.current = isDocumentsFetching;
    }, [isDocumentsFetching, isSearching, isPageChanging]);

    // Reset searching for cache-hit scenarios where no fetch starts.
    useEffect(() => {
        if (isSearching && !isDocumentsFetching) {
            setIsSearching(false);
        }
    }, [isSearching, isDocumentsFetching]);

    // --- Handlers ---
    const handleSearch = (newSearchTerm: string) => {
        const nextSearchTerm = newSearchTerm.trim();
        const isFolderGrid = activeSection === 'folders' && !activeFolder;

        setIsSearching(nextSearchTerm !== searchTerm && !isFolderGrid);
        setSearchTerm(nextSearchTerm);
        setCurrentPage(1);
    };

    const handleClearFilters = () => {
        setDateFrom(null); setDateTo(null); setSelectedPerson(null);
        setSelectedTags([]); setSelectedYears([]); setFilterMediaType(null); setCurrentPage(1);
    };

    const handleClearFolderSearchAndFilters = () => {
        setSearchTerm('');
        setPersonCondition('any');
        handleClearFilters();
    };

    const handleRecentViewModeChange = (mode: 'grid' | 'compact' | 'list') => {
        setCurrentPage(1);
        void updateRecentViewMode(mode);
    };

    const handleRecentZoomKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
        const isZoomableDocumentGrid = (activeSection === 'recent' && recentViewMode !== 'list')
            || (activeSection === 'folders' && Boolean(activeFolder));
        if (!isZoomableDocumentGrid || !(event.ctrlKey || event.metaKey)) {
            return;
        }

        if (event.key === '+' || event.key === '=') {
            event.preventDefault();
            if (activeSection === 'recent') {
                zoomRecentIn();
            } else {
                zoomFolderIn();
            }
        } else if (event.key === '-' || event.key === '_') {
            event.preventDefault();
            if (activeSection === 'recent') {
                zoomRecentOut();
            } else {
                zoomFolderOut();
            }
        } else if (event.key === '0') {
            event.preventDefault();
            if (activeSection === 'recent') {
                resetRecentZoom();
            } else {
                resetFolderZoom();
            }
        }
    };

    const confirmClearCache = async () => {
        setIsClearCacheModalOpen(false);
        try {
            await clearCacheMutation.mutateAsync({ apiURL: API_PROXY_URL });
            showToast(t('ThumbnailCacheCleared'), 'success');
        } catch (err: any) {
            showToast(`${t('FailedToClearCache')}: ${err.message}`, 'error');
        }
    };

    /** Opens the folder upload modal. Accepts optional OS-dropped files to pre-seed the queue. */
    const handleFolderUploadClick = (parentId: string | null, parentName: string, files?: File[]) => {
        setUploadParentId(parentId);
        setUploadParentName(parentName);
        setUploadInitialFiles(files);
        setIsFolderUploadModalOpen(true);
    };

    const handleFolderUploadComplete = () => {
        setIsFolderUploadModalOpen(false);
        setUploadInitialFiles(undefined);
        setFolderRefreshTrigger(prev => prev + 1);
        queryClient.invalidateQueries({ queryKey: ['folders'] });
    };

    const handleDualUploadClick = (parentId: string | null, parentName: string) => {
        setDualUploadParentId(parentId);
        setDualUploadParentName(parentName);
        setIsDualUploadModalOpen(true);
    };

    const handleDualUploadComplete = () => {
        setIsDualUploadModalOpen(false);
        setFolderRefreshTrigger(prev => prev + 1);
        queryClient.invalidateQueries({ queryKey: ['folders'] });
    };

    const handlePageChange = (newPage: number) => {
        if (newPage >= 1 && newPage <= totalPages && newPage !== currentPage) {
            setIsPageChanging(true);
            setCurrentPage(newPage);
        }
    };

    const handleSectionChange = (section: ActiveSection) => {
        if (section === 'people') {
            router.push('/people');
            return;
        }

        if (section === activeSection) {
            queryClient.invalidateQueries({ queryKey: ['documents'] });
            if (section === 'folders') {
                setFolderRefreshTrigger(prev => prev + 1);
                queryClient.invalidateQueries({ queryKey: ['folders'] });
            }
            return;
        }

        if (section === 'recent') router.push('/');
        else if (section === 'favorites') router.push('/favorites');
        else if (section === 'folders') router.push('/folders');
    };

    const handlePersonSelect = (person: Person) => {
        const nameEnglish = person.name_english?.trim() || '';
        const nameArabic = person.name_arabic?.trim() || '';
        const personName = nameEnglish || nameArabic;
        const selectedFilter = new PersonOption({
            value: personName,
            label: nameEnglish && nameArabic ? `${nameEnglish} - ${nameArabic}` : personName,
            name_english: nameEnglish || undefined,
            name_arabic: nameArabic || undefined,
        });

        setSearchTerm('');
        handleClearFilters();
        setSelectedPerson([selectedFilter]);
        setActiveFolder(null);

        const params = new URLSearchParams();
        if (nameEnglish) params.set('personEnglish', nameEnglish);
        if (nameArabic) params.set('personArabic', nameArabic);
        router.push(`/people/${encodeURIComponent(personName)}?${params.toString()}`);
    };

    const handleFolderClick = (folder: 'images' | 'videos' | 'files') => {
        setActiveFolder(folder); setCurrentPage(1);
    };

    const handleTagSelect = (tag: string) => {
        if (!selectedTags.includes(tag)) setSelectedTags([...selectedTags, tag]);
        setCurrentPage(1);
    };

    const handleUpdateMetadataSuccess = () => {
        queryClient.invalidateQueries({ queryKey: ['documents'] });
        queryClient.invalidateQueries({ queryKey: ['documentTags'] });
        queryClient.invalidateQueries({ queryKey: ['documentTagsBatch'] });
        queryClient.invalidateQueries({ queryKey: ['allTags'] });
        queryClient.invalidateQueries({ queryKey: ['persons'] });
        queryClient.invalidateQueries({ queryKey: ['documentMetadata'] });
        // If the user is inside a folder, also refresh the folder grid so
        // updated labels / review-status badges appear immediately.
        if (activeSection === 'folders') {
            queryClient.invalidateQueries({ queryKey: ['folders'] });
        }
    };



    const hasActiveFilters = Boolean(
        dateFrom || dateTo || selectedPerson?.length || selectedTags.length || selectedYears.length || filterMediaType || (activeSection === 'folders' && !activeFolder && searchTerm)
    );

    // --- Render ---
    const renderContent = () => {
        if (!isClient) return <div className="min-h-screen bg-gray-50 dark:bg-gray-900" />;

        if (isPeopleDirectory) {
            return (
                <div className="h-[calc(100vh-9rem)] min-h-[420px]">
                    <PeopleBrowser
                        variant="grid"
                        lang={lang}
                        t={t}
                        onPersonSelect={handlePersonSelect}
                    />
                </div>
            );
        }

        // Show skeleton loader during initial load or a page/search transition.
        // For viewers (or read-only sections), also wait for review statuses to load so
        // unverified documents never flash on screen before filtering completes.
        const isWaitingForReviewStatus = mustFilterCompleted && visibleDocIds.length > 0
            && Object.keys(reviewStatuses).length === 0 && !documentsError && !isReviewStatusError;
        if (isLoading || (isFetchingDocuments && (isSearching || isPageChanging)) || isWaitingForReviewStatus) {
            return (
                <>
                    {selectedPerson?.length ? (
                        <div role="status" aria-live="polite" className="mb-4 flex justify-center">
                            <Spinner size="sm" label={t('loading')} />
                        </div>
                    ) : null}
                    {activeSection === 'recent' && recentViewMode === 'list' ? (
                        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700">
                            {Array.from({ length: documentsPageSize }).map((_, index) => (
                                <DocumentItemSkeleton key={index} variant="list" />
                            ))}
                        </div>
                    ) : (
                        <div
                            className={documentGridZoom !== undefined
                                ? `recent-document-grid grid gap-x-4 ${activeSection === 'recent' && recentViewMode === 'compact' ? 'gap-y-5' : 'gap-y-8'}`
                                : 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-4 gap-y-8'}
                            style={documentGridZoom !== undefined
                                ? getRecentGridStyle(
                                    documentGridZoom,
                                    activeSection === 'recent' && recentViewMode === 'compact' ? 'compact' : 'grid',
                                  )
                                : undefined}
                        >
                            {Array.from({ length: documentsPageSize }).map((_, index) => (
                                <DocumentItemSkeleton
                                    key={index}
                                    variant={activeSection === 'recent' ? recentViewMode : 'grid'}
                                />
                            ))}
                        </div>
                    )}
                </>
            );
        }

        if (error) {
            return (
                <div className="text-center text-red-600 bg-red-100 dark:bg-red-900 dark:text-red-200 p-4 rounded-md border border-red-300 dark:border-red-700">
                    {error}
                </div>
            );
        }

        if (activeSection === 'folders' && !activeFolder) {
            return (
                <Suspense fallback={
                    <Spinner size="md" center />
                }>
                    <Folders
                        onFolderClick={handleFolderClick}
                        onDocumentClick={documentModals.handleDocumentClick}
                        onUploadClick={handleFolderUploadClick}
                        onDualUploadClick={handleDualUploadClick}
                        t={t}
                        apiURL={API_PROXY_URL}
                        isEditor={isSectionWritable('folders')}
                        initialFolderId={initialFolderId}
                        externalRefreshTrigger={folderRefreshTrigger}
                        processingDocs={processingDocs}
                        folderSearchTerm={searchTerm}
                        onFolderSearchChange={setSearchTerm}
                        onClearSearchAndFilters={handleClearFolderSearchAndFilters}
                        onFolderSearchFetchingChange={setIsFolderSearchFetching}
                        selectedTags={selectedTags}
                        selectedYears={selectedYears}
                        dateFrom={dateFrom}
                        dateTo={dateTo}
                        selectedPerson={selectedPerson}
                        personCondition={personCondition}
                        filterMediaType={filterMediaType}
                        lang={lang}
                        onSearchMetaChange={setFolderSearchMeta}
                    />
                </Suspense>
            );
        }

        const backButton = activeSection === 'folders' && activeFolder && (
            <div className="mb-4 flex items-center gap-2">
                <button onClick={() => setActiveFolder(null)} className="text-blue-600 hover:underline flex items-center gap-1">
                    <Image src={withBasePath('/icons/chevron-left.svg')} alt="" width={16} height={16} className="dark:invert" />
                    {t('backToFolders')}
                </button>
                <span className="text-gray-400">/</span>
                <span className="font-semibold text-gray-700 dark:text-gray-300">{t(activeFolder)}</span>
            </div>
        );

        // Viewers: if all documents on this page were filtered out because they
        // are not yet "Completed", show an explanatory empty state.
        if (isViewerFilteredEmpty) {
            return (
                <>
                    {backButton}
                    <p className="text-center text-gray-500 dark:text-gray-400 py-10">{t('noCompletedDocuments')}</p>
                </>
            );
        }

        if (visibleDocuments.length === 0) {
            return (
                <>
                    {backButton}
                    <p className="text-center text-gray-500 dark:text-gray-400 py-10">{t('noDocumentsFound')}</p>
                </>
            );
        }

        return (
            <>
                {backButton}
                <DocumentList
                    documents={visibleDocuments}
                    onDocumentClick={documentModals.handleDocumentClick}
                    apiURL={API_PROXY_URL}
                    onTagSelect={handleTagSelect}
                    isLoading={false}
                    processingDocs={processingDocs}
                    enableCollage={false}
                    gridZoom={documentGridZoom}
                    viewMode={activeSection === 'recent' ? recentViewMode : 'grid'}
                    lang={lang}
                    t={t}
                />
            </>
        );
    };

    if (!user) {
        return (
            <PageSpinner />
        );
    }

    return (
        <>
            <div className="flex flex-col h-screen ltr">
                <Header
                    onSearch={handleSearch}
                    onClearCache={() => setIsClearCacheModalOpen(true)}
                    apiURL={API_PROXY_URL}
                    onOpenUploadModal={() => setIsUploadModalOpen(true)}
                    isProcessing={isProcessing}
                    onClearProcessing={clearProcessingDocs}
                    isEditor={isSectionWritable(activeSection)}
                    t={t}
                    isSidebarOpen={isSidebarOpen}
                    toggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
                    activeSection={activeSection}
                    isLoading={isSearching || (activeSection === 'folders' && !activeFolder && isFolderSearchFetching)}
                />

                <div className="flex flex-1 overflow-hidden">
                    {isLoadingUser ? (
                        <SidebarSkeleton isSidebarOpen={isSidebarOpen} />
                    ) : (
                        <Sidebar
                            isSidebarOpen={isSidebarOpen}
                            activeSection={activeSection}
                            handleSectionChange={handleSectionChange}
                            onPersonSelect={handlePersonSelect}
                            isShowingFullMemories={false}
                            t={t}
                            lang={lang}
                            hiddenSections={hiddenSections}
                        />
                    )}

                    <main
                        ref={mainRef}
                        tabIndex={-1}
                        onKeyDown={handleRecentZoomKeyDown}
                        className="flex-1 overflow-y-auto bg-gray-50 dark:bg-[#1f1f1f] text-gray-900 dark:text-gray-100 p-4 sm:p-6 lg:p-8 min-w-0 relative outline-none"
                    >
                        
                        {!isPeopleDirectory && (
                            <FilterBar
                                apiURL={API_PROXY_URL}
                                selectedTags={selectedTags} setSelectedTags={setSelectedTags}
                                selectedYears={selectedYears} setSelectedYears={setSelectedYears}
                                dateFrom={dateFrom} setDateFrom={setDateFrom}
                                dateTo={dateTo} setDateTo={setDateTo}
                                selectedPerson={selectedPerson} setSelectedPerson={setSelectedPerson}
                                personCondition={personCondition} setPersonCondition={setPersonCondition}
                                filterMediaType={filterMediaType} setFilterMediaType={setFilterMediaType}
                                hasActiveFilters={hasActiveFilters} onClearFilters={handleClearFilters}
                                onPageReset={() => setCurrentPage(1)}
                                t={t} lang={lang} theme={theme}
                                displayControls={activeSection === 'recent' ? (
                                    <div className="flex items-center gap-2">
                                        <RecentViewModeControls
                                            viewMode={recentViewMode}
                                            isSaving={isRecentViewModeSaving}
                                            onChange={handleRecentViewModeChange}
                                            t={t}
                                        />
                                        {recentViewMode !== 'list' && (
                                            <GridZoomControls
                                                zoom={recentZoom}
                                                isSaving={isRecentZoomSaving}
                                                onZoomIn={zoomRecentIn}
                                                onZoomOut={zoomRecentOut}
                                                onReset={resetRecentZoom}
                                                labelKey="recentZoom"
                                                t={t}
                                            />
                                        )}
                                    </div>
                                ) : documentGridZoom !== undefined ? (
                                    <GridZoomControls
                                        zoom={documentGridZoom}
                                        isSaving={isFolderZoomSaving}
                                        onZoomIn={zoomFolderIn}
                                        onZoomOut={zoomFolderOut}
                                        onReset={resetFolderZoom}
                                        labelKey="folderZoom"
                                        t={t}
                                    />
                                ) : undefined}
                            />
                        )}

                        {renderContent()}

                        {!isPeopleDirectory && ((activeSection !== 'folders') || activeFolder) && !isLoading && totalPages > 1 && (
                            <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={handlePageChange} t={t} />
                        )}
                    </main>
                </div>

                <DocumentModals
                    selectedDoc={documentModals.selectedDoc}
                    selectedVideo={documentModals.selectedVideo}
                    selectedPdf={documentModals.selectedPdf}
                    selectedFile={documentModals.selectedFile}
                    selectedTxt={documentModals.selectedTxt}
                    selectedExcel={documentModals.selectedExcel}
                    selectedPPT={documentModals.selectedPPT}
                    selectedWord={documentModals.selectedWord}
                    onCloseDoc={() => documentModals.setSelectedDoc(null)}
                    onCloseVideo={() => documentModals.setSelectedVideo(null)}
                    onClosePdf={() => documentModals.setSelectedPdf(null)}
                    onCloseFile={() => documentModals.setSelectedFile(null)}
                    onCloseTxt={() => documentModals.setSelectedTxt(null)}
                    onCloseExcel={() => documentModals.setSelectedExcel(null)}
                    onClosePPT={() => documentModals.setSelectedPPT(null)}
                    onCloseWord={() => documentModals.setSelectedWord(null)}
                    onUpdateSuccess={handleUpdateMetadataSuccess}
                    apiURL={API_PROXY_URL}
                    isEditor={isSectionWritable(activeSection)}
                    t={t} lang={lang} theme={theme}
                />

                <Suspense fallback={null}>
                {isUploadModalOpen && isSectionWritable(activeSection) && (
                    <UploadModal 
                        onClose={() => setIsUploadModalOpen(false)} 
                        apiURL={API_PROXY_URL} 
                        theme={theme} 
                        t={t} 
                        onUploadSuccess={addProcessingDocs}
                    />
                )}

                {isFolderUploadModalOpen && isSectionWritable('folders') && (
                    <FolderUploadModal
                        onClose={() => { setIsFolderUploadModalOpen(false); setUploadInitialFiles(undefined); }}
                        apiURL={API_PROXY_URL}
                        theme={theme}
                        parentId={uploadParentId}
                        parentName={uploadParentName}
                        onUploadComplete={handleFolderUploadComplete}
                        t={t}
                        initialFiles={uploadInitialFiles}
                        onUploadSuccess={addProcessingDocs}
                    />
                )}

                {isDualUploadModalOpen && isSectionWritable('folders') && (
                    <DualUploadModal
                        onClose={() => setIsDualUploadModalOpen(false)}
                        apiURL={API_PROXY_URL}
                        theme={theme}
                        parentId={dualUploadParentId}
                        parentName={dualUploadParentName}
                        onUploadComplete={handleDualUploadComplete}
                        t={t}
                        onUploadSuccess={addProcessingDocs}
                    />
                )}

                <ClearCacheModal isOpen={isClearCacheModalOpen} onClose={() => setIsClearCacheModalOpen(false)} onConfirm={confirmClearCache} />
                </Suspense>
            </div>
        </>
    );
}

