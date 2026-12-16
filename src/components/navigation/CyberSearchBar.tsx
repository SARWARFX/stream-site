import React, { useState, useRef, useEffect, useCallback } from 'react';

interface CyberSearchBarProps {
  onSearch: (query: string) => void;
  onClear?: () => void;
  isLoading?: boolean;
  className?: string;
}

export const CyberSearchBar: React.FC<CyberSearchBarProps> = ({
  onSearch,
  onClear,
  isLoading = false,
  className = '',
}) => {
  const [query, setQuery] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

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

  return (
    <form
      onSubmit={handleSubmit}
      onClick={() => inputRef.current?.focus()}
      className={`group font-firjar shrink-0 relative flex items-center h-[32px] bg-transparent transition-all duration-200 select-none border-0 outline-none ring-0 ${
        isFocused || query
          ? 'w-36 xs:w-44 sm:w-64 max-w-[calc(100vw-215px)] gap-1.5 sm:gap-2 cursor-text'
          : 'w-5 gap-0 cursor-pointer'
      } ${className}`}
      style={{
        borderRadius: 0,
        fontFamily: "'Firjar', 'Science Gothic', sans-serif !important",
        background: 'transparent',
      }}
      title="Search (/)"
    >
      {/* Search Reticle / Lens Icon matching website's cyan & slate telemetry color scheme */}
      <svg
        className={`w-3.5 h-3.5 shrink-0 transition-colors duration-200 ${
          isLoading
            ? 'text-[#38bdf8] animate-pulse drop-shadow-[0_0_6px_#38bdf8]'
            : isFocused || query
            ? 'text-[#38bdf8] drop-shadow-[0_0_4px_rgba(56,189,248,0.6)]'
            : 'text-[#64748b] group-hover:text-[#38bdf8]'
        }`}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>

      {/* Input Field with MiniGraphs (Firjar) font */}
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          if (!e.target.value) {
            onClear?.();
          }
        }}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onKeyDown={handleKeyDown}
        placeholder="Search"
        autoComplete="off"
        spellCheck="false"
        className={`font-firjar bg-transparent text-[14px] sm:text-[15.5px] font-medium text-white placeholder:text-[#64748b] group-hover:placeholder:text-white/60 tracking-normal outline-none border-none p-0 focus:ring-0 transition-all duration-200 ${
          isFocused || query ? 'w-full opacity-100 pointer-events-auto' : 'w-0 opacity-0 pointer-events-none'
        }`}
        style={{
          borderRadius: 0,
          fontFamily: "'Firjar', 'Science Gothic', sans-serif !important",
        }}
      />

      {/* Clear button when active query exists */}
      {query && (
        <button
          type="button"
          onClick={handleClear}
          className="font-firjar text-[#64748b] hover:text-[#ef4444] text-[13px] font-bold shrink-0 p-0.5 bg-transparent border-0 cursor-pointer outline-none transition-colors"
          title="Clear Search"
          style={{ borderRadius: 0, fontFamily: "'Firjar', 'Science Gothic', sans-serif !important" }}
        >
          ✕
        </button>
      )}
    </form>
  );
};
