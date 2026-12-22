import { useQuery } from '@tanstack/react-query';
import { Document } from '../models/Document';
import { PersonOption } from '../models/PersonOption';
import { apiClient } from '../lib/apiClient';
import { resolvePersonSearchAlias } from '../lib/personSearchAliases';
import { hasSameQueryCriteria } from '../lib/queryData';

type ActiveSection = 'recent' | 'favorites' | 'folders' | 'people' | 'profilesearch';

interface UseDocumentsParams {
    activeSection: ActiveSection;
    activeFolder: 'images' | 'videos' | 'files' | null;
    currentPage: number;
    searchTerm: string;
    dateFrom: Date | null;
    dateTo: Date | null;
    selectedPerson: PersonOption[] | null;
    personCondition: 'any' | 'all';
    selectedTags: string[];
    selectedYears: number[];
    filterMediaType: 'image' | 'video' | 'pdf' | null;
    lang: 'en' | 'ar';
    reviewStatus?: 'verified' | null;
    isEnabled?: boolean;
    pageSize?: number;
}

interface DocumentsResponse {
    documents: Document[];
    total_pages: number;
    search_meta?: {
        tokens: string[];
        required_concepts: string[];
        relaxed?: boolean;
        media_type?: 'image' | 'video' | 'pdf' | null;
    };
}

const formatToApiDateTime = (date: Date | null): string => {
    if (!date) return '';
    const pad = (num: number) => num.toString().padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
        date.getDate()
    )} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
        date.getSeconds()
    )}`;
};

export function useDocuments({
    activeSection,
    activeFolder,
    currentPage,
    searchTerm,
    dateFrom,
    dateTo,
    selectedPerson,
    personCondition,
    selectedTags,
    selectedYears,
    filterMediaType,
    lang,
    reviewStatus,
    isEnabled = true,
    pageSize = 20
}: UseDocumentsParams) {
    const selectedPersonKey = JSON.stringify(selectedPerson);
    const queryKey = [
        'documents',
        activeSection,
        activeFolder,
        currentPage,
        searchTerm,
        dateFrom,
        dateTo,
        selectedPersonKey,
        personCondition,
        selectedTags,
        selectedYears,
        filterMediaType,
        lang,
        reviewStatus,
        pageSize
    ] as const;

    return useQuery({
        queryKey,
        queryFn: async ({ signal }): Promise<DocumentsResponse> => {
            // Folders section logic handled separately unless inside standard folders
            if (activeSection === 'folders' && !activeFolder) {
                return { documents: [], total_pages: 1 };
            }

            const params = new URLSearchParams();
            params.append('page', String(currentPage));
            params.append('pageSize', String(pageSize));
            params.append('lang', lang);

            if (searchTerm) params.append('search', resolvePersonSearchAlias(searchTerm));
            if (reviewStatus) params.append('review_status', reviewStatus);
            if (selectedPerson && selectedPerson.length > 0) {
                const personNames = selectedPerson
                    .map((p) => {
                        if (p.name_english && p.name_english.trim()) return p.name_english.trim();
                        if (p.name_arabic && p.name_arabic.trim()) return p.name_arabic.trim();
                        const parts = p.label.split(' - ');
                        return parts[0].trim();
                    })
                    .filter(Boolean)
                    .join(',');
                if (personNames) {
                    params.append('persons', personNames);
                }
                if (selectedPerson.length > 1) {
                    params.append('person_condition', personCondition);
                }
            }

            if (selectedTags.length > 0) {
                params.append('tags', selectedTags.join(','));
            }
            const formattedDateFrom = formatToApiDateTime(dateFrom);
            if (formattedDateFrom) params.append('date_from', formattedDateFrom);
            const formattedDateTo = formatToApiDateTime(dateTo);
            if (formattedDateTo) params.append('date_to', formattedDateTo);
            if (selectedYears.length > 0) {
                params.append('years', selectedYears.join(','));
            }

            if (activeSection === 'folders' && activeFolder) {
                if (activeFolder === 'images') params.append('media_type', 'image');
                else if (activeFolder === 'videos') params.append('media_type', 'video');
                else if (activeFolder === 'files') params.append('media_type', 'pdf');
                params.append('scope', 'folders');
            } else if (filterMediaType) {
                params.append('media_type', filterMediaType);
            }

            let endpoint = '';
            let dataKey = 'documents';
            if (activeSection === 'profilesearch') {
                return { documents: [], total_pages: 1 };
            }

            switch (activeSection) {
                case 'recent':
                case 'people':
                    endpoint = '/api/documents';
                    params.append('sort', 'date_desc');
                    break;
                case 'favorites':
                    endpoint = '/api/favorites';
                    break;
                case 'folders':
                    if (activeFolder) {
                        endpoint = '/api/documents';
                    }
                    break;
                default:
                    throw new Error(`Invalid section: ${activeSection}`);
            }

            if (!endpoint) return { documents: [], total_pages: 1 };

            const data = await apiClient.get(
                `${endpoint}?${params.toString()}`,
                {
                    signal,
                    headers: searchTerm
                        ? { 'X-EDMS-Disable-Retry': 'true' }
                        : undefined,
                },
                searchTerm ? 0 : undefined,
            );
            let fetchedDocs = data[dataKey] || [];

            // Client-side filtering for folders (mirrors existing logic)
            if (activeSection === 'folders' && activeFolder) {
                fetchedDocs = fetchedDocs.filter((doc: Document) => {
                    if (activeFolder === 'images') return doc.media_type === 'image';
                    if (activeFolder === 'videos') return doc.media_type === 'video';
                    if (activeFolder === 'files') return doc.media_type === 'pdf';
                    return true;
                });
            }

            return {
                documents: fetchedDocs,
                total_pages: data.total_pages || 1,
                search_meta: data.search_meta
            };
        },
        enabled: isEnabled && (activeSection !== 'folders' || !!activeFolder),
        placeholderData: (previousData, previousQuery) => {
            return hasSameQueryCriteria(previousQuery?.queryKey, queryKey, 3)
                ? previousData
                : undefined;
        },
        staleTime: 1000 * 60, // 1 minute
    });
}
