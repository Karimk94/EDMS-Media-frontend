import React from 'react';

interface DocumentItemSkeletonProps {
  variant?: 'grid' | 'compact' | 'list';
}

export const DocumentItemSkeleton: React.FC<DocumentItemSkeletonProps> = ({ variant = 'grid' }) => (
  variant === 'list' ? (
    <div className="flex items-center gap-3 border-b border-gray-200 bg-white px-3 py-2.5 dark:border-gray-700 dark:bg-gray-800">
      <div className="h-14 w-24 shrink-0 animate-pulse rounded-md bg-gray-300 dark:bg-gray-700" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="h-4 w-2/3 animate-pulse rounded bg-gray-300 dark:bg-gray-700" />
        <div className="h-3 w-1/3 animate-pulse rounded bg-gray-300 dark:bg-gray-700" />
      </div>
    </div>
  ) : (
    <div className="flex flex-col">
      <div className="relative aspect-w-16 aspect-h-9 mb-2">
        <div className="w-full h-full object-cover rounded-lg bg-gray-300 animate-pulse" />
      </div>
      <div className="flex flex-col">
        <div className="h-4 bg-gray-300 rounded w-3/4 mb-2 animate-pulse" />
        <div className="h-3 bg-gray-300 rounded w-1/2 animate-pulse" />
      </div>
    </div>
  )
);