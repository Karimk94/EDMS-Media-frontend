
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/apiClient';
import { resolvePersonSearchTerms } from '../lib/personSearchAliases';

export interface Person {
    id: string; // or number, based on usage it seems to be string in Option but might be number from API
    name_english: string;
    name_arabic?: string;
    user_id?: string;
    has_thumbnail?: boolean;
    thumbnail_version?: number | null;
}

export interface Group {
    group_id: string;
    group_name: string;
}

export interface PersonOption {
    value: string;
    label: string;
    name_english?: string;
    name_arabic?: string;
    type?: 'person' | 'group';
    fullData?: any;
    isFixed?: boolean;
    personId?: number | string;
    has_thumbnail?: boolean;
    thumbnail_version?: number | null;
}

interface PersonsResponse {
    options: Person[];
    hasMore: boolean;
}

interface GroupsResponse {
    // groups endpoint returns an array directly based on PersonSelector
    [key: string]: any;
}

// Fetchers
export const fetchPersons = async (page: number, search: string, lang: string): Promise<PersonsResponse> => {
    const searchTerms = resolvePersonSearchTerms(search);
    const responses = await Promise.all(searchTerms.map(async (searchTerm) => {
        const params = new URLSearchParams({
            page: String(page),
            search: searchTerm,
            lang,
        });
        return apiClient.get<PersonsResponse>(`/api/persons?${params.toString()}`);
    }));

    if (responses.length === 1) {
        return responses[0];
    }

    const options = Array.from(
        new Map(
            responses.flatMap((response) => response.options)
                .map((person) => [String(person.id), person])
        ).values()
    );

    return {
        options,
        hasMore: responses.some((response) => response.hasMore),
    };
};

export const fetchGroups = async (): Promise<Group[]> => {
    const data = await apiClient.get('/api/groups');

    // Handle different response formats
    if (Array.isArray(data)) {
        return data;
    }

    if (data.groups && Array.isArray(data.groups)) {
        return data.groups;
    }

    if (data.options && Array.isArray(data.options)) {
        return data.options;
    }

    // Attempt to find any array property if the expected ones aren't found
    const arrayProp = Object.values(data).find(val => Array.isArray(val));
    if (arrayProp) {
        return arrayProp as Group[];
    }

    console.warn('fetchGroups: API returned unexpected format, defaulting to empty array', data);
    return [];
};

export const fetchGroupMembers = async (groupId: string, page: number, search: string): Promise<PersonsResponse> => {
    return apiClient.get(`/api/groups/search_members?page=${page}&search=${encodeURIComponent(search)}&group_id=${groupId}`);
};

// Hooks
export function usePersons({
    page = 1,
    search = '',
    lang = 'en',
    enabled = true
}: { page?: number; search?: string; lang?: string; enabled?: boolean } = {}) {
    return useQuery({
        queryKey: ['persons', page, search, lang],
        queryFn: () => fetchPersons(page, search, lang),
        enabled,
        placeholderData: (previousData) => previousData,
    });
}

export function useInfinitePersons({
    search = '',
    lang = 'en',
    enabled = true
}: { search?: string; lang?: string; enabled?: boolean } = {}) {
    return useInfiniteQuery({
        queryKey: ['persons', 'infinite', search, lang],
        queryFn: ({ pageParam }) => fetchPersons(pageParam, search, lang),
        initialPageParam: 1,
        getNextPageParam: (lastPage, pages) => lastPage.hasMore ? pages.length + 1 : undefined,
        enabled,
    });
}

export function useGroups({ search = '' }: { search?: string } = {}) {
    return useQuery({
        queryKey: ['groups', search],
        queryFn: async () => {
            const groups = await fetchGroups();
            if (search) {
                return groups.filter((g: any) =>
                    g.group_name.toLowerCase().includes(search.toLowerCase())
                );
            }
            return groups;
        },
    });
}

export function useGroupMembers({ groupId, page = 1, search = '' }: { groupId: string; page?: number; search?: string }) {
    return useQuery({
        queryKey: ['groupMembers', groupId, page, search],
        queryFn: () => fetchGroupMembers(groupId, page, search),
        enabled: !!groupId,
    });
}
