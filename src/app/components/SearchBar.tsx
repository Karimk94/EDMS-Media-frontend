import React, { useState } from 'react';
import Image from 'next/image';

import { SearchBarProps } from '../../interfaces/PropsInterfaces';
import { Spinner } from './Spinner';
import { withBasePath } from '../../lib/basePath';

export const SearchBar: React.FC<SearchBarProps> = ({ onSearch, t, lang, isLoading }) => {
  const [input, setInput] = useState('');

  const handleSearch = () => {
    if (!isLoading) {
      onSearch(input.trim());
    }
  };

  const handleClear = () => {
    setInput('');
    onSearch('');
  };

  /** Only updates local state — does NOT fire a search on every keystroke */
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
  };

  /** Trigger search on Enter key */
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  return (
    <div
      className={`flex w-full relative items-stretch rounded-full border border-gray-300 dark:border-gray-600 
                  bg-gray-100 dark:bg-[#121212] overflow-hidden transition-shadow
                  focus-within:ring-2 focus-within:ring-gray-500 focus-within:border-gray-500`}
    >
      <input
        type="text"
        value={input}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        placeholder={t('search')}
        className={`flex-1 py-2 bg-transparent text-gray-900 dark:text-gray-200 
                    border-none focus:ring-0 outline-none placeholder-gray-500
                    ${lang === 'ar' ? 'pr-4 pl-10' : 'pl-4 pr-10'}`}
      />

      {input.length > 0 && (
        <button
          onClick={handleClear}
          className={`absolute top-0 bottom-0 my-auto p-2 text-gray-400 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white 
                      ${lang === 'ar' ? 'left-[68px]' : 'right-[68px]'}`}
          aria-label="Clear search"
        >
          <Image src={withBasePath('/icons/close.svg')} alt="" width={20} height={20} className="dark:invert" />
        </button>
      )}

      <button
        onClick={handleSearch}
        disabled={isLoading}
        className={`px-5 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition flex items-center justify-center
                    ${lang === 'ar' ? 'border-r border-gray-300 dark:border-gray-600' : 'border-l border-gray-300 dark:border-gray-600'}
                    ${isLoading ? 'opacity-70 cursor-not-allowed' : ''}`}
        aria-label="Search"
      >
        {isLoading ? (
          <Spinner size="xs" />
        ) : (
          <Image src={withBasePath('/search-icon.svg')} alt="" width={20} height={20} className="dark:invert" />
        )}
      </button>
    </div>
  );
};
