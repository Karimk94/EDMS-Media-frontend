import React, { useEffect, useRef, useState } from 'react';
import { useDocumentMutations } from '../../hooks/useDocumentMutations';
import { useToast } from '../context/ToastContext';
import { DocumentItemProps } from '../../interfaces/PropsInterfaces';
import Image from 'next/image';
import { Spinner } from './Spinner';
import { withBasePath } from '../../lib/basePath';

export const DocumentItem: React.FC<DocumentItemProps> = ({
  doc,
  onDocumentClick,
  apiURL,
  onTagSelect,
  isProcessing,
  itemTags = [],
  isTagsLoading = false,
  showFavoriteButton = true,
  thumbnailRefreshKey = 0,
  variant = 'grid',
  lang,
  t
}) => {
  const [isPopupVisible, setIsPopupVisible] = useState(false);
  const [imageError, setImageError] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const { toggleFavorite } = useDocumentMutations();
  const [isFavorite, setIsFavorite] = useState(doc.is_favorite);

  const { showToast } = useToast();

  useEffect(() => {
    setIsFavorite(doc.is_favorite);
  }, [doc.is_favorite]);

  // Reset imageError when thumbnailRefreshKey changes so the thumbnail
  // is retried after processing completes (cache-bust).
  useEffect(() => {
    if (thumbnailRefreshKey > 0) {
      setImageError(false);
    }
  }, [thumbnailRefreshKey]);

  const handleFavoriteClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const newFavoriteStatus = !isFavorite;
    // Optimistic update locally
    setIsFavorite(newFavoriteStatus);

    try {
      await toggleFavorite({ docId: doc.doc_id, isFavorite: newFavoriteStatus });

      if (newFavoriteStatus) {
        showToast(t('AddedToFavorites'), 'success');
      } else {
        showToast(t('RemovedFromFavorites'), 'info');
      }
    } catch (error) {
      setIsFavorite(!newFavoriteStatus); // Revert on error
      showToast(t('FailedToUpdateFavoriteStatus'), 'error');
    }
  };

  const MAX_VISIBLE_TAGS = 3;
  const hasOverflow = itemTags.length > MAX_VISIBLE_TAGS;

  const visibleTags = hasOverflow
    ? itemTags.slice(0, MAX_VISIBLE_TAGS)
    : itemTags;

  const hiddenCount = itemTags.length - visibleTags.length;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        popupRef.current && !popupRef.current.contains(event.target as Node) &&
        buttonRef.current && !buttonRef.current.contains(event.target as Node)
      ) {
        setIsPopupVisible(false);
      }
    };

    if (isPopupVisible) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isPopupVisible]);

  const handleMouseLeave = () => {
    hoverTimeoutRef.current = setTimeout(() => {
      setIsPopupVisible(false);
    }, 300);
  };

  const handleMouseEnter = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
  };

  const handleTagClick = (e: React.MouseEvent, tag: string) => {
    e.stopPropagation();
    onTagSelect(tag);
  };

  const formatDateOnly = (dateTimeString: string): string => {
    if (!dateTimeString || dateTimeString === "N/A") {
      return "N/A";
    }
    try {
      const date = new Date(dateTimeString);
      if (isNaN(date.getTime())) {
        return dateTimeString.split(' ')[0];
      }
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const year = date.getFullYear();
      return `${day}/${month}/${year}`;
    } catch (e) {
      console.warn("Could not format date string:", dateTimeString, e);
      return dateTimeString.split(' ')[0];
    }
  };

  const getFileTypeIcon = () => {
    switch (doc.media_type) {
      case 'pdf':
        return withBasePath('/file-pdf.svg');
      case 'excel':
        return withBasePath('/file-excel.svg');
      case 'powerpoint':
        return withBasePath('/file-powerpoint.svg');
      case 'word':
        return withBasePath('/file-word.svg');
      case 'zip':
        return withBasePath('/file-zip.svg');
      case 'text':
        return withBasePath('/file-document.svg');
      case 'audio':
        return withBasePath('/file-audio.svg');
      case 'cad':
        return withBasePath('/file-cad.svg');
      case 'code':
        return withBasePath('/file-code.svg');
      case 'email':
        return withBasePath('/file-email.svg');
      case 'font':
        return withBasePath('/file-font.svg');
      case 'database':
        return withBasePath('/file-database.svg');
      case 'vector':
        return withBasePath('/file-vector.svg');
      case 'archive':
        return withBasePath('/file-archive.svg');
      case 'executable':
        return withBasePath('/file-executable.svg');
      case 'disc':
        return withBasePath('/file-disc.svg');
      case 'visio':
        return withBasePath('/file-visio.svg');
      case 'onenote':
        return withBasePath('/file-onenote.svg');
      default:
        return null;
    }
  };

  const displayDate = formatDateOnly(doc.date);
  // Construct thumbnail URL with fallback to on-demand cache path
  // The backend generates thumbnails on-demand when accessing /cache/{doc_id}.jpg
  const thumbnailUrl = doc.thumbnail_url && doc.thumbnail_url.trim() 
    ? (doc.thumbnail_url.startsWith('http') ? doc.thumbnail_url : `${apiURL}/${doc.thumbnail_url.replace(/^\/+/, '')}`)
    : `${apiURL}/cache/${doc.doc_id}.jpg`;
  // Append cache-busting query param so the browser re-requests the thumbnail
  // after processing completes (thumbnailRefreshKey).
  const finalThumbnailUrl = thumbnailRefreshKey > 0 ? `${thumbnailUrl}?v=${thumbnailRefreshKey}` : thumbnailUrl;
  const cleanDocName = doc.docname ? doc.docname.replace(/\.[^/.]+$/, "") : "";
  const typeIcon = getFileTypeIcon();

  if (variant === 'list') {
    const compactTags = itemTags.slice(0, 2);
    return (
      <div
        onClick={() => onDocumentClick(doc)}
        className="group relative grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-gray-200 bg-white px-3 py-2.5 transition last:border-b-0 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700/60 sm:grid-cols-[minmax(0,2fr)_90px_92px_36px] lg:grid-cols-[minmax(0,2fr)_90px_92px_minmax(150px,1fr)_36px]"
      >
        {isProcessing && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded-md bg-black/40">
            <Spinner size="sm" />
          </div>
        )}

        <div className="flex min-w-0 items-center gap-3">
          <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-md bg-gray-100 dark:bg-gray-700">
            {thumbnailUrl && !imageError ? (
              <Image
                src={finalThumbnailUrl}
                alt="Thumbnail"
                fill
                sizes="96px"
                className="object-cover"
                onError={() => setImageError(true)}
                draggable={false}
                unoptimized={true}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Image
                  src={typeIcon || withBasePath('/file.svg')}
                  alt="File Type"
                  width={32}
                  height={32}
                  className="opacity-40 dark:opacity-60"
                />
              </div>
            )}
            {doc.media_type === 'video' && !imageError && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                <Image src={withBasePath('/play-icon.svg')} alt="Play Video" width={24} height={24} className="opacity-80" />
              </div>
            )}
          </div>

          <div className="min-w-0">
            <h3
              className="truncate text-sm font-semibold text-gray-900 transition group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-300"
              title={cleanDocName}
            >
              {cleanDocName || "No title available."}
            </h3>
            {doc.event_name && (
              <div className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400">
                <Image src={withBasePath('/folder.svg')} alt="" width={11} height={11} className="opacity-60 dark:opacity-80" />
                <span className="truncate font-medium" title={doc.event_name}>{doc.event_name}</span>
              </div>
            )}
            <div className="mt-1 flex min-w-0 items-center gap-2 text-[11px] text-gray-500 dark:text-gray-400 sm:hidden">
              <span className="uppercase">{doc.media_type}</span>
              <span>{displayDate}</span>
            </div>
            <div className="mt-1 flex min-w-0 flex-wrap gap-1 lg:hidden">
              {isTagsLoading ? (
                <span className="h-4 w-12 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
              ) : compactTags.map((tag, index) => (
                <button
                  key={index}
                  onClick={(event) => handleTagClick(event, tag.text)}
                  className="max-w-28 truncate rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-medium text-gray-700 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
                  title={tag.text}
                >
                  {tag.text}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="hidden min-w-0 text-xs font-medium uppercase text-gray-500 dark:text-gray-400 sm:block">
          {doc.media_type}
        </div>
        <div className="hidden text-xs text-gray-500 dark:text-gray-400 sm:block">
          {displayDate}
        </div>
        <div className="relative hidden min-w-0 flex-nowrap items-center gap-1 overflow-hidden lg:flex">
          {isTagsLoading ? (
            <>
              <span className="h-5 w-12 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
              <span className="h-5 w-16 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
            </>
          ) : (
            visibleTags.map((tag, index) => (
              <button
                key={index}
                onClick={(event) => handleTagClick(event, tag.text)}
                className="min-w-0 truncate rounded bg-gray-200 px-1.5 py-0.5 text-[11px] font-medium text-gray-700 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
                title={tag.text}
              >
                {tag.text}
              </button>
            ))
          )}
        </div>
        <div className="flex justify-end">
          {showFavoriteButton && (
            <button
              onClick={handleFavoriteClick}
              className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-yellow-500 dark:hover:bg-gray-600"
              aria-label={t('favorites')}
            >
              <Image src={withBasePath(isFavorite ? "/icons/star-filled.svg" : "/icons/star-outline.svg")} alt="" width={20} height={20} />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={() => onDocumentClick(doc)}
      className={`cursor-pointer group flex flex-col relative ${variant === 'compact' ? 'text-sm' : ''}`}
    >
      {isProcessing && (
        <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center rounded-lg z-10">
          <Spinner size="sm" />
        </div>
      )}
      <div className={`relative aspect-w-16 aspect-h-9 ${variant === 'compact' ? 'mb-1.5' : 'mb-2'}`}>
        {thumbnailUrl && !imageError ? (
          <Image
            src={finalThumbnailUrl}
            alt="Thumbnail"
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover rounded-lg bg-gray-200 dark:bg-gray-800 transition"
            onError={() => setImageError(true)}
            draggable={false}
            unoptimized={true}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
            <Image
              src={typeIcon || withBasePath('/file.svg')}
              alt="File Type"
              width={64}
              height={64}
              className="opacity-40 dark:opacity-60"
            />
          </div>
        )}

        {doc.media_type === 'video' && !imageError && (
          <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-20 group-hover:bg-opacity-40 transition rounded-lg">
            <Image src={withBasePath('/play-icon.svg')} alt="Play Video" width={48} height={48} className="opacity-80 group-hover:opacity-100 transition-transform group-hover:scale-110" />
          </div>
        )}

        {typeIcon && !imageError && (
          <div className="pointer-events-none z-10">
            <Image src={typeIcon} alt={`${doc.media_type} Icon`} width={32} height={32} className="absolute bottom-2 right-2 drop-shadow-md" />
          </div>
        )}

        {showFavoriteButton && (
          <button
            onClick={handleFavoriteClick}
            className={`absolute top-2 left-2 z-20 flex items-center justify-center rounded-full bg-black bg-opacity-30 text-white hover:text-yellow-400 ${variant === 'compact' ? 'h-7 w-7' : 'h-8 w-8'}`}
          >
            <Image src={withBasePath(isFavorite ? "/icons/star-filled.svg" : "/icons/star-outline.svg")} alt="" width={variant === 'compact' ? 20 : 24} height={variant === 'compact' ? 20 : 24} />
          </button>
        )}
      </div>

      <div className="flex flex-col flex-grow">
        <h3 className={`font-bold text-gray-900 dark:text-white truncate group-hover:text-gray-600 dark:group-hover:text-gray-400 transition ${variant === 'compact' ? 'text-sm' : 'text-base'}`} title={cleanDocName}>{cleanDocName || "No title available."}</h3>
        
        {/* Display event/folder name if document was found via event search */}
        {doc.event_name && (
          <div className="flex items-center gap-1 mt-0.5">
            <Image src={withBasePath('/folder.svg')} alt="" width={12} height={12} className="opacity-60 dark:opacity-80" />
            <p className="text-xs text-indigo-600 dark:text-indigo-400 truncate font-medium" title={doc.event_name}>
              {doc.event_name}
            </p>
          </div>
        )}
        
        <p className={`${variant === 'compact' ? 'text-[11px]' : 'text-xs'} text-gray-500 dark:text-gray-400`}>{displayDate}</p>
        <div className={`relative mt-auto h-5 ${variant === 'compact' ? 'mb-0 pt-0.5' : 'mb-1 pt-1'}`}>
          {isTagsLoading ? (
            <div className="flex flex-wrap gap-1">
              <div className="h-5 bg-gray-300 dark:bg-gray-700 rounded w-12"></div>
              <div className="h-5 bg-gray-300 dark:bg-gray-700 rounded w-16"></div>
            </div>
          ) : (
            itemTags.length > 0 && (
              <>
                <div className="flex flex-nowrap items-center gap-1 overflow-hidden">
                  {visibleTags.map((tag, index) => (
                    <button
                      key={index}
                      onClick={(e) => handleTagClick(e, tag.text)}
                      className="truncate min-w-0 bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-200 text-xs font-medium px-2 py-0.5 rounded-md hover:bg-gray-300 dark:hover:bg-gray-600"
                      title={tag.text}
                    >
                      {tag.text}
                    </button>
                  ))}
                  {hasOverflow && (
                    <button
                      ref={buttonRef}
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsPopupVisible(prev => !prev);
                      }}
                      className="flex-shrink-0 bg-gray-300 text-gray-800 dark:bg-gray-600 dark:text-gray-200 text-xs font-medium px-2 py-0.5 rounded-md hover:bg-gray-400 dark:hover:bg-gray-500 transition-colors"
                    >
                      +{hiddenCount}
                    </button>
                  )}
                </div>
                {isPopupVisible && hasOverflow && (
                  <div
                    ref={popupRef}
                    onMouseEnter={handleMouseEnter}
                    onMouseLeave={handleMouseLeave}
                    className="absolute bottom-full left-0 mb-2 w-auto min-w-[150px] max-w-xs bg-white dark:bg-gray-800 rounded-md shadow-lg p-2 z-10 border border-gray-100 dark:border-gray-700"
                  >
                    <div className="flex flex-wrap gap-1">
                      {itemTags.map((tagObject, index) => (
                        <button key={index} onClick={(e) => handleTagClick(e, tagObject.text)} className="bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-200 text-xs font-medium px-2 py-0.5 rounded-md hover:bg-gray-300 dark:hover:bg-gray-600">
                          {tagObject.text}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
};
