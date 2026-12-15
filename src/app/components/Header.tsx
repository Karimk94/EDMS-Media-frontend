import React from 'react';
import { SearchBar } from './SearchBar';

import { HeaderProps } from '../../interfaces/PropsInterfaces';

import { useAuth } from '../../hooks/useAuth';
import { useUserPreferences } from '../../hooks/useUserPreferences';
import Image from 'next/image';
import { Spinner } from './Spinner';
import { UserAccessBadge } from './UserAccessBadge';
import { withBasePath } from '../../lib/basePath';

export const Header: React.FC<HeaderProps> = ({
  onSearch,
  onClearCache,
  apiURL,
  onOpenUploadModal,
  isProcessing,
  onClearProcessing,
  isEditor,
  t,
  isSidebarOpen,
  toggleSidebar,
  activeSection,
  isLoading,
}) => {
  const { user, logout, isLoggingOut } = useAuth();
  const { updateLanguage, updateTheme } = useUserPreferences();

  const lang = user?.lang || 'en';
  const theme = user?.theme || 'light';

  const handleLanguageChange = async () => {
    const newLang = lang === 'en' ? 'ar' : 'en';
    try {
      await updateLanguage(newLang);
    } catch (error) {
      console.error('Failed to update language', error);
    }
  };

  const rtlClass = '';
  const searchBarMargin = 'ml-auto';
  const logoMargin = 'ml-4';

  return (
    <header
      className={`sticky top-0 z-40 bg-[var(--color-bg-header)] border-b border-[var(--color-border-primary)] px-4 sm:px-6 lg:px-8 ${rtlClass}`}
    >
      <div className={`flex items-center justify-between h-16 ${rtlClass}`}>
        <div className={`flex-shrink-0 flex items-center ${rtlClass}`}>
          <button
            onClick={toggleSidebar}
            className="p-2 rounded-full text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700"
            aria-label={isSidebarOpen ? 'Close menu' : 'Open menu'}
          >
            <Image src={withBasePath('/icons/menu.svg')} alt="" width={24} height={24} className="dark:invert" />
          </button>
          <a href={withBasePath('/')}>
            <h1
              className={`text-xl font-bold text-gray-900 dark:text-white ${logoMargin} cursor-pointer`}
            >
              <span className="bg-gradient-to-r from-sky-800 to-blue-600 dark:from-white dark:to-sky-300 bg-clip-text text-transparent">Smart</span>{' '}
              <span className="bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 bg-clip-text text-transparent">EDMS Media</span>
            </h1>
          </a>
          <button
            onClick={handleLanguageChange}
            className={`px-3 py-1.5 bg-gray-200 text-gray-700 dark:bg-gray-600 dark:text-white text-sm font-medium rounded-md hover:bg-gray-300 dark:hover:bg-gray-700 ${logoMargin}`}
          >
            {lang === 'en' ? 'العربية' : 'English'}
          </button>
          {/* Theme Toggle Button */}
          <button
            onClick={() => updateTheme(theme === 'light' ? 'dark' : 'light')}
            className={`p-2 rounded-full text-gray-500 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-700 ${logoMargin}`}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {theme === 'light' ? (
              <Image src={withBasePath('/moon.svg')} alt="Dark Mode" width={20} height={20} />
            ) : (
              <Image src={withBasePath('/sun.svg')} alt="Light Mode" width={20} height={20} className="invert" />
            )}
          </button>
        </div>

        {/* Center: Search Bar */}
        <div className="flex-1 flex justify-center px-4 items-center">
          {activeSection !== 'people' && (
            <div className="w-full max-w-md">
              <SearchBar onSearch={onSearch} t={t} lang={lang} isLoading={isLoading} />
            </div>
          )}
        </div>

        {/* Right Side: Actions */}
        <div
          className={`flex items-center gap-4 ${searchBarMargin} ${rtlClass}`}
        >
          {isProcessing && (
            <div
              className="flex items-center gap-1.5 bg-amber-500/10 dark:bg-amber-400/10 border border-amber-500/20 px-2.5 py-1 rounded-full text-amber-700 dark:text-amber-300 text-xs font-medium"
              title={t('processing')}
            >
              <Spinner size="xs" />
              <span>{t('processing')}</span>
              {onClearProcessing && (
                <button
                  type="button"
                  onClick={onClearProcessing}
                  title={t('clearProcessing') || "Dismiss stuck processing"}
                  className="ml-0.5 p-0.5 rounded-full hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-200 transition"
                  aria-label="Dismiss processing"
                >
                  <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              )}
            </div>
          )}

          <UserAccessBadge
            user={user}
            lang={lang}
            onLogout={logout}
            logoutText={t('logout')}
            isLoggingOut={isLoggingOut}
            loggingOutText={t('loggingOut')}
          />
        </div>
      </div>
    </header>
  );
};
