import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type KeyboardEvent } from 'react';
import { loadString, remove, save } from './storage';
import { displayName, iconUrl, searchServices, type Service } from './catalog';

export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
}

export function PortalIcon({ kind, size = 24 }: { kind: 'computer' | 'folder' | 'help' | 'stats' | 'globe' | 'play'; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind === 'computer' && <><rect x="3" y="4" width="18" height="13" rx="1"/><path d="M12 17v4m-4 0h8"/></>}
    {kind === 'folder' && <path d="M3 6h7l2 3h9v11H3V6z"/>}
    {kind === 'help' && <><circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4m0 3h.01"/></>}
    {kind === 'stats' && <><path d="M4 3v18h17M8 16v-5m5 5V6m5 10V9"/></>}
    {kind === 'globe' && <><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></>}
    {kind === 'play' && <path d="m8 4 12 8-12 8V4z"/>}
  </svg>;
}

type GameTab = 'azurdle' | 'azicon' | 'weave';

const weavePlayedKey = 'azurdle:weave:played';
function hasPlayedWeave() {
  try { return localStorage.getItem(weavePlayedKey) === 'true'; } catch { return false; }
}

export function useWeavePlayed() {
  const [played, setPlayed] = useState(hasPlayedWeave);
  useEffect(() => {
    const sync = () => setPlayed(hasPlayedWeave());
    const storage = (event: StorageEvent) => { if (event.key === weavePlayedKey || event.key === null) sync(); };
    window.addEventListener('storage', storage);
    window.addEventListener('pageshow', sync);
    return () => {
      window.removeEventListener('storage', storage);
      window.removeEventListener('pageshow', sync);
    };
  }, []);
  function markPlayed() {
    if (played) return;
    setPlayed(true);
    try { localStorage.setItem(weavePlayedKey, 'true'); } catch { /* In-memory only. */ }
  }
  return { played, markPlayed };
}

const practiceParam = { azurdle: 'practice', weave: 'board', azicon: 'round' };

export function GameTabs({ active, playedWeave, practice }: { active: GameTab | null; playedWeave: boolean; practice: boolean }) {
  const root = active === 'weave' ? '../' : import.meta.env.BASE_URL;
  // Remember just the current practice identifier. Direct daily and shared
  // links remain authoritative; only the game tabs resume the last round.
  const current = active && practice ? new URLSearchParams(location.search).get(practiceParam[active]) : null;
  useLayoutEffect(() => {
    if (!active) return;
    if (current) save(`resume:${active}`, current);
    else remove(`resume:${active}`);
  }, [active, current]);
  function href(game: GameTab) {
    const params = new URLSearchParams();
    if (game === 'azicon') params.set('game', 'icons');
    const code = game === active ? current : loadString(`resume:${game}`);
    if (code) params.set(practiceParam[game], code);
    return `${root}${game === 'weave' ? 'weave/' : ''}${params.size ? `?${params}` : ''}`;
  }
  return <nav className="game-tabs" aria-label="Games">
    <a href={href('azurdle')} aria-current={active === 'azurdle' ? 'page' : undefined}><GameIcon game="azurdle"/>Azurdle</a>
    <a href={href('weave')} aria-current={active === 'weave' ? 'page' : undefined}><GameIcon game="weave"/>Cloud Weave{!playedWeave && <span className="new-game-badge">New</span>}</a>
    <a href={href('azicon')} aria-current={active === 'azicon' ? 'page' : undefined}><GameIcon game="azicon"/>AzIcon</a>
  </nav>;
}

function GameIcon({ game }: { game: GameTab }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {game === 'azurdle' && <><circle cx="10" cy="10" r="7.5"/><path d="m15.5 15.5 6 6M8 8a2 2 0 1 1 3 1.7q-1 .5-1 1.5m0 2.5h.01"/></>}
    {game === 'azicon' && <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1" fill="currentColor"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>}
    {game === 'weave' && <path d="M3 7h3c5 0 7 10 12 10h3M3 17h3c2 0 3-1 4-2m4-6c1-1 2-2 4-2h3M3 12h4m10 0h4"/>}
  </svg>;
}

export function Chances({ remaining, total, label }: { remaining: number; total: number; label: string }) {
  return <span className="chances" role="img" aria-label={`${label}: ${remaining} of ${total}`}>
    {label}
    <span className="chance-dots" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => <span key={i} className={i < remaining ? 'available' : ''}/>)}
    </span>
  </span>;
}

export function ServiceIcon({ service, mystery = false, base }: { service: Service; mystery?: boolean; base?: string }) {
  return <img className="service-icon" src={iconUrl(service, base)} alt={mystery ? 'Mystery Azure service icon' : ''} draggable="false" />;
}

type MenuItem = { label: string; icon: Parameters<typeof PortalIcon>[0]['kind']; action: () => void; checked?: boolean; divider?: boolean };
export function MenuBar({ menus, status, compact = false }: { menus: { label: string; items: MenuItem[] }[]; status: string; compact?: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  const [focused, setFocused] = useState(0);
  const ref = useRef<HTMLElement>(null);
  const triggers = useRef<(HTMLButtonElement | null)[]>([]);
  const [itemIndex, setItemIndex] = useState<number | null>(null);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const narrow = useMediaQuery('(max-width: 540px)');
  const collapsed = compact && narrow;

  useEffect(() => {
    if (open === null && !navigationOpen) return;
    const dismiss = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) close(); };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open, navigationOpen]);
  useEffect(() => {
    if (collapsed && navigationOpen) triggers.current[0]?.focus();
  }, [collapsed, navigationOpen]);
  useEffect(() => {
    if (open !== null && itemIndex !== null) ref.current?.querySelector<HTMLButtonElement>(`[data-menu="${open}"][data-item="${itemIndex}"]`)?.focus();
  }, [open, itemIndex]);

  function close(restore = false) {
    if (restore) {
      if (collapsed) toggleRef.current?.focus();
      else if (open !== null) triggers.current[open]?.focus();
    }
    setOpen(null); setItemIndex(null); setNavigationOpen(false);
  }
  function moveMenu(index: number) {
    const next = (index + menus.length) % menus.length;
    setFocused(next); setOpen(next); setItemIndex(0);
  }
  return <nav ref={ref} className={`menu-bar ${compact ? 'compact' : ''} ${collapsed ? 'collapsed' : ''}`} aria-label="Application menu" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}>
    {collapsed && <button ref={toggleRef} className="navigation-toggle" aria-label="Open navigation" aria-expanded={navigationOpen} aria-controls="navigation-items" onClick={() => navigationOpen ? close() : setNavigationOpen(true)} onKeyDown={(event) => { if (event.key === 'Escape') close(true); if (event.key === 'ArrowDown') { event.preventDefault(); setNavigationOpen(true); } }}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>}
    <div id="navigation-items" role="menubar" aria-label="Azurdle menus" className="menu-bar-items" hidden={collapsed && !navigationOpen}>
      {menus.map((menu, index) => <div className="menu-group" key={menu.label}>
        <button ref={(element) => { triggers.current[index] = element; }} role="menuitem" aria-haspopup="menu" aria-expanded={open === index} aria-controls={`portal-menu-${index}`} tabIndex={focused === index ? 0 : -1} className={`menu-trigger ${open === index ? 'active' : ''}`} onFocus={() => setFocused(index)} onClick={() => { setOpen(open === index ? null : index); setItemIndex(null); }} onPointerEnter={() => { if (open !== null && open !== index) { setOpen(index); setItemIndex(null); } }} onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setOpen(index); setItemIndex(event.key === 'ArrowUp' ? menu.items.length - 1 : 0); }
          if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); const next = (index + (event.key === 'ArrowRight' ? 1 : -1) + menus.length) % menus.length; setFocused(next); triggers.current[next]?.focus(); if (open !== null) { setOpen(next); setItemIndex(null); } }
          if (event.key === 'Escape') { event.preventDefault(); close(true); }
        }}>{menu.label}<span className="menu-chevron" aria-hidden="true">⌄</span></button>
        {open === index && <div role="menu" aria-label={menu.label} id={`portal-menu-${index}`} className="portal-menu" onKeyDown={(event) => {
          const current = Number((event.target as HTMLElement).dataset.item ?? 0);
          if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) { event.preventDefault(); setItemIndex(event.key === 'Home' ? 0 : event.key === 'End' ? menu.items.length - 1 : (current + (event.key === 'ArrowDown' ? 1 : -1) + menu.items.length) % menu.items.length); }
          if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); moveMenu(index + (event.key === 'ArrowRight' ? 1 : -1)); }
          if (event.key === 'Escape') { event.preventDefault(); close(true); }
        }}>
          {menu.items.map((item, itemNumber) => <button key={item.label} role={item.checked === undefined ? 'menuitem' : 'menuitemradio'} aria-checked={item.checked} tabIndex={-1} data-menu={index} data-item={itemNumber} className={item.divider ? 'menu-divider' : ''} onClick={() => { close(true); item.action(); }}><PortalIcon kind={item.icon} size={21}/><span>{item.label}</span>{item.checked && <span className="menu-check" aria-hidden="true">✓</span>}</button>)}
        </div>}
      </div>)}
    </div>
    <span className="menu-status">{status}</span>
  </nav>;
}

export function Modal({ title, children, onClose, wide = false, actionLabel = 'OK' }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean; actionLabel?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => { const dialog = ref.current!; dialog.showModal(); return () => dialog.close(); }, []);
  return <dialog ref={ref} aria-labelledby={titleId} className={`modal ${wide ? 'wide' : ''}`} onCancel={onClose} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="dialog-header"><h2 id={titleId}>{title}</h2><button className="close-control" onClick={onClose} aria-label="Close dialog">×</button></div>
    <div className="modal-body">{children}</div>
    <div className="modal-footer"><button className="portal-button primary" onClick={onClose}>{actionLabel}</button></div>
  </dialog>;
}

export function GuessInput({ draftKey, excluded, onGuess, onSkip, lastAttempt }: { draftKey: string; excluded: string[]; onGuess: (id: string) => void; onSkip: () => void; lastAttempt: boolean }) {
  const [query, setQuery] = useState(() => loadString(draftKey));
  useLayoutEffect(() => {
    if (query) save(draftKey, query);
    else remove(draftKey);
  }, [draftKey, query]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [error, setError] = useState('');
  const [viewport, setViewport] = useState({ listHeight: 280, keyboardInset: 0 });
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const results = searchServices(query, excluded);
  const expanded = open;
  useEffect(() => {
    const list = listRef.current;
    const option = list?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    if (!list || !option) return;
    if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
    else if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
  }, [active, query, expanded]);
  useEffect(() => {
    if (!expanded) return;
    let frame = 0;
    let scrollFrame = 0;
    const updateSpace = () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(scrollFrame);
      frame = requestAnimationFrame(() => {
        const visual = window.visualViewport;
        const height = visual?.height ?? window.innerHeight;
        const listHeight = Math.max(96, Math.min(280, height * 0.45));
        const keyboardInset = Math.max(0, window.innerHeight - height);
        setViewport({ listHeight, keyboardInset });
        // The list stays in document flow. Extra keyboard space lets Safari
        // scroll it into the visual viewport instead of clipping an overlay.
        scrollFrame = requestAnimationFrame(() => {
          const input = inputRef.current?.getBoundingClientRect();
          const list = listRef.current;
          if (!input || !list) return;
          const top = visual?.offsetTop ?? 0;
          const space = Math.min(listHeight, list.scrollHeight);
          if (input.top < top + 8 || input.bottom + space + 8 > top + height) {
            const target = top + Math.max(8, (height - input.height - space - 8) / 2);
            window.scrollBy({ top: input.top - target, behavior: 'instant' });
          }
        });
      });
    };
    updateSpace();
    window.addEventListener('resize', updateSpace);
    window.visualViewport?.addEventListener('resize', updateSpace);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(scrollFrame);
      window.removeEventListener('resize', updateSpace);
      window.visualViewport?.removeEventListener('resize', updateSpace);
    };
  }, [expanded]);

  function submit(service?: Service) {
    const candidate = service ?? (query.trim() ? results[active] : undefined);
    if (!candidate) { setOpen(true); setError(query.trim() ? 'No matching service. Try another name.' : 'Type a service name first.'); inputRef.current?.focus(); return; }
    onGuess(candidate.id);
    inputRef.current?.focus({ preventScroll: true });
    setQuery(''); setOpen(false); setActive(0); setError('');
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault(); setOpen(true);
      setActive((index) => Math.max(0, Math.min(results.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1))));
    } else if (event.key === 'Escape') { event.preventDefault(); setOpen(false); }
    else if (event.key === 'Enter') { event.preventDefault(); submit(); }
  }
  return <form className={`guess-form ${expanded ? 'searching' : ''}`} style={{ '--suggestion-height': `${viewport.listHeight}px`, '--keyboard-space': `${expanded ? viewport.keyboardInset : 0}px` } as CSSProperties} onSubmit={(event) => { event.preventDefault(); submit(); }}>
    <label htmlFor="service-search" className="sr-only">Which Azure service is this?</label>
    <div className="guess-input-row">
      <button type="button" className="portal-button skip-button" onClick={() => { setOpen(false); setQuery(''); setActive(0); onSkip(); }} title={lastAttempt ? 'Skip the final attempt and reveal the answer' : 'Skip this attempt to unlock a clue'} aria-label={lastAttempt ? 'Skip and reveal answer' : 'Skip'}>Skip <span aria-hidden="true">›</span></button>
      <div className="autocomplete" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
        <div className="input-shell"><input id="service-search" ref={inputRef} role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls="service-options" aria-activedescendant={expanded && results[active] ? `option-${results[active].id}` : undefined} aria-describedby="search-hint" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="go" placeholder="Search Azure services…" value={query} onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(0); setError(''); }} onFocus={() => setOpen(true)} onKeyDown={onKeyDown}/></div>
        {expanded && <ul id="service-options" role="listbox" aria-label="Azure services" ref={listRef} className="suggestions">
          {results.map((service, index) => <li id={`option-${service.id}`} key={service.id} role="option" aria-selected={index === active} data-index={index} className={index === active ? 'active' : ''} onMouseDown={(event) => event.preventDefault()} onClick={() => submit(service)}><span>{displayName(service)}</span></li>)}
          {!results.length && <li className="no-results" role="presentation">No matching services. Try a shorter name or acronym.</li>}
        </ul>}
      </div>
    </div>
    <div id="search-hint" className={error ? 'input-hint error' : 'sr-only'} aria-live="polite">{error || 'Search by name or acronym. The first match is highlighted. Tap a suggestion or press Enter to guess. Arrow keys change the highlighted match. Skip uses an attempt.'}</div>
  </form>;
}
