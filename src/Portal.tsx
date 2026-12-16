import { useEffect, useState, type ReactNode } from 'react';
import { catalog, categories, playable, searchServices, services } from './catalog';
import { GameTabs, MenuBar, Modal, ServiceIcon, useMediaQuery } from './components';
import { dailyAnswer, getStats, isFinished, MAX_ATTEMPTS, readGame, readRecords, utcDate, type DailyRecord, type Mode } from './game';
import { load, save, STORAGE } from './storage';

type Dialog = 'welcome' | 'help' | 'stats' | 'directory' | 'about' | null;

function Directory({ showIcons, base }: { showIcons: boolean; base: string }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All categories');
  const results = searchServices(query).filter((service) => category === 'All categories' || service.categories.includes(category));
  return <>
    <div className="directory-filters">
      <input aria-label="Search directory" placeholder="Find a service…" value={query} onChange={(event) => setQuery(event.target.value)}/>
      <select aria-label="Filter by category" value={category} onChange={(event) => setCategory(event.target.value)}><option>All categories</option>{categories.map((name) => <option key={name}>{name}</option>)}</select>
    </div>
    {!showIcons && <p className="directory-hint">Finish today’s daily puzzle to reveal service icons.</p>}
    <div className="directory-count" role="status">{results.length} services</div>
    <div className="directory-list">{results.map((service) => <a key={service.id} href={service.url} target="_blank" rel="noreferrer" className="directory-service">
      {showIcons && <ServiceIcon service={service} base={base}/>}
      <div><strong>{service.name} ↗</strong><div className="directory-tags">{service.categories.map(name => <span className={name === category ? 'selected' : ''} key={name}>{name}</span>)}</div><p>{service.description}</p></div>
    </a>)}{!results.length && <p>No matching services.</p>}</div>
  </>;
}

function Statistics({ records, date, missLimit }: { records: DailyRecord[]; date: string; missLimit?: number }) {
  const stats = getStats(records, date);
  return <>
    <div className="stats-grid">{[[stats.played, 'Played'], [`${stats.winRate}%`, 'Win rate'], [stats.streak, 'Streak'], [stats.best, 'Best']].map(([value, label]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
    <h3 className="section-label">{missLimit ? 'Misses in wins' : 'Guesses to win'}</h3>
    <div className="distribution">{stats.distribution.slice(0, missLimit ?? MAX_ATTEMPTS).map((count, index) => <div key={index}><span>{missLimit ? index : index + 1}</span><div style={{ width: `${Math.max(8, count / Math.max(1, ...stats.distribution) * 100)}%` }}>{count}</div></div>)}</div>
    <p className="fine-print">Daily games only. Saved in this browser.</p>
  </>;
}

export function useDailyRecords(recordKey: string) {
  const [now, setNow] = useState(new Date());
  const date = utcDate(now);
  const [records, setRecords] = useState(() => readRecords(load(recordKey)));
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    const sync = (event: StorageEvent) => {
      if (event.key === STORAGE + recordKey) setRecords(readRecords(event.newValue));
    };
    window.addEventListener('storage', sync);
    return () => { clearInterval(timer); window.removeEventListener('storage', sync); };
  }, [recordKey]);
  function record(result: DailyRecord) {
    setRecords((previous) => {
      const merged = readRecords(JSON.stringify([...previous, ...readRecords(load(recordKey)), result]));
      if (JSON.stringify(merged) === JSON.stringify(previous)) return previous;
      save(recordKey, merged); return merged;
    });
  }
  return { date, records, record };
}

type PortalProps = {
  active: 'azurdle' | 'azicon' | 'weave' | null;
  playedWeave: boolean;
  date: string;
  number: number;
  mode: Mode;
  switchMode: (next: Mode) => void;
  newPractice: () => void;
  records: DailyRecord[];
  welcome?: { title: string; body: ReactNode };
  help: ReactNode;
  children: ReactNode;
};

export function Portal({ active, playedWeave, date, number, mode, switchMode, newPractice, records, welcome, help, children }: PortalProps) {
  const compactHeader = useMediaQuery('(max-height: 700px)');
  const base = active === 'weave' ? '../' : import.meta.env.BASE_URL;
  const wide = active === 'weave' || active === null;
  const [dialog, setDialog] = useState<Dialog>(() => welcome && load('welcomeSeen') !== 'true' ? 'welcome' : null);
  const dailyCompleted = (active === 'azurdle' && records.some(record => record.date === date)) || isFinished(readGame(load(`daily:${date}`), dailyAnswer(date).id));
  const statsTitle = active === 'weave' ? 'Cloud Weave statistics' : active === 'azicon' ? 'AzIcon statistics' : active === null ? 'AzConnect statistics' : 'Statistics';
  function closeDialog() {
    if (dialog === 'welcome') save('welcomeSeen', true);
    setDialog(null);
  }
  const dialogs: Record<Exclude<Dialog, null>, { title: string; body: ReactNode }> = {
    welcome: welcome ?? { title: 'How to play', body: help },
    help: { title: 'How to play', body: help },
    stats: { title: statsTitle, body: <Statistics records={records} date={date} missLimit={active === 'weave' ? 4 : active === null ? 5 : undefined}/> },
    directory: { title: 'Azure services', body: <Directory showIcons={dailyCompleted} base={base}/> },
    about: { title: 'About Azurdle', body: <>
      <div className="about-logo"><img src={`${base}favicon.svg`} alt=""/><h2>Azurdle</h2></div>
      <p>{services.length} services · {playable.length} official icons</p>
      <p>Cloud Weave by <a href="https://github.com/shanselman" target="_blank" rel="noreferrer">Scott Hanselman</a>.</p>
      <p><a href={catalog.source} target="_blank" rel="noreferrer">Azure product directory ↗</a><br/><a href={catalog.iconSource} target="_blank" rel="noreferrer">Microsoft icon sources & terms ↗</a><br/><a href="https://github.com/davidgamero/azurdle" target="_blank" rel="noreferrer">Source & credits ↗</a></p>
      <p className="fine-print">Independent educational project. Not affiliated with Microsoft. Product descriptions and icons belong to their respective owners. Catalog: {catalog.fetchedAt.slice(0, 10)}. Services without matched icons use a generic fallback and are excluded from icon puzzles.</p>
    </> },
  };
  const navigation = <MenuBar compact={compactHeader} status={mode === 'daily' ? `Daily #${number}` : 'Practice'} menus={[
        { label: 'Game', items: [
          { label: 'Daily', icon: 'globe', checked: mode === 'daily', action: () => switchMode('daily') },
          { label: 'Practice', icon: 'play', checked: mode === 'practice', action: () => switchMode('practice') },
          { label: 'New practice', icon: 'play', divider: true, action: newPractice },
        ] },
        { label: 'View', items: [
          { label: 'Statistics', icon: 'stats', action: () => setDialog('stats') },
          { label: 'Service directory', icon: 'folder', action: () => setDialog('directory') },
        ] },
        { label: 'Help', items: [
          { label: 'How to play', icon: 'help', action: () => setDialog('help') },
          { label: 'About Azurdle', icon: 'computer', action: () => setDialog('about') },
        ] },
      ]}/>;
  return <div className={`portal-app ${compactHeader ? 'compact-header' : ''}`}>
    <header className="portal-header"><div className="portal-header-inner"><div className="brand-links"><button className="brand" onClick={() => switchMode('daily')} aria-label="Azurdle home"><img src={`${base}favicon.svg`} alt=""/><span>Azurdle<span className="brand-domain">.cloud</span></span></button>
      <a className="header-github" href="https://github.com/davidgamero/azurdle" target="_blank" rel="noopener noreferrer" aria-label="Azurdle on GitHub (opens in a new tab)" title="View source on GitHub"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .75a11.25 11.25 0 0 0-3.56 21.92c.56.1.77-.24.77-.54v-2.1c-3.13.68-3.79-1.33-3.79-1.33-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.69.08-.69 1.13.08 1.72 1.16 1.72 1.16 1 1.72 2.63 1.22 3.27.93.1-.73.39-1.22.71-1.5-2.5-.29-5.13-1.25-5.13-5.56 0-1.23.44-2.23 1.16-3.02-.12-.28-.5-1.43.11-2.98 0 0 .95-.3 3.1 1.15a10.83 10.83 0 0 1 5.64 0c2.15-1.46 3.1-1.15 3.1-1.15.61 1.55.23 2.7.11 2.98.72.79 1.16 1.79 1.16 3.02 0 4.32-2.63 5.27-5.14 5.55.4.35.76 1.03.76 2.08v3.11c0 .3.2.65.78.54A11.25 11.25 0 0 0 12 .75Z"/></svg><span>GitHub</span></a></div>{compactHeader ? navigation : <span className="header-caption">Azure service challenge</span>}</div></header>
    <main className={`game-panel ${wide ? 'connect-panel' : ''}`}>
      {!compactHeader && navigation}
      <GameTabs active={active} playedWeave={playedWeave} practice={mode === 'practice'}/>
      {children}
    </main>
    {dialog && <Modal title={dialogs[dialog].title} wide={dialog === 'directory'} actionLabel={dialog === 'welcome' ? "Let's do it" : 'OK'} onClose={closeDialog}>{dialogs[dialog].body}</Modal>}
  </div>;
}
