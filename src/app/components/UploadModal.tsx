import React, { useState, useRef, useEffect } from 'react';
import { UploadFileItem } from './UploadFileItem';
import ExifReader from 'exifreader';
import { UploadStatus, UploadableFile } from '../../interfaces';
import { useToast } from '../context/ToastContext';
import { useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import { LoadingButton } from './LoadingButton';
import { UploadModalProps } from '../../interfaces/PropsInterfaces';
import { withBasePath } from '../../lib/basePath';

const MAX_RETRIES_PER_FILE = 3; // Max attempts per file before moving to end of queue

const generateIdempotencyKey = (): string =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;

const formatDateTimeForAPI = (date: Date | null): string | null => {
  if (!date) return null;
  const pad = (num: number) => num.toString().padStart(2, '0');
  if (isNaN(date.getTime())) return null;
  try {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  } catch (e) {
    console.error("Error formatting date:", e, date);
    return null;
  }
};

const parseDateFromFilename = (filename: string): { date: Date | null, source: 'filename_full' | 'filename_partial' | null } => {
  let match;

  match = filename.match(/(\d{4})(\d{2})(\d{2})/);
  if (match) {
    const date = new Date(parseInt(match[1]), parseInt(match[2]) - 1, parseInt(match[3]));
    if (!isNaN(date.getTime()) && date.getFullYear() === parseInt(match[1])) {
      return { date, source: 'filename_full' };
    }
  }

  match = filename.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const date = new Date(parseInt(match[1]), parseInt(match[2]) - 1, parseInt(match[3]));
    if (!isNaN(date.getTime()) && date.getFullYear() === parseInt(match[1])) {
      return { date, source: 'filename_full' };
    }
  }

  match = filename.match(/(\d{2})-(\d{2})-(\d{4})/);
  if (match) {
    const date = new Date(parseInt(match[3]), parseInt(match[2]) - 1, parseInt(match[1]));
    if (!isNaN(date.getTime()) && date.getFullYear() === parseInt(match[3])) {
      return { date, source: 'filename_full' };
    }
  }

  match = filename.match(/\b(19[5-9]\d|20[0-3]\d)\b/);
  if (match) {
    const date = new Date(parseInt(match[1]), 0, 1);
    if (!isNaN(date.getTime())) {
      return { date, source: 'filename_partial' };
    }
  }

  return { date: null, source: null };
};

const removeExtension = (filename: string) => {
  return filename.replace(/\.[^/.]+$/, "");
};

export const UploadModal: React.FC<UploadModalProps> = ({ onClose, apiURL, theme, t, onUploadSuccess }) => {
  const [files, setFiles] = useState<UploadableFile[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileIdCounter = useRef(0);
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  // Ref so the upload loop can always read the latest files state
  const filesRef = useRef<UploadableFile[]>([]);
  filesRef.current = files;

  // A ref to signal the running queue to skip the current file
  const skipCurrentRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const extractExifDate = async (file: File): Promise<Date | null> => {
    try {
      const tags = await ExifReader.load(file);
      const dateTimeOriginal = tags['Creation Time']?.value ?? tags['CreateDate']?.value;

      if (dateTimeOriginal) {
        const parsedDate = new Date(dateTimeOriginal);

        if (!isNaN(parsedDate.getTime())) {
          return parsedDate;
        }
      }
    } catch (error) {
      console.warn(`Could not read EXIF data for ${file.name}:`, error);
    }
    return null;
  };

  const processFilesIntoUploadable = async (fileArray: File[]): Promise<UploadableFile[]> => {
    const newUploadPromises = fileArray.map(async (file) => {
      let finalDate: Date | null = null;
      let dateSource: UploadableFile['dateSource'] = undefined;

      const exifDate = await extractExifDate(file);

      if (exifDate) {
        finalDate = exifDate;
        dateSource = 'exif';
      } else {
        const { date: filenameDate, source: filenameSource } = parseDateFromFilename(file.name);
        if (filenameDate && filenameSource) {
          finalDate = filenameDate;
          dateSource = filenameSource;
        } else if (file.lastModified) {
          finalDate = new Date(file.lastModified);
          dateSource = 'file';
        }
      }

      return {
        id: `file-${fileIdCounter.current++}`,
        file,
        status: 'pending',
        progress: 0,
        retryCount: 0,
        idempotencyKey: generateIdempotencyKey(),
        editedFileName: removeExtension(file.name),
        editedDateTaken: finalDate,
        dateSource: dateSource
      } as UploadableFile;
    });

    return Promise.all(newUploadPromises);
  };

  const handleFiles = async (selectedFiles: FileList | null) => {
    if (!selectedFiles) return;
    const newUploads = await processFilesIntoUploadable(Array.from(selectedFiles));
    setFiles(prev => [...prev, ...newUploads]);
  };

  const handleFolderSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (!selectedFiles) return;
    // webkitdirectory gives us all files recursively — filter out any empty entries
    const fileArray = Array.from(selectedFiles).filter(f => f.size > 0 || f.name !== '');
    const newUploads = await processFilesIntoUploadable(fileArray);
    setFiles(prev => [...prev, ...newUploads]);
    // Reset input so same folder can be re-selected if needed
    e.target.value = '';
  };

  const onDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(false);
    handleFiles(event.dataTransfer.files);
  };

  const onDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(true);
  };

  const onDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(false);
  };

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const updateFileStatus = (id: string, status: UploadStatus, updates: Partial<UploadableFile> = {}) => {
    setFiles(prev => prev.map(f => f.id === id ? { ...f, status, ...updates } : f));
  };

  const handleUpdateFileName = (id: string, newName: string) => {
    setFiles(prev => prev.map(f => f.id === id ? { ...f, editedFileName: newName } : f));
  };

  const handleUpdateDateTaken = (id: string, newDate: Date | null) => {
    setFiles(prev => prev.map(f => f.id === id ? { ...f, editedDateTaken: newDate, dateSource: undefined } : f));
  };

  /**
   * Move a file to the end of the queue and reset it to pending so it will
   * be retried in the next natural turn of the sequential loop.
   */
  const handleSkipToEnd = (id: string) => {
    setFiles(prev => {
      const idx = prev.findIndex(f => f.id === id);
      if (idx === -1) return prev;
      const item = { ...prev[idx], status: 'pending' as UploadStatus, progress: 0, error: undefined };
      const rest = prev.filter((_, i) => i !== idx);
      return [...rest, item];
    });
    // If this file is currently uploading, abort it
    if (skipCurrentRef.current) {
      skipCurrentRef.current();
    }
  };

  /**
   * Upload a single file via XHR. Returns a promise that resolves with
   * success/failure info and supports external abort via the passed signal resolver.
   */
  const uploadOneFile = (
    uploadableFile: UploadableFile,
    onSkipSignal: (abortFn: () => void) => void,
  ): Promise<{ success: boolean; docnumber?: number; error?: string; skipped?: boolean }> => {
    return new Promise((resolve) => {
      const { file, editedFileName, editedDateTaken, idempotencyKey } = uploadableFile;

      const formData = new FormData();
      formData.append('file', file);
      formData.append('docname', (editedFileName && editedFileName.trim()) ? editedFileName.trim() : removeExtension(file.name));
      formData.append('abstract', ``);

      const formattedDate = formatDateTimeForAPI(editedDateTaken);
      if (formattedDate) {
        formData.append('date_taken', formattedDate);
      }

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${apiURL}/upload_document`, true);
      xhr.withCredentials = true;

      // Send a stable idempotency key so the backend can deduplicate retries.
      // The same key is reused across all retry attempts for this file.
      if (idempotencyKey) {
        xhr.setRequestHeader('Idempotency-Key', idempotencyKey);
      }

      // Expose an abort function so external "skip" can cancel this XHR and
      // also notify the backend to release the idempotency lock.
      onSkipSignal(() => {
        xhr.abort();
        // Tell backend to release the idempotency lock so the next retry works
        if (idempotencyKey) {
          fetch(`${apiURL}/upload_document/cancel`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idempotency_key: idempotencyKey }),
          }).catch(() => {}); // best-effort
        }
        resolve({ success: false, skipped: true });
      });

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const percentComplete = Math.round((event.loaded / event.total) * 100);
          updateFileStatus(uploadableFile.id, 'uploading', { progress: percentComplete });
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const response = JSON.parse(xhr.responseText);
            if (response.success) {
              resolve({ success: true, docnumber: response.docnumber });
            } else {
              resolve({ success: false, error: response.error || t('uploadFailed') });
            }
          } catch (e) {
            resolve({ success: false, error: t('failedToParseServerResponse') });
          }
        } else {
          let errorMsg = `${t('serverError')} ${xhr.status}`;
          try {
            const response = JSON.parse(xhr.responseText);
            errorMsg = response.error || errorMsg;
          } catch (e) {}
          resolve({ success: false, error: errorMsg });
        }
      };

      xhr.onerror = () => resolve({ success: false, error: t('networkErrorDuringUpload') });
      xhr.ontimeout = () => resolve({ success: false, error: t('uploadTimedOut') });
      xhr.onabort = () => resolve({ success: false, skipped: true });

      xhr.send(formData);
    });
  };

  const handleUpload = async () => {
    setIsUploading(true);
    let successCount = 0;
    let errorCount = 0;
    const successfulDocnumbers: number[] = [];

    // We process the queue sequentially. Whenever a file fails we increment its
    // retryCount. If retryCount < MAX_RETRIES_PER_FILE we move it to the end and
    // keep going. Once retryCount reaches the limit the file stays as 'error'.
    const processedIds = new Set<string>();

    // Keep looping while there are still pending files that haven't been permanently failed
    while (true) {
      // Always read from the ref for the latest state
      const currentFiles = filesRef.current;

      // Find the next pending file that hasn't been permanently failed
      const next = currentFiles.find(f => f.status === 'pending');
      if (!next) break;

      // Mark as uploading
      updateFileStatus(next.id, 'uploading', { progress: 0 });

      // Register skip signal
      let skipped = false;
      const result = await uploadOneFile(next, (abortFn) => {
        skipCurrentRef.current = () => {
          skipped = true;
          abortFn();
        };
      });
      skipCurrentRef.current = null;

      if (result.skipped) {
        // The user pressed Skip — file was already moved to end by handleSkipToEnd
        // Just reset status to pending if it somehow isn't already
        setFiles(prev => prev.map(f => f.id === next.id ? { ...f, status: 'pending', progress: 0 } : f));
        continue;
      }

      if (result.success) {
        updateFileStatus(next.id, 'success', { progress: 100, docnumber: result.docnumber });
        if (result.docnumber != null) successfulDocnumbers.push(result.docnumber);
        successCount++;
      } else {
        const newRetryCount = (next.retryCount ?? 0) + 1;

        if (newRetryCount >= MAX_RETRIES_PER_FILE) {
          // Exhausted all retries — permanently mark as error
          updateFileStatus(next.id, 'error', { error: result.error, retryCount: newRetryCount });
          errorCount++;
        } else {
          // Still has retries left — move to end of queue as pending
          setFiles(prev => {
            const idx = prev.findIndex(f => f.id === next.id);
            if (idx === -1) return prev;
            const updatedItem: UploadableFile = {
              ...prev[idx],
              status: 'pending',
              progress: 0,
              error: result.error,
              retryCount: newRetryCount,
            };
            const rest = prev.filter((_, i) => i !== idx);
            return [...rest, updatedItem];
          });
          // Small delay before re-queuing
          await new Promise(res => setTimeout(res, 1000));
        }
      }
    }

    setIsUploading(false);

    if (errorCount === 0 && successCount > 0) {
      showToast(`${t('SuccessfullyUploaded')} ${successCount} ${t('file(s)')}`, 'success');
      queryClient.invalidateQueries({ queryKey: ['folders'] });
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      if (onUploadSuccess && successfulDocnumbers.length > 0) {
        onUploadSuccess(successfulDocnumbers);
      }
    } else if (errorCount > 0 && successCount > 0) {
      showToast(`${t('uploadCompletedWith')} ${errorCount} ${t('error(s)')} `, 'warning');
      queryClient.invalidateQueries({ queryKey: ['folders'] });
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      if (onUploadSuccess && successfulDocnumbers.length > 0) {
        onUploadSuccess(successfulDocnumbers);
      }
    } else if (errorCount > 0 && successCount === 0) {
      showToast(t('AllUploadsFailed'), 'error');
    }
  };

  const pendingFilesCount = files.filter(f => f.status === 'pending').length;
  const successfulUploadsCount = files.filter(f => f.status === 'success' && f.docnumber != null).length;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-90 z-[60] flex flex-col p-4 md:p-8" role="dialog" aria-modal="true" aria-label={t('uploadDocument')}>
      <div className="flex-shrink-0 flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-white">{t('uploadDocuments')}</h2>
        <button onClick={onClose} disabled={isUploading} className="text-gray-400 hover:text-white text-3xl disabled:opacity-50">&times;</button>
      </div>

      <div className="flex-1 flex flex-col md:flex-row gap-4 md:gap-8 overflow-hidden">
        <div className="w-full md:w-1/3 flex flex-col">
          <div
            onDrop={onDrop}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            className={`flex-1 border-2 border-dashed rounded-xl flex flex-col justify-center items-center p-4 md:p-8 text-center transition-colors min-h-[150px] ${isDragOver ? 'border-red-500 bg-[#222]' : 'border-gray-600'}`}>
            <Image src={withBasePath('/upload.svg')} alt="Upload Icon" width={40} height={40} className="text-gray-400 mb-2 invert" />
            <p className="mt-2 text-lg text-gray-300">{t('dragAndDrop')}</p>
            <p className="text-sm text-gray-500">{t('or')}</p>

            {/* Browse individual files */}
            <label htmlFor="file-upload" className="mt-2 cursor-pointer px-4 py-2 bg-gray-700 text-white text-sm font-medium rounded-md hover:bg-gray-600 transition">
              {t('browseFiles')}
            </label>
            <input id="file-upload" type="file" multiple className="hidden" onChange={e => handleFiles(e.target.files)} />

            {/* Browse an entire folder (all children + sub-children) */}
            <label
              htmlFor="directory-upload"
              className="mt-2 cursor-pointer px-4 py-2 bg-indigo-700 text-white text-sm font-medium rounded-md hover:bg-indigo-800 transition flex items-center gap-2"
              title={t('selectFolderTooltip')}
            >
              <Image src={withBasePath('/folder.svg')} alt="" width={16} height={16} className="brightness-0 invert" />
              {t('selectFolder')}
            </label>
            <input
              id="directory-upload"
              type="file"
              className="hidden"
              // @ts-ignore — webkitdirectory is non-standard but widely supported
              webkitdirectory=""
              multiple
              onChange={handleFolderSelect}
            />
            <p className="mt-2 text-xs text-gray-500">{t('selectsAllFilesRecursively')}</p>

            {/* Rate limit notice */}
            <p className="mt-3 text-xs text-amber-400 bg-amber-900/30 px-3 py-2 rounded-md border border-amber-700/50">
              ⚠️ {t('uploadRateLimit')}
            </p>
          </div>
        </div>

        <div className="w-full md:w-2/3 flex flex-col bg-[#282828] rounded-xl p-4 md:p-6 border border-gray-700">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <span className="bg-blue-600 w-2 h-2 rounded-full"></span>
            {t('uploadQueue')} ({files.length})
          </h3>
          <div className="flex-1 overflow-y-auto pr-2 space-y-3 mb-4">
            {files.length > 0 ? (
              files.map(f => (
                <UploadFileItem
                  key={f.id}
                  uploadableFile={f}
                  onRemove={() => removeFile(f.id)}
                  onUpdateFileName={handleUpdateFileName}
                  onUpdateDateTaken={handleUpdateDateTaken}
                  onSkipToEnd={isUploading ? () => handleSkipToEnd(f.id) : undefined}
                  t={t as (key: string) => string}
                />
              ))
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500">
                {t('selectFilesToBegin')}
              </div>
            )}
          </div>
          <div className="flex-shrink-0 pt-4 md:pt-6 border-t border-gray-700 flex flex-col sm:flex-row justify-end gap-2 md:gap-4">
            <LoadingButton
              onClick={handleUpload}
              isLoading={isUploading}
              loadingText={t('uploading')}
              disabled={pendingFilesCount === 0}
              className="px-4 py-2 md:px-6 md:py-2 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition disabled:bg-gray-600 disabled:cursor-not-allowed"
            >
              {`${t('uploadPending')} (${pendingFilesCount})`}
            </LoadingButton>
            <button
              onClick={onClose}
              disabled={isUploading}
              className="px-4 py-2 md:px-6 md:py-2 bg-gray-600 text-white font-semibold rounded-lg hover:bg-gray-700 transition disabled:bg-gray-500 disabled:cursor-not-allowed"
            >
              {t('close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
