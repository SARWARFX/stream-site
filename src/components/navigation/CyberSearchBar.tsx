import React, { useState, useRef, useEffect, useCallback } from 'react';

interface CyberSearchBarProps {
  onSearch: (query: string) => void;
  onClear?: () => void;
  isLoading?: boolean;
  className?: string;
  autoExpand?: boolean;
}

export const CyberSearchBar: React.FC<CyberSearchBarProps> = ({
  onSearch,
  onClear,
  isLoading = false,
  className = '',
  autoExpand = false,
}) => {
  const [query, setQuery] = useState('');
  const [isFocused, setIsFocused] = useState(autoExpand);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoExpand) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 40);
      return () => window.clearTimeout(t);
    }
  }, [autoExpand]);

  // Global '/' keyboard listener
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/') {
        const active = document.activeElement;
        const isTyping =
          active instanceof HTMLInputElement ||
          active instanceof HTMLTextAreaElement ||
          active?.getAttribute('contenteditable') === 'true';

        if (!isTyping) {
          e.preventDefault();
          inputRef.current?.focus();
          inputRef.current?.select();
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = query.trim();
      if (trimmed) {
        onSearch(trimmed);
      }
    },
    [query, onSearch]
  );

  const handleClear = useCallback(
    (e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      setQuery('');
      onClear?.();
      inputRef.current?.blur();
    },
    [onClear]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      if (query) {
        handleClear();
      } else {
        inputRef.current?.blur();
      }
    }
  };

  const expanded = autoExpand || isFocused || Boolean(query);

  return (
    <form
      onSubmit={handleSubmit}
      onClick={() => inputRef.current?.focus()}
      className={`group shrink-0 relative flex items-center h-[32px] bg-transparent transition-all duration-200 select-none border-0 outline-none ring-0 ${
        expanded
          ? 'w-48 sm:w-64 max-w-[calc(100vw-130px)] gap-2 cursor-text'
          : 'w-5 gap-0 cursor-pointer'
      } ${className}`}
      title="Search (/)"
    >
      {/* Search Icon (Apple Light) */}
      <svg
        className={`w-4 h-4 shrink-0 transition-colors duration-200 ${
          isLoading
            ? 'text-[#0071e3] animate-pulse'
            : isFocused || query
            ? 'text-[#0071e3]'
            : 'text-[#6e6e73] group-hover:text-[#1d1d1f]'
        }`}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>

      {/* Input Field (dark Apple Light text on white background) */}
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          if (!e.target.value && !autoExpand) {
            onClear?.();
          }
        }}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onKeyDown={handleKeyDown}
        placeholder="Search..."
        autoComplete="off"
        spellCheck="false"
        className={`bg-transparent text-[14px] font-medium text-[#1d1d1f] placeholder:text-[#86868b] tracking-normal outline-none border-none p-0 focus:ring-0 transition-all duration-200 ${
          expanded ? 'w-full opacity-100 pointer-events-auto' : 'w-0 opacity-0 pointer-events-none'
        }`}
      />
    </form>
  );
};
