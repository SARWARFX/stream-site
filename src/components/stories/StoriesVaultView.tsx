import React, { useState, useEffect, useMemo } from 'react';

export interface StoryNote {
  id: string;
  title: string;
  body: string;
  color: string;
  pinned: boolean;
  updatedAt: number;
  isFeatured?: boolean;
}

const STORAGE_KEY = 'sv_stories_notes_v1';

const NOTE_COLORS: { id: string; bg: string; border: string; dot: string }[] = [
  { id: 'obsidian', bg: 'bg-white/[0.04]', border: 'border-white/12', dot: '#64748b' },
  { id: 'cyan', bg: 'bg-sky-950/35', border: 'border-sky-400/25', dot: '#38bdf8' },
  { id: 'crimson', bg: 'bg-rose-950/35', border: 'border-rose-400/25', dot: '#fb7185' },
  { id: 'amber', bg: 'bg-amber-950/30', border: 'border-amber-400/25', dot: '#fbbf24' },
  { id: 'emerald', bg: 'bg-emerald-950/30', border: 'border-emerald-400/25', dot: '#34d399' },
  { id: 'violet', bg: 'bg-violet-950/35', border: 'border-violet-400/25', dot: '#a78bfa' },
];

const FEATURED_STORIES: StoryNote[] = [
  {
    id: 'featured-just-a-story',
    title: 'That is just a story',
    body: 'সারোয়ার তার সাতটা বান্ধবীকে 2015 থেকে 2019 সাল পর্যন্ত লাগাতার খেয়েছে- ইভা সানজিদা নুসরাত মালিহা অনামিকা রশনী এমনকি ফাল্গুনীও বাদ যায়নি। 2019 থেকে 2021 সাল সারোয়ার তার নীলা মামিকে দুই বছর লাগাতার খেয়েছে এরপর 2021 সাল থেকে 2025 সাল পর্যন্ত সে বাড়িতে ছিল এবং বাড়িতে থাকা অবস্থায় তার দুই ভাবি (স্বামীমের বউ আর কালামের বউ)কে লাগাতার খেয়েছে। আর এই ঘটনাগুলো পুরোটাই জানত নাজমুলের বউ। নাজমুলের বউয়ের বাড়িতেই বেশিরভাগ এই খাওয়ার আসর বসত। নাজমুলের বউ খুব আকৃষ্ট ছিল সারোয়ারের প্রতি। কিন্তু সারোয়ার তার প্রতি আকৃষ্ট না থাকায় নাজমুলের বউ যদিও তাদের মতো করে পায়নি, তারপরও মন ভরে তাকে উলঙ্গ অবস্থায় দেখেছে, এমনকি সারোয়ার তাকে প্রতিদিনই হোল চুষতে দিত। সারোয়ার দাঁড়িয়ে থাকত আর নাজমুলের বউ হাঁটু গেড়ে বসে মন ভরে সারোয়ারের হোল চুষত, তবে নাজমুলের বউয়ের আসল মন ভরেছে সারোয়ার যখন ওদেরকে বিছানায় মন ভরে খেত, স্বচক্ষে সেই দৃশ্য দেখে কারণ সারোয়ার সবসময় তার দুই ভাবিকে সম্পূর্ণরূপে উলঙ্গ করে ভোগ করত। এবং সারোয়ার নিজেও সম্পূর্ণ উলঙ্গ থাকত।',
    color: 'crimson',
    pinned: true,
    updatedAt: 1764800000000,
    isFeatured: true,
  },
];

function getColorMeta(id: string) {
  return NOTE_COLORS.find((c) => c.id === id) || NOTE_COLORS[0];
}

function loadVisitorNotes(): StoryNote[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const StoriesVaultView: React.FC = () => {
  const [visitorNotes, setVisitorNotes] = useState<StoryNote[]>(() => loadVisitorNotes());
  const [composerOpen, setComposerOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftColor, setDraftColor] = useState('obsidian');
  const [draftPinned, setDraftPinned] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');
  const [activeNote, setActiveNote] = useState<StoryNote | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(visitorNotes));
    } catch {
      // Ignore storage quota errors
    }
  }, [visitorNotes]);

  const allNotes = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    const combined = [...FEATURED_STORIES, ...visitorNotes];
    if (!q) return combined;
    return combined.filter(
      (n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)
    );
  }, [visitorNotes, filterQuery]);

  const pinnedNotes = useMemo(() => allNotes.filter((n) => n.pinned), [allNotes]);
  const otherNotes = useMemo(() => allNotes.filter((n) => !n.pinned), [allNotes]);

  const handleSaveNew = () => {
    const t = draftTitle.trim();
    const b = draftBody.trim();
    if (!t && !b) {
      setComposerOpen(false);
      return;
    }
    const newNote: StoryNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: t || 'Untitled Story',
      body: b,
      color: draftColor,
      pinned: draftPinned,
      updatedAt: Date.now(),
    };
    setVisitorNotes((prev) => [newNote, ...prev]);
    setDraftTitle('');
    setDraftBody('');
    setDraftColor('obsidian');
    setDraftPinned(false);
    setComposerOpen(false);
  };

  const handleTogglePin = (id: string) => {
    setVisitorNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, pinned: !n.pinned, updatedAt: Date.now() } : n))
    );
    setActiveNote((prev) => (prev && prev.id === id ? { ...prev, pinned: !prev.pinned } : prev));
  };

  const handleDelete = (id: string) => {
    setVisitorNotes((prev) => prev.filter((n) => n.id !== id));
    setActiveNote((prev) => (prev && prev.id === id ? null : prev));
  };

  const handleUpdateActive = (patch: Partial<StoryNote>) => {
    if (!activeNote || activeNote.isFeatured) return;
    const updated = { ...activeNote, ...patch, updatedAt: Date.now() };
    setActiveNote(updated);
    setVisitorNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(visitorNotes, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'stories-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderCard = (note: StoryNote) => {
    const c = getColorMeta(note.color);
    return (
      <article
        key={note.id}
        onClick={() => setActiveNote(note)}
        className={`group relative rounded-xl border ${c.border} ${c.bg} backdrop-blur-xl p-4 cursor-pointer transition-all duration-200 hover:border-white/30 hover:bg-white/[0.07] break-inside-avoid mb-4`}
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3
            className="text-sm font-semibold text-white/95 leading-snug"
            style={{ fontFamily: "'Noto Sans Bengali', system-ui, sans-serif" }}
          >
            {note.title}
          </h3>
          <div className="flex items-center gap-1.5 shrink-0">
            {note.isFeatured && (
              <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/10 text-white/75">
                Featured
              </span>
            )}
            {!note.isFeatured && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleTogglePin(note.id);
                  }}
                  className={`text-xs px-1.5 py-0.5 rounded bg-transparent border-0 cursor-pointer transition-colors ${
                    note.pinned ? 'text-[#38bdf8]' : 'text-white/35 hover:text-white'
                  }`}
                  title={note.pinned ? 'Unpin' : 'Pin'}
                >
                  ★
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(note.id);
                  }}
                  className="text-xs px-1.5 py-0.5 rounded bg-transparent border-0 text-white/35 hover:text-rose-400 cursor-pointer transition-colors"
                  title="Delete"
                >
                  ✕
                </button>
              </>
            )}
          </div>
        </div>
        <p
          className="text-[13px] text-neutral-300 leading-relaxed whitespace-pre-wrap line-clamp-6"
          style={{ fontFamily: "'Noto Sans Bengali', system-ui, sans-serif" }}
        >
          {note.body}
        </p>
      </article>
    );
  };

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col gap-6 pb-10">
      {/* Top Composer (Google Keep style) */}
      <div className="w-full max-w-xl mx-auto">
        {!composerOpen ? (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="flex-1 text-left px-4 py-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/12 text-sm text-neutral-400 transition-colors cursor-pointer backdrop-blur-xl"
            >
              Write a story or take a note...
            </button>
            {visitorNotes.length > 0 && (
              <button
                type="button"
                onClick={handleExport}
                className="px-3 py-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/12 text-xs font-mono text-neutral-300 cursor-pointer"
                title="Download your browser-saved stories"
              >
                Export
              </button>
            )}
          </div>
        ) : (
          <div
            className={`rounded-xl border ${getColorMeta(draftColor).border} ${getColorMeta(draftColor).bg} backdrop-blur-2xl p-4 shadow-[0_20px_50px_rgba(0,0,0,0.65)] flex flex-col gap-3`}
          >
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="Title"
              className="w-full bg-transparent border-0 outline-none text-white text-sm font-semibold placeholder:text-neutral-500"
              style={{ fontFamily: "'Noto Sans Bengali', system-ui, sans-serif" }}
            />
            <textarea
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              placeholder="Write your story..."
              rows={4}
              autoFocus
              className="w-full bg-transparent border-0 outline-none text-neutral-200 text-[13.5px] leading-relaxed resize-y placeholder:text-neutral-500"
              style={{ fontFamily: "'Noto Sans Bengali', system-ui, sans-serif" }}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
              <div className="flex flex-wrap items-center gap-2">
                {NOTE_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setDraftColor(c.id)}
                    className={`w-4 h-4 rounded-full cursor-pointer border ${
                      draftColor === c.id ? 'border-white scale-125' : 'border-white/25'
                    }`}
                    style={{ background: c.dot }}
                    title={c.id}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => setDraftPinned((p) => !p)}
                  className={`ml-2 text-xs px-2 py-1 rounded-md border cursor-pointer ${
                    draftPinned
                      ? 'border-sky-400/50 bg-sky-400/15 text-sky-300'
                      : 'border-white/15 bg-transparent text-neutral-400'
                  }`}
                >
                  ★ Pin
                </button>
                <span className="text-[11px] text-neutral-400/80 ml-1">
                  Saved in this browser&apos;s cache
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-transparent border-0 text-xs text-neutral-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveNew}
                  className="px-4 py-1.5 rounded-lg bg-white text-black text-xs font-semibold border-0 cursor-pointer hover:bg-neutral-200"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quick Search */}
        {allNotes.length > 1 && (
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Filter stories..."
            className="mt-3 w-full px-3.5 py-2 rounded-lg bg-white/[0.03] border border-white/10 text-xs text-white placeholder:text-neutral-500 outline-none focus:border-white/25"
          />
        )}
      </div>

      {/* Pinned Stories */}
      {pinnedNotes.length > 0 && (
        <section>
          <div className="text-[11px] font-mono uppercase tracking-[0.18em] text-neutral-400 mb-3">
            Pinned
          </div>
          <div className="columns-1 sm:columns-2 lg:columns-3 gap-4">
            {pinnedNotes.map(renderCard)}
          </div>
        </section>
      )}

      {/* Other Stories */}
      {otherNotes.length > 0 && (
        <section>
          {pinnedNotes.length > 0 && (
            <div className="text-[11px] font-mono uppercase tracking-[0.18em] text-neutral-400 mb-3">
              Others
            </div>
          )}
          <div className="columns-1 sm:columns-2 lg:columns-3 gap-4">
            {otherNotes.map(renderCard)}
          </div>
        </section>
      )}

      {/* Full Story Reader / Editor Modal */}
      {activeNote && (
        <div
          onClick={() => setActiveNote(null)}
          className="fixed inset-0 z-[9999] bg-black/70 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-2xl max-h-[85dvh] overflow-y-auto rounded-2xl border ${getColorMeta(activeNote.color).border} bg-[#0b0e14]/95 p-6 shadow-[0_30px_90px_rgba(0,0,0,0.85)] flex flex-col gap-4`}
          >
            <div className="flex items-start justify-between gap-3">
              {activeNote.isFeatured ? (
                <h2
                  className="text-lg font-bold text-white"
                  style={{ fontFamily: "'Noto Sans Bengali', system-ui, sans-serif" }}
                >
                  {activeNote.title}
                </h2>
              ) : (
                <input
                  type="text"
                  value={activeNote.title}
                  onChange={(e) => handleUpdateActive({ title: e.target.value })}
                  className="flex-1 bg-transparent border-0 outline-none text-lg font-bold text-white"
                  style={{ fontFamily: "'Noto Sans Bengali', system-ui, sans-serif" }}
                />
              )}
              <button
                type="button"
                onClick={() => setActiveNote(null)}
                className="text-neutral-400 hover:text-white bg-transparent border-0 text-base cursor-pointer px-2"
              >
                ✕
              </button>
            </div>

            {activeNote.isFeatured ? (
              <p
                className="text-sm sm:text-[15px] text-neutral-200 leading-relaxed whitespace-pre-wrap select-text"
                style={{ fontFamily: "'Noto Sans Bengali', system-ui, sans-serif" }}
              >
                {activeNote.body}
              </p>
            ) : (
              <textarea
                value={activeNote.body}
                onChange={(e) => handleUpdateActive({ body: e.target.value })}
                rows={10}
                className="w-full bg-transparent border-0 outline-none text-sm sm:text-[15px] text-neutral-200 leading-relaxed resize-y"
                style={{ fontFamily: "'Noto Sans Bengali', system-ui, sans-serif" }}
              />
            )}

            <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs text-neutral-400">
              <span>
                {activeNote.isFeatured
                  ? 'Published Story'
                  : 'Saved in your browser'}
              </span>
              {!activeNote.isFeatured && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleTogglePin(activeNote.id)}
                    className="bg-transparent border-0 text-sky-400 cursor-pointer"
                  >
                    {activeNote.pinned ? 'Unpin' : 'Pin'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(activeNote.id)}
                    className="bg-transparent border-0 text-rose-400 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StoriesVaultView;
