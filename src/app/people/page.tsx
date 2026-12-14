"use client";

import React, { Suspense } from 'react';
import { MainDashboard } from '../components/MainDashboard';
import { PageSpinner } from '../components/Spinner';

export default function PeoplePage() {
    return (
        <Suspense fallback={<PageSpinner />}>
            <MainDashboard initialSection="people" />
        </Suspense>
    );
}
