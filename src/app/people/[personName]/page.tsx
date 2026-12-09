import React, { Suspense } from 'react';
import { MainDashboard } from '../../components/MainDashboard';
import { PageSpinner } from '../../components/Spinner';

export default async function PersonDocumentsPage({
    params,
}: {
    params: Promise<{ personName: string }>;
}) {
    const { personName } = await params;

    return (
        <Suspense fallback={<PageSpinner />}>
            <MainDashboard key={personName} initialSection="recent" />
        </Suspense>
    );
}
