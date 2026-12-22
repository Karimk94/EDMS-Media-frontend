import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/apiClient';
import { withBasePath } from '../lib/basePath';
import { hasSameQueryCriteria } from '../lib/queryData';
import { resolvePersonSearchAlias } from '../lib/personSearchAliases';

export interface FolderItem {
    id: string | number;
    system_id: string
    name: string;
    type: 'folder' | 'item' | 'file';
    node_type?: string;
    media_type?: 'image' | 'video' | 'pdf' | 'text' | 'file' | 'folder' | 'excel' | 'powerpoint' | 'word' | 'zip' | 'audio' | 'cad' | 'code' | 'email' | 'font' | 'database' | 'vector' | 'archive' | 'executable' | 'disc' | 'visio' | 'onenote';
    is_standard?: boolean;
    count?: number;
    size?: number;
    date?: string;
    thumbnail_url?: string;
    event_name?: string;
    is_original?: boolean;
    parent_folder_id?: string | number | null;
    parent_folder_name?: string;
    searchMatchField?: string;
    searchMatchValue?: string;
    searchFieldValue?: string;
    searchMatchMethod?: 'semantic' | null;
}

interface FoldersResponse {
    contents: FolderItem[];
    breadcrumbs?: { id: string | null; name: string }[];
    page?: number;
    page_size?: number;
    total_items?: number;
    total_pages?: number;
}

interface UseFolderContentsParams {
    parentId: string | number | null;
    searchTerm: string;
    apiURL: string;
    isEnabled?: boolean;
    page?: number;
    pageSize?: number;
    reviewStatus?: 'verified' | null;
}

export function useFolderContents({
    parentId,
    searchTerm,
    apiURL = withBasePath('/api'),
    isEnabled = true,
    page = 1,
    pageSize = 60,
    reviewStatus = null
}: UseFolderContentsParams) {
    const queryKey = ['folders', parentId, searchTerm, page, pageSize, reviewStatus] as const;

    return useQuery({
        queryKey,
        queryFn: async ({ signal }): Promise<FoldersResponse> => {
            const params = new URLSearchParams();
            if (parentId) params.append('parent_id', String(parentId));

            params.append('scope', 'folders');
            params.append('page', String(page));
            params.append('page_size', String(pageSize));

            if (parentId === 'images') params.append('media_type', 'image');
            else if (parentId === 'videos') params.append('media_type', 'video');
            else if (parentId === 'files') params.append('media_type', 'pdf');

            if (searchTerm) {
                params.append('search', resolvePersonSearchAlias(searchTerm));
                params.append('folders_only', 'true');
            }
            if (reviewStatus) params.append('review_status', reviewStatus);

            return apiClient.get(
                `${apiURL}/folders?${params.toString()}`,
                {
                    signal,
                    headers: searchTerm
                        ? { 'X-EDMS-Disable-Retry': 'true' }
                        : undefined,
                },
                searchTerm ? 0 : undefined,
            );
        },
        enabled: isEnabled,
        staleTime: 1000 * 60, // 1 minute
        placeholderData: (previousData, previousQuery) => {
            return hasSameQueryCriteria(previousQuery?.queryKey, queryKey, 3)
                ? previousData
                : undefined;
        },
    });
}

export function useFolderContentCount({
    parentId,
    apiURL = withBasePath('/api'),
    isEnabled = true,
    reviewStatus = null,
}: Pick<UseFolderContentsParams, 'parentId' | 'apiURL' | 'isEnabled' | 'reviewStatus'>) {
    return useQuery({
        queryKey: ['folder-content-count', parentId, reviewStatus],
        queryFn: async () => {
            const pageSize = 200;
            const fetchPage = (page: number) => {
                const params = new URLSearchParams();
                if (parentId) params.append('parent_id', String(parentId));
                params.append('scope', 'folders');
                params.append('page', String(page));
                params.append('page_size', String(pageSize));
                if (parentId === 'images') params.append('media_type', 'image');
                else if (parentId === 'videos') params.append('media_type', 'video');
                else if (parentId === 'files') params.append('media_type', 'pdf');
                if (reviewStatus) params.append('review_status', reviewStatus);

                return apiClient.get<FoldersResponse>(`${apiURL}/folders?${params.toString()}`);
            };

            const firstPage = await fetchPage(1);
            const remainingPages = await Promise.all(
                Array.from({ length: Math.max(0, (firstPage.total_pages || 1) - 1) }, (_, index) =>
                    fetchPage(index + 2)
                )
            );

            return [firstPage, ...remainingPages]
                .flatMap((response) => response.contents)
                .filter(item =>
                    item.type === 'file' || (item.type !== 'folder' && item.node_type !== 'N' && item.node_type !== 'F')
                ).length;
        },
        enabled: isEnabled && parentId !== null,
        staleTime: 1000 * 60,
    });
}

