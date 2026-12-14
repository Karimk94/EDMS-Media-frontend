"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useInfinitePersons, type Person } from '../../hooks/usePersons';
import { PersonAvatar } from './PersonAvatar';
import { Spinner } from './Spinner';

interface PeopleBrowserProps {
    variant: 'dropdown' | 'grid';
    lang: 'en' | 'ar';
    t: Function;
    onPersonSelect: (person: Person) => void;
}

export function PeopleBrowser({ variant, lang, t, onPersonSelect }: PeopleBrowserProps) {
    const scrollRef = useRef<HTMLDivElement | null>(null);
    const [viewport, setViewport] = useState({ width: 0, height: 0, scrollTop: 0 });
    const [search, setSearch] = useState('');
    const debouncedSearch = useDebouncedValue(search, 300);
    const {
        data,
        error,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        isLoading,
    } = useInfinitePersons({ lang, search: debouncedSearch });

    const people = useMemo(
        () => (data?.pages.flatMap((page) => page.options) || [])
            .filter((person) =>
                Boolean(person.has_thumbnail) &&
                Boolean(person.name_english?.trim() || person.name_arabic?.trim())
            ),
        [data]
    );

    const columns = variant === 'dropdown'
        ? 1
        : Math.max(2, Math.min(5, Math.floor((viewport.width + 16) / 200)));
    const rowHeight = variant === 'dropdown' ? 48 : 176;
    const rowCount = Math.ceil(people.length / columns);
    const firstRow = Math.max(0, Math.floor(viewport.scrollTop / rowHeight) - 2);
    const lastRow = Math.min(
        rowCount,
        Math.ceil((viewport.scrollTop + viewport.height) / rowHeight) + 2
    );
    const lastVisiblePerson = Math.min(people.length, lastRow * columns);

    useEffect(() => {
        const element = scrollRef.current;
        if (!element) return;

        const updateViewport = () => {
            setViewport((current) => ({
                ...current,
                width: element.clientWidth,
                height: element.clientHeight,
            }));
        };
        const observer = new ResizeObserver(updateViewport);
        observer.observe(element);
        updateViewport();
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        scrollRef.current?.scrollTo({ top: 0 });
        setViewport((current) => ({ ...current, scrollTop: 0 }));
    }, [debouncedSearch]);

    useEffect(() => {
        if (
            hasNextPage &&
            !isFetchingNextPage &&
            (people.length === 0 || lastVisiblePerson >= people.length - 12)
        ) {
            void fetchNextPage();
        }
    }, [fetchNextPage, hasNextPage, isFetchingNextPage, lastVisiblePerson, people.length]);

    const rows = [];
    for (let rowIndex = firstRow; rowIndex < lastRow; rowIndex += 1) {
        const rowPeople = people.slice(rowIndex * columns, (rowIndex + 1) * columns);
        rows.push(
            <div
                key={rowIndex}
                className={`absolute inset-x-0 grid ${variant === 'grid' ? 'gap-4 px-2' : ''}`}
                style={{
                    top: rowIndex * rowHeight,
                    height: rowHeight,
                    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                }}
            >
                {rowPeople.map((person) => {
                    const displayName = lang === 'ar'
                        ? person.name_arabic?.trim() || person.name_english
                        : person.name_english?.trim() || person.name_arabic || '';

                    return (
                        <button
                            key={person.id}
                            type="button"
                            onClick={() => onPersonSelect(person)}
                            title={displayName}
                            className={variant === 'grid'
                                ? 'flex h-[160px] flex-col items-center justify-center gap-3 rounded-xl border border-gray-200 bg-white p-3 text-center shadow-sm hover:border-blue-400 hover:shadow-md dark:border-gray-700 dark:bg-gray-800'
                                : 'flex h-12 min-w-0 items-center gap-3 rounded-lg px-2 text-left text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700'}
                        >
                            <PersonAvatar
                                systemId={person.id}
                                name={displayName}
                                hasThumbnail={person.has_thumbnail}
                                thumbnailVersion={person.thumbnail_version}
                                size={variant === 'grid' ? 'xl' : 'sm'}
                            />
                            <span className={variant === 'grid'
                                ? 'w-full truncate text-sm font-medium text-gray-800 dark:text-gray-100'
                                : 'truncate text-sm'}
                            >
                                {displayName}
                            </span>
                        </button>
                    );
                })}
            </div>
        );
    }

    const showLoading = isLoading || isFetchingNextPage;
    const contentHeight = Math.max(viewport.height, rowCount * rowHeight + (isFetchingNextPage ? 48 : 0));
    const errorMessage = error instanceof Error ? error.message : null;

    return (
        <div className={variant === 'dropdown' ? 'flex h-72 flex-col' : 'flex h-full min-h-[360px] flex-col'}>
            <div className={`shrink-0 ${variant === 'grid' ? 'mb-4 px-2' : 'px-2 pb-2'}`}>
                <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={t('searchPeoplePlaceholder')}
                    aria-label={t('searchPeoplePlaceholder')}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                />
            </div>
            <div
                ref={scrollRef}
                onScroll={(event) => {
                    const element = event.currentTarget;
                    setViewport((current) => ({ ...current, scrollTop: element.scrollTop }));
                }}
                aria-busy={showLoading}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
            >
                {isLoading ? (
                    <div className="flex h-full items-center justify-center">
                        <Spinner size="sm" label={t('loading')} />
                    </div>
                ) : errorMessage ? (
                    <p role="alert" className="p-4 text-sm text-red-600 dark:text-red-400">
                        {errorMessage}
                    </p>
                ) : people.length === 0 && !hasNextPage ? (
                    <p className="p-4 text-sm text-gray-500 dark:text-gray-400">
                        {debouncedSearch ? t('noPeopleMatch') : t('noPeopleWithThumbnails')}
                    </p>
                ) : (
                    <div className="relative" style={{ height: contentHeight }}>
                        {rows}
                        {isFetchingNextPage && (
                            <div className="absolute inset-x-0 bottom-2 flex justify-center">
                                <Spinner size="xs" label={t('loading')} />
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
