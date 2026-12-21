import React, { useMemo } from 'react';
import { DocumentItem } from './DocumentItem';
import { DocumentItemSkeleton } from './DocumentItemSkeleton';
import { DocumentCollage } from './DocumentCollage';
import { useDocumentTagsBatch } from '../../hooks/useDocumentTagsBatch';
import { useDocumentGroups } from '../../hooks/useDocumentGroups';
import { getRecentGridStyle } from '../../lib/recentZoom';

import { DocumentListProps } from '../../interfaces/PropsInterfaces';

export const DocumentList: React.FC<DocumentListProps> = ({
  documents,
  onDocumentClick,
  apiURL,
  onTagSelect,
  isLoading,
  processingDocs,
  enableCollage = false,
  showFavoriteButton = true,
  gridZoom,
  viewMode = 'grid',

  lang,
  t
}) => {
  const docIds = documents.map((doc) => doc.doc_id);
  const { data: tagsMap = {}, isLoading: isTagsBatchLoading } = useDocumentTagsBatch({
    docIds,
    lang,
    enabled: !isLoading,
  });

  // Group documents by name to detect collages
  const { groups, isGrouped } = useDocumentGroups(documents);

  // Get unique groups to render (each group rendered once as either collage or item)
  const uniqueGroups = useMemo(() => {
    const seen = new Set<string>();
    const result: Array<{ docname: string; docs: typeof documents }> = [];
    
    for (const [docname, docs] of groups) {
      if (!seen.has(docname)) {
        seen.add(docname);
        result.push({ docname, docs });
      }
    }
    
    return result;
  }, [groups]);

  if (viewMode === 'list') {
    return (
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <div className="hidden grid-cols-[minmax(0,2fr)_90px_92px_36px] items-center gap-3 border-b border-gray-200 bg-gray-50 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:border-gray-700 dark:bg-gray-900/30 dark:text-gray-400 sm:grid lg:grid-cols-[minmax(0,2fr)_90px_92px_minmax(150px,1fr)_36px]">
          <span>{t('name')}</span>
          <span>{t('type')}</span>
          <span>{t('date')}</span>
          <span className="hidden lg:block">{t('tags')}</span>
        </div>
        {isLoading
          ? Array.from({ length: 10 }).map((_, index) => <DocumentItemSkeleton key={index} variant="list" />)
          : documents.map((doc) => (
            <DocumentItem
              key={doc.doc_id}
              doc={doc}
              onDocumentClick={onDocumentClick}
              apiURL={apiURL}
              onTagSelect={onTagSelect}
              isProcessing={processingDocs.includes(doc.doc_id)}
              itemTags={tagsMap[String(doc.doc_id)] || []}
              isTagsLoading={isTagsBatchLoading}
              showFavoriteButton={showFavoriteButton}
              variant="list"
              lang={lang}
              t={t}
            />
          ))}
      </div>
    );
  }

  return (
    <div
      className={gridZoom === undefined
        ? `grid gap-x-4 ${viewMode === 'compact'
          ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-y-5'
          : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-y-8'}`
        : `recent-document-grid grid gap-x-4 ${viewMode === 'compact' ? 'gap-y-5' : 'gap-y-8'}`}
      style={gridZoom === undefined ? undefined : getRecentGridStyle(gridZoom, viewMode)}
    >
      {isLoading
        ? Array.from({ length: 10 }).map((_, index) => <DocumentItemSkeleton key={index} />)
        : enableCollage ? uniqueGroups.map((group) => {
            // If multiple documents with same name, render collage where enabled.
            if (isGrouped(group.docname)) {
              return (
                <DocumentCollage
                  key={`collage-${group.docname}`}
                  documents={group.docs}
                  onCollageClick={onDocumentClick}
                  apiURL={apiURL}
                  lang={lang}
                />
              );
            }

            // Otherwise render single document normally
            const doc = group.docs[0];
            return (
              <DocumentItem
                key={doc.doc_id}
                doc={doc}
                onDocumentClick={onDocumentClick}
                apiURL={apiURL}
                onTagSelect={onTagSelect}
                isProcessing={processingDocs.includes(doc.doc_id)}
                itemTags={tagsMap[String(doc.doc_id)] || []}
                isTagsLoading={isTagsBatchLoading}
                showFavoriteButton={showFavoriteButton}
                variant={viewMode}
                lang={lang}
                t={t}
              />
            );
          }) : documents.map((doc) => (
            <DocumentItem
              key={doc.doc_id}
              doc={doc}
              onDocumentClick={onDocumentClick}
              apiURL={apiURL}
              onTagSelect={onTagSelect}
              isProcessing={processingDocs.includes(doc.doc_id)}
              itemTags={tagsMap[String(doc.doc_id)] || []}
              isTagsLoading={isTagsBatchLoading}
              showFavoriteButton={showFavoriteButton}
              variant={viewMode}
              lang={lang}
              t={t}
            />
          ))}
    </div>
  );
};
