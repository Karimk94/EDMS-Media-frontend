import React, { useState } from 'react';
import Image from 'next/image';
import DatePicker from 'react-datepicker';
import { UploadFileItemProps } from '../../interfaces';
import { Spinner } from './Spinner';
import { withBasePath } from '../../lib/basePath';

const MAX_RETRIES_PER_FILE = 3;

const formatDateForInput = (date: Date | null): string => {
  if (!date) return '';
  const offset = date.getTimezoneOffset() * 60000;
  const localDate = new Date(date.getTime() - offset);
  return localDate.toISOString().slice(0, 16);
};

const parseDateFromInput = (dateString: string): Date | null => {
  if (!dateString) return null;
  try {
    const date = new Date(dateString);
    return isNaN(date.getTime()) ? null : date;
  } catch (e) {
    console.error("Error parsing date:", e);
    return null;
  }
};


export const UploadFileItem: React.FC<UploadFileItemProps> = ({
  uploadableFile,
  onRemove,
  onUpdateFileName,
  onUpdateDateTaken,
  onSkipToEnd,
  t,
}) => {
  const { id, file, status, progress, error, editedFileName, editedDateTaken, dateSource, retryCount } = uploadableFile;
  const isActionable = status === 'pending' || status === 'error';
  const [showDatePicker, setShowDatePicker] = useState(false);

  const handleFileNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdateFileName(id, e.target.value);
  };

  const handleDateChange = (date: Date | null) => {
    onUpdateDateTaken(id, date);
    setShowDatePicker(false);
  };

  const getStatusIndicator = () => {
    switch (status) {
      case 'uploading':
        return <Spinner size="sm" />;
      case 'processing':
        return <Spinner size="sm" />;
      case 'success':
        return <Image src={withBasePath('/icons/check.svg')} alt="" width={24} height={24} className="text-green-500 dark:invert" />;
      case 'error':
        return <Image src={withBasePath('/icons/close.svg')} alt="" width={24} height={24} className="text-red-500 dark:invert" />;
      default:
        return <div className="w-6 h-6 bg-gray-600 rounded-full"></div>;
    }
  };

  const getDatePickerTitle = () => {
    switch (dateSource) {
      case 'file':
        return "Date Taken not found. Using file modification date as fallback.";
      case 'filename_partial':
        return "Date Taken not found. Using partial date (Year) from filename as fallback.";
      case 'filename_full':
        return "Date Taken not found. Using full date parsed from filename.";
      case 'exif':
        return "Date Taken (from EXIF metadata).";
      default:
        return "Date Taken";
    }
  };

  const isHighlighted = dateSource === 'file' || dateSource === 'filename_partial';

  // Show retry badge when file has at least one failed attempt and hasn't exhausted all retries
  const showRetryBadge = (retryCount ?? 0) > 0 && (retryCount ?? 0) < MAX_RETRIES_PER_FILE;
  // Show skip button when uploading is active (onSkipToEnd provided) and file is currently uploading or pending with errors
  const showSkipButton = !!onSkipToEnd && (status === 'uploading' || (status === 'pending' && (retryCount ?? 0) > 0));

  return (
    <div className={`bg-[#333] p-4 rounded-lg flex items-start gap-4 ${status === 'error' ? 'border border-red-800/50' : ''}`}>
      <div className="flex-shrink-0 mt-1">
        {getStatusIndicator()}
      </div>
      <div className="flex-1 min-w-0">
        {/* File Name Input */}
        {isActionable ? (
          <input
            type="text"
            value={editedFileName}
            onChange={handleFileNameChange}
            className="w-full text-sm font-medium bg-transparent text-gray-200 border-b border-gray-500 focus:border-red-500 focus:outline-none mb-1 p-0.5"
            placeholder="Enter file name"
          />
        ) : (
          <p className="text-sm font-medium text-gray-200 truncate">{editedFileName}</p>
        )}

        <p className="text-xs text-gray-400 mb-1">{(file.size / 1024 / 1024).toFixed(2)} MB</p>

        {isActionable && (
          <div className="relative mt-1">
            <label className="text-xs text-gray-400 mr-2">Date Taken:</label>
            <DatePicker
              selected={editedDateTaken}
              onChange={handleDateChange}
              dateFormat="dd/MM/yyyy"
              isClearable
              placeholderText="Select date"
              className={`w-auto text-xs bg-[#121212] text-gray-200 border rounded focus:ring-1 focus:ring-red-500 focus:outline-none py-0.5 px-1 ${isHighlighted ? 'border-yellow-500 border-2' : 'border-gray-600'
                }`}
              title={getDatePickerTitle()}
              autoComplete='off'
              locale="en-GB"
            />
          </div>
        )}
        {!isActionable && editedDateTaken && (
          <p className="text-xs text-gray-400 mt-1">
            Date Taken: {editedDateTaken.toLocaleString('en-GB')}
          </p>
        )}

        {(status === 'uploading' || status === 'processing') && (
          <div className="w-full bg-gray-600 rounded-full h-1.5 mt-2">
            <div className={`h-1.5 rounded-full ${status === 'uploading' ? 'bg-blue-500' : 'bg-yellow-500'}`} style={{ width: `${progress}%` }}></div>
          </div>
        )}

        {/* Error message */}
        {status === 'error' && <p className="text-xs text-red-400 mt-1 truncate">{error}</p>}

        {/* Retry attempt badge */}
        {showRetryBadge && (
          <p className="text-xs text-amber-400 mt-1">
            {t ? t('retryAttempt') : 'Retry'} {retryCount}/{MAX_RETRIES_PER_FILE}
          </p>
        )}
        {/* Exhausted-retries message */}
        {status === 'error' && (retryCount ?? 0) >= MAX_RETRIES_PER_FILE && (
          <p className="text-xs text-red-500 mt-1 font-medium">
            {t ? t('maxRetriesReached') : 'Max retries reached'}
          </p>
        )}
      </div>

      {/* Action buttons */}
      <div className="flex flex-col gap-1 mt-1 flex-shrink-0">
        {/* Skip button — shown while uploading/pending-with-retries */}
        {showSkipButton && (
          <button
            onClick={onSkipToEnd}
            title={t ? t('skipToEndTooltip') : 'Skip to end of queue'}
            className="text-xs text-amber-400 hover:text-amber-200 border border-amber-700/60 rounded px-2 py-0.5 leading-none transition whitespace-nowrap"
          >
            {t ? t('skip') : 'Skip'}
          </button>
        )}

        {/* Remove button */}
        {isActionable && (
          <button onClick={onRemove} className="text-gray-400 hover:text-white p-1 leading-none">
            <Image src={withBasePath('/icons/close.svg')} alt="" width={16} height={16} className="dark:invert" />
          </button>
        )}
      </div>
    </div>
  );
};
