import React, { useEffect, useRef, useState } from 'react';
import { ListPlus, Check, Plus, Loader2 } from 'lucide-react';
import { ensureSetlistsLoaded, useSetlists, toggleSongInSetlist, createSetlistWithSong } from './setlistStore';

interface AddToListButtonProps {
  tabId: string;
  songTitle: string;
  /** `icon`: square icon button (directory rows). `labeled`: icon + "Add to list" text (player). */
  variant?: 'icon' | 'labeled';
  /** Which way the menu opens; use `up` near the bottom of the screen. */
  placement?: 'down' | 'up';
  /** Lets the parent lift its stacking layer while open (Safari doesn't focus tapped buttons). */
  onOpenChange?: (open: boolean) => void;
}

const MENU_WIDTH = 256;

const ITEM =
  'w-full min-h-[44px] px-3 flex items-center gap-2.5 rounded-xl text-sm text-left text-espresso hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta';

/** Opens a small menu to add/remove the song from any of the viewer's lists, or start a new one. */
export function AddToListButton({
  tabId, songTitle, variant = 'icon', placement = 'down', onOpenChange,
}: AddToListButtonProps): React.JSX.Element {
  const { loaded, lists } = useSetlists();
  const [open, setOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const [menuLeft, setMenuLeft] = useState(0);

  /** Right-align the menu to the button, then clamp it inside the viewport (8px margin). */
  const toggleMenu = (): void => {
    const root = rootRef.current;
    if (!open && root) {
      const r = root.getBoundingClientRect();
      const width = Math.min(MENU_WIDTH, window.innerWidth - 16);
      const viewportLeft = Math.min(Math.max(r.right - width, 8), window.innerWidth - 8 - width);
      setMenuLeft(viewportLeft - r.left);
    }
    setOpen((v) => !v);
  };

  // Lists load lazily on first open (no per-page-view query); the shared store then updates every button.
  useEffect(() => {
    onOpenChange?.(open);
    if (!open) return;
    ensureSetlistsLoaded();
    const onPointer = (e: PointerEvent): void => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const inCount = lists.filter((s) => s.tabIds.includes(tabId)).length;

  const handleCreate = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      await createSetlistWithSong(newTitle.trim(), tabId);
      setNewTitle('');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={toggleMenu}
        aria-expanded={open}
        aria-label={`Add ${songTitle} to a list`}
        title="Add to list"
        className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta ${
          variant === 'labeled' ? 'px-3' : 'p-2'
        } ${inCount > 0 ? 'bg-terracotta/10 border-terracotta text-terracotta' : 'bg-canvas border-warm text-espresso hover:border-terracotta'}`}
      >
        {inCount > 0 ? <Check className="w-4 h-4" aria-hidden="true" /> : <ListPlus className="w-4 h-4" aria-hidden="true" />}
        {variant === 'labeled' && <span className="hidden sm:inline">{inCount > 0 ? 'In your lists' : 'Add to list'}</span>}
      </button>

      {open && (
        <div
          role="group"
          aria-label={`Lists for ${songTitle}`}
          style={{ left: menuLeft, width: `min(${MENU_WIDTH}px, calc(100vw - 16px))` }}
          className={`absolute z-50 p-1.5 rounded-2xl bg-surface border border-warm shadow-xl ${
            placement === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          <p className="px-3 pt-1.5 pb-1 text-[11px] font-mono uppercase tracking-wider text-walnut">Add to list</p>
          {!loaded ? (
            <div className="px-3 py-3 flex items-center gap-2 text-xs text-walnut">
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> Loading your lists…
            </div>
          ) : (
            <div className="max-h-56 overflow-y-auto space-y-0.5">
              {lists.length === 0 && <p className="px-3 py-2 text-xs text-walnut">No lists yet. Create one below.</p>}
              {lists.map((list) => {
                const checked = list.tabIds.includes(tabId);
                return (
                  <button key={list.id} type="button" aria-pressed={checked}
                    className={ITEM} onClick={() => toggleSongInSetlist(list.id, tabId)}>
                    <span className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${checked ? 'bg-terracotta border-terracotta text-white' : 'border-warm'}`}>
                      {checked && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                    </span>
                    <span className="truncate flex-1">{list.title}</span>
                    <span className="text-[11px] font-mono text-walnut">{list.tabIds.length}</span>
                  </button>
                );
              })}
            </div>
          )}
          <form onSubmit={handleCreate} className="mt-1 pt-1.5 border-t border-warm/60 flex items-center gap-1.5 px-1">
            <input
              value={newTitle} onChange={(e) => setNewTitle(e.target.value)} maxLength={80}
              placeholder="New list name" aria-label="New list name"
              className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-canvas border border-warm text-sm text-espresso placeholder:text-walnut/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
            />
            <button type="submit" disabled={!newTitle.trim() || creating} aria-label="Create list with this song"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-terracotta text-white flex items-center justify-center disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta">
              {creating ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Plus className="w-4 h-4" aria-hidden="true" />}
            </button>
          </form>
          <a href="/setlists" className="block px-3 py-2 text-xs text-walnut hover:text-terracotta underline decoration-dotted">Manage lists</a>
        </div>
      )}
    </div>
  );
}
