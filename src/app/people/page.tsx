"use client";

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PeopleBrowser } from '../components/PeopleBrowser';
import { PageSpinner } from '../components/Spinner';
import { useUser } from '../context/UserContext';
import { useTranslations } from '../hooks/useTranslations';
import type { Person } from '../../hooks/usePersons';

export default function PeoplePage() {
    const router = useRouter();
    const { user, isAuthenticated, isLoading, currentLang } = useUser();
    const t = useTranslations(currentLang);

    useEffect(() => {
        if (!isLoading && !isAuthenticated) {
            router.replace('/login?redirect=%2Fpeople');
        }
    }, [isAuthenticated, isLoading, router]);

    const openPerson = (person: Person) => {
        const nameEnglish = person.name_english?.trim() || '';
        const nameArabic = person.name_arabic?.trim() || '';
        const personName = nameEnglish || nameArabic;
        const params = new URLSearchParams();
        if (nameEnglish) params.set('personEnglish', nameEnglish);
        if (nameArabic) params.set('personArabic', nameArabic);
        router.push(`/people/${encodeURIComponent(personName)}?${params.toString()}`);
    };

    if (isLoading || !user || !isAuthenticated) return <PageSpinner />;

    return (
        <div className="flex h-screen flex-col bg-gray-50 text-gray-900 dark:bg-[#1f1f1f] dark:text-gray-100">
            <header className="flex items-center gap-4 border-b border-gray-200 px-4 py-4 dark:border-gray-700 sm:px-8">
                <button
                    type="button"
                    onClick={() => router.push('/')}
                    className="rounded-md px-3 py-2 text-sm text-blue-600 hover:bg-gray-100 dark:text-blue-400 dark:hover:bg-gray-800"
                >
                    {t('recentlyAdded')}
                </button>
                <h1 className="text-xl font-semibold">{t('people')}</h1>
            </header>
            <main className="min-h-0 flex-1 p-4 sm:p-8">
                <PeopleBrowser
                    variant="grid"
                    lang={currentLang}
                    t={t}
                    onPersonSelect={openPerson}
                />
            </main>
        </div>
    );
}
