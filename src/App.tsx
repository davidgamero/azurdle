import { useEffect, useRef, useState, type ReactNode } from 'react';
import { byId, catalog, categories, guessFeedback, playable, searchServices, services } from './catalog';
import { buildShareData, clueNames, clueText, createPracticePuzzle, dailyAnswer, getStats, isFinished, isWon, makeAttempt, makePracticeCode, MAX_ATTEMPTS, practiceFromCode, practiceFromUrl, practiceUrl, puzzleNumber, readGame, readRecords, resultTiles, utcDate, type DailyRecord, type Game, type Mode, type PracticePuzzle } from './game';
import { GameIcon, GuessInput, MenuBar, Modal, ServiceIcon, useMediaQuery } from './components';
import { boards, connectNumber, connectRoute, dailyBoard } from './connect';
import { ConnectGame, ConnectHelp, connectPlayedKey, hasPlayedConnect } from './ConnectGame';
import { IconGame, IconHelp } from './IconGame';
import { newIconCode, validIconCode } from './iconRound';

// Keep the previous six-attempt saves intact and separate from the new rules.
const STORAGE = 'azurdle:v2:';
function load(key: string) { try { return localStorage.getItem(STORAGE + key); } catch { return null; } }
function save(key: string, value: unknown) { try { localStorage.setItem(STORAGE + key, JSON.stringify(value)); return true; } catch { return false; } }
type Dialog = 'welcome' | 'help' | 'stats' | 'directory' | 'about' | null;

function savedPractice(): PracticePuzzle {
  try {
    const lastCode = JSON.parse(load('lastPracticeCode') ?? 'null');
    const last = typeof lastCode === 'string' ? practiceFromCode(lastCode) : null;
    if (last) return last;
    const legacy = JSON.parse(load('practice') ?? 'null');
    if (byId.get(legacy?.answerId)?.playable) return { answerId: legacy.answerId, code: makePracticeCode(legacy.answerId, '00000000') };
  } catch { /* Start a fresh round if saved metadata is unavailable or invalid. */ }
  return createPracticePuzzle();
}
const invalidPracticeMessage = 'That practice code is not valid. Showing the daily puzzle.';
function initialRoute(): { mode: Mode; practice: PracticePuzzle; notice: string } {
  const link = practiceFromUrl(window.location.href);
  return { mode: link.puzzle ? 'practice' : 'daily', practice: link.puzzle ?? savedPractice(), notice: link.invalid ? invalidPracticeMessage : '' };
}

function readIconCode() {
  const code = new URLSearchParams(location.search).get('round');
  return validIconCode(code) ? code : null;
}

function Directory({ showIcons }: { showIcons: boolean }) {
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
      {showIcons && <ServiceIcon service={service}/>}
      <div><strong>{service.name} ↗</strong><div className="directory-tags">{service.categories.map(name => <span className={name === category ? 'selected' : ''} key={name}>{name}</span>)}</div><p>{service.description}</p></div>
    </a>)}{!results.length && <p>No matching services.</p>}</div>
  </>;
}

function Statistics({ records, date, connect }: { records: DailyRecord[]; date: string; connect: boolean }) {
  const stats = getStats(records, date);
  return <>
    <div className="stats-grid">{[[stats.played, 'Played'], [`${stats.winRate}%`, 'Win rate'], [stats.streak, 'Streak'], [stats.best, 'Best']].map(([value, label]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
    <h3 className="section-label">{connect ? 'Misses in wins' : 'Guesses to win'}</h3>
    <div className="distribution">{stats.distribution.map((count, index) => <div key={index}><span>{connect ? index : index + 1}</span><div style={{ width: `${Math.max(8, count / Math.max(1, ...stats.distribution) * 100)}%` }}>{count}</div></div>)}</div>
    <p className="fine-print">Daily games only. Saved in this browser.</p>
  </>;
}

function Help() {
  return <>
    <h2>Guess the Azure service.</h2>
    <p>Five attempts. Each wrong guess or <strong>Skip</strong> reveals more.</p>
    <ol className="help-steps">{clueNames.map((name, index) => <li key={name}><span>{index + 1}</span>{name}</li>)}</ol>
    <p>Type a service name. Tap a match or press <strong>Enter</strong> to guess the highlighted result.</p>
    <p><strong className="close-text">Right category</strong> means your guess shares a category with the answer, using <a href={catalog.source} target="_blank" rel="noreferrer">Microsoft’s service categories</a>. These guesses use an attempt and appear yellow in your result grid.</p>
    <p>Daily puzzles reset at midnight UTC. Find unlimited practice under <strong>Game</strong>.</p>
    <p>Use <strong>Copy link</strong> to share a practice puzzle. Its code opens the same service for everyone, with progress saved separately for each code.</p>
    <p className="fine-print">First letter ignores “Azure” and “Microsoft”. Skip uses an attempt.</p>
    <p className="fine-print">Answer words are hidden to avoid spoilers.</p>
  </>;
}

function GamePanel({ mode, date, practiceId, practiceCode, onNewPractice, onRecord }: { mode: Mode; date: string; practiceId: string; practiceCode: string; onNewPractice: () => void; onRecord: (record: DailyRecord) => void }) {
  const answer = mode === 'daily' ? dailyAnswer(date) : byId.get(practiceId)!;
  const storageKey = mode === 'daily' ? `daily:${date}` : `practice:${practiceCode}`;
  const [game, setGame] = useState<Game>(() => {
    const stored = load(storageKey);
    // Migrate the original single practice save only into its stable legacy code.
    const legacy = mode === 'practice' && practiceCode === makePracticeCode(answer.id, '00000000') ? load('practice') : null;
    return readGame(stored ?? legacy, answer.id);
  });
  const [storageFailed, setStorageFailed] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [share, setShare] = useState('');
  const [manualShare, setManualShare] = useState(false);
  const [linkStatus, setLinkStatus] = useState('');
  const [manualLink, setManualLink] = useState(false);
  const [sharing, setSharing] = useState(false);
  const resultRef = useRef<HTMLElement>(null);
  const finished = isFinished(game), won = isWon(game);
  const stage = Math.min(game.attempts.length, MAX_ATTEMPTS - 1);
  const baseUrl = new URL(import.meta.env.BASE_URL, window.location.href).href;
  const puzzleLink = mode === 'practice' ? practiceUrl(baseUrl, practiceCode) : '';
  const shareData = buildShareData(game, baseUrl, mode === 'practice' ? { mode, code: practiceCode } : { mode, date });
  const shareValue = `${shareData.text}\n${shareData.url}`;
  useEffect(() => {
    if (!finished) return;
    resultRef.current?.focus({ preventScroll: true });
    resultRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [finished]);
  useEffect(() => {
    const saved = save(storageKey, game);
    const savedLast = mode === 'practice' ? save('lastPracticeCode', practiceCode) : true;
    setStorageFailed(!saved || !savedLast);
    if (mode === 'daily' && isFinished(game)) onRecord({ date, won: isWon(game), attempts: game.attempts.length });
    // onRecord uses a state updater; only record when this puzzle changes.
  }, [game, storageKey, date, mode, practiceCode]);
  useEffect(() => {
    const sync = (event: StorageEvent) => { if (event.key === STORAGE + storageKey && event.newValue) setGame(readGame(event.newValue, answer.id)); };
    window.addEventListener('storage', sync); return () => window.removeEventListener('storage', sync);
  }, [storageKey, answer.id]);

  function attempt(id: string | null) {
    setGame((current) => makeAttempt(current, id));
    const feedback = guessFeedback(answer.id, id);
    const message = feedback.state === 'close' ? `Right category: ${feedback.sharedCategories.join(', ')}.` : id ? 'Not quite.' : 'Attempt skipped.';
    setAnnouncement(id === answer.id ? 'Correct! Service identified.' : game.attempts.length === MAX_ATTEMPTS - 1 ? `${message} The service was ${answer.name}.` : `${message} ${clueNames[stage + 1]} clue unlocked.`);
  }
  async function copyResult(message = 'Copied!') {
    try { await navigator.clipboard.writeText(shareValue); setManualShare(false); setShare(message); }
    catch { setManualShare(true); setShare('Select and copy below.'); }
  }
  async function shareResult() {
    if (sharing) return;
    setSharing(true); setShare(''); setManualShare(false);
    try {
      if (typeof navigator.share !== 'function' || (typeof navigator.canShare === 'function' && !navigator.canShare(shareData))) {
        await copyResult('Sharing unavailable — copied instead.');
        return;
      }
      // Call directly from the click gesture so iOS retains user activation.
      await navigator.share(shareData);
      setShare('Shared!');
    } catch (error) {
      if (error && typeof error === 'object' && 'name' in error && error.name === 'AbortError') return;
      await copyResult('Could not open sharing — copied instead.');
    } finally { setSharing(false); }
  }
  async function copyPracticeLink() {
    try { await navigator.clipboard.writeText(puzzleLink); setLinkStatus('Link copied!'); }
    catch { setManualLink(true); setLinkStatus('Select and copy the link below.'); }
  }
  return <>
    <header className="game-heading">
      <h1>{mode === 'practice' ? 'Azure service practice' : 'The daily Azure service guessing game'}</h1>
      {!finished && <span className="attempt-counter" aria-label={`${MAX_ATTEMPTS - game.attempts.length} ${MAX_ATTEMPTS - game.attempts.length === 1 ? 'attempt' : 'attempts'} remaining`}>{stage + 1} / {MAX_ATTEMPTS}</span>}
    </header>
    {mode === 'practice' && <div className="practice-sharing">
      <div className="practice-share-row"><code aria-label="Practice code">{practiceCode}</code><button className="portal-button" onClick={copyPracticeLink}>Copy link</button></div>
      <div className="practice-link-status" role="status">{linkStatus}</div>
      {manualLink && <input className="practice-link" aria-label="Practice puzzle link" value={puzzleLink} readOnly onFocus={(event) => event.target.select()}/>}
    </div>}
    <section className="hint-rows" aria-label="Mystery service clues">
      {clueNames.map((name, index) => {
        const guess = game.attempts[index];
        const unlocked = finished || index <= stage;
        const feedback = guess ? guessFeedback(answer.id, guess.id) : null;
        return <section key={name} aria-label={`${name} hint`} className={`hint-row ${unlocked ? 'unlocked' : 'locked'} ${!finished && index === stage ? 'current' : ''}`}>
          <div className="hint-label"><span className="hint-number" aria-hidden="true">{index + 1}</span><h2>{name}</h2>{!unlocked && <span className="sr-only">Locked</span>}</div>
          {unlocked && <div className="hint-content">{index === 0 ? <div className="icon-stage"><ServiceIcon service={answer} mystery={!finished}/></div> : <p className={index === 4 ? 'first-letter-clue' : ''}>{clueText(answer, index, finished)}</p>}</div>}
          {guess && feedback && <div className={`hint-guess ${feedback.state}`}>
            <span className="guess-label">Guess {index + 1}:</span>
            {guess.id && <ServiceIcon service={byId.get(guess.id)!}/>}
            <span className="guess-name">{guess.id ? byId.get(guess.id)!.name : 'Skipped'}</span>
            <span className={`guess-result ${feedback.state === 'close' ? 'close-badge' : ''}`} title={feedback.state === 'close' ? `Shared categories: ${feedback.sharedCategories.join(', ')}` : undefined} aria-label={feedback.state === 'correct' ? 'Correct' : feedback.state === 'close' ? `Right category: ${feedback.sharedCategories.join(', ')}` : guess.id ? 'Not quite' : 'Skipped attempt'}>{feedback.state === 'correct' ? '✓' : feedback.state === 'close' ? 'Right category' : guess.id ? '×' : '–'}</span>
          </div>}
        </section>;
      })}
    </section>
    {!finished && stage >= 2 && <p className="fine-print clue-note">Answer words are hidden to avoid spoilers.</p>}
    <div role="status" className="sr-only">{announcement}</div>
    {!finished ? <GuessInput excluded={game.attempts.flatMap((attempt) => attempt.id ? [attempt.id] : [])} onGuess={attempt} onSkip={() => attempt(null)} lastAttempt={stage === MAX_ATTEMPTS - 1}/> : <section ref={resultRef} tabIndex={-1} className="result-panel" aria-label="Game result">
      <div className="answer"><p className="result-score">{won ? `Solved in ${game.attempts.length}/${MAX_ATTEMPTS}` : 'Out of guesses'}</p>{!won && <p className="answer-label">The answer was</p>}<div className="answer-icon"><ServiceIcon service={answer}/></div><h2>{answer.name}</h2><p className="answer-description">{answer.description}</p><a href={answer.url} target="_blank" rel="noreferrer">Learn more ↗</a></div>
      <div className="result-grid" role="group" aria-label="Shareable result grid">{resultTiles(game).map((tile, index) => <span key={index} className={`result-tile ${tile.state}`} role="img" aria-label={`${clueNames[index]}: ${tile.label}`}><span aria-hidden="true">{tile.emoji}</span></span>)}</div>
      <div className="game-actions result-actions"><button className="portal-button primary" onClick={shareResult} disabled={sharing} aria-busy={sharing}><svg className="share-icon" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M10 12V2m-4 4 4-4 4 4M5 8H3v9h14V8h-2"/></svg>{sharing ? 'Sharing…' : 'Share result'}</button><button className="portal-button" onClick={() => copyResult()}>Copy result</button><button className="portal-button next-game" onClick={onNewPractice}>{mode === 'daily' ? 'Try practice' : 'Play again'} <span aria-hidden="true">→</span></button></div>
      {mode === 'daily' && <p className="next-puzzle">Next daily at 00:00 UTC</p>}
      <div className="share-status" role="status">{share}</div>
      {manualShare && <textarea aria-label="Shareable result" readOnly value={shareValue} onFocus={(event) => event.target.select()}/>}
    </section>}
    {storageFailed && <p className="storage-notice" role="status">Browser storage is unavailable. Progress lasts for this session only.</p>}
  </>;
}

export default function App() {
  const compactHeader = useMediaQuery('(max-height: 700px)');
  const [now, setNow] = useState(new Date());
  const date = utcDate(now);
  const [route, setRoute] = useState(initialRoute);
  const [{ connect, board }, setConnect] = useState(connectRoute);
  const [playedConnect, setPlayedConnect] = useState(hasPlayedConnect);
  const icons = new URLSearchParams(location.search).get('game') === 'icons';
  const [round, setRound] = useState(readIconCode);
  const mode = icons ? (round ? 'practice' : 'daily') : connect ? (board === null ? 'daily' : 'practice') : route.mode;
  const { practice } = route;
  const boardIndex = board ?? dailyBoard(date);
  const recordKey = icons ? 'icons:records' : connect ? 'connect:records' : 'records';
  const [dialog, setDialog] = useState<Dialog>(() => load('welcomeSeen') === 'true' ? null : 'welcome');
  const [records, setRecords] = useState(() => readRecords(load(recordKey)));
  const dailyCompleted = (!connect && !icons && records.some((record) => record.date === date)) || isFinished(readGame(load(`daily:${date}`), dailyAnswer(date).id));
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    const sync = (event: StorageEvent) => {
      if (event.key === STORAGE + recordKey) setRecords(readRecords(event.newValue));
      if (event.key === connectPlayedKey || event.key === null) setPlayedConnect(hasPlayedConnect());
    };
    window.addEventListener('storage', sync);
    return () => { clearInterval(timer); window.removeEventListener('storage', sync); };
  }, [recordKey]);
  useEffect(() => {
    const navigate = () => {
      setConnect(connectRoute());
      setRound(readIconCode());
      const link = practiceFromUrl(window.location.href);
      setRoute((current) => ({ mode: link.puzzle ? 'practice' : 'daily', practice: link.puzzle ?? current.practice, notice: link.invalid ? invalidPracticeMessage : '' }));
    };
    window.addEventListener('popstate', navigate);
    return () => window.removeEventListener('popstate', navigate);
  }, []);
  function record(result: DailyRecord) {
    setRecords((previous) => {
      const merged = readRecords(JSON.stringify([...previous, ...readRecords(load(recordKey)), result]));
      if (JSON.stringify(merged) === JSON.stringify(previous)) return previous;
      save(recordKey, merged); return merged;
    });
  }
  function navigate(next: Mode, puzzle = practice) {
    const url = new URL(window.location.href);
    if (next === 'practice') url.searchParams.set('practice', puzzle.code);
    else url.searchParams.delete('practice');
    if (url.href !== window.location.href) window.history.pushState(null, '', url.href);
    setRoute({ mode: next, practice: puzzle, notice: '' });
  }
  function openBoard(index: number | null) {
    const url = new URL('?game=azconnect', location.href);
    if (index !== null) url.searchParams.set('board', String(index + 1));
    if (url.href !== location.href) history.pushState(null, '', url);
    setConnect(connectRoute());
  }
  function openRound(code: string | null) {
    const url = new URL('?game=icons', location.href);
    if (code) url.searchParams.set('round', code);
    if (url.href !== location.href) history.pushState(null, '', url);
    setRound(code);
  }
  useEffect(() => {
    if (icons && round) save('icons:last', round);
    if (connect && board !== null) save('connect:last', board);
  }, [icons, round, connect, board]);
  function switchMode(next: Mode) {
    if (icons) {
      let last: string | null = null;
      try { last = JSON.parse(load('icons:last') ?? 'null'); } catch { /* Start a new round. */ }
      return openRound(next === 'daily' ? null : round ?? (validIconCode(last) ? last : newIconCode()));
    }
    if (!connect) return navigate(next);
    const last = Number(load('connect:last') ?? -1);
    openBoard(next === 'daily' ? null : board ?? (boards[last] ? last : (boardIndex + 1) % boards.length));
  }
  function newPractice() {
    if (icons) openRound(newIconCode());
    else if (connect) openBoard((boardIndex + 1) % boards.length);
    else navigate('practice', createPracticePuzzle(practice.answerId));
  }
  function closeDialog() {
    if (dialog === 'welcome') save('welcomeSeen', true);
    setDialog(null);
  }
  const dialogs: Record<Exclude<Dialog, null>, { title: string; body: ReactNode }> = {
    welcome: icons ? { title: 'Welcome to AzIcon!', body: <IconHelp/> } : connect ? { title: 'Welcome to AzConnect!', body: <ConnectHelp/> } : { title: 'Welcome to Azurdle!', body: <div className="welcome-body"><img src={`${import.meta.env.BASE_URL}favicon.svg`} alt=""/><p>{mode === 'practice' ? 'Guess this shared Azure service puzzle' : 'Guess the daily Azure service'}</p></div> },
    help: { title: 'How to play', body: icons ? <IconHelp/> : connect ? <ConnectHelp/> : <Help/> },
    stats: { title: icons ? 'AzIcon statistics' : connect ? 'AzConnect statistics' : 'Statistics', body: <Statistics records={records} date={date} connect={connect}/> },
    directory: { title: 'Azure services', body: <Directory showIcons={dailyCompleted}/> },
    about: { title: 'About Azurdle', body: <>
      <div className="about-logo"><img src={`${import.meta.env.BASE_URL}favicon.svg`} alt=""/><h2>Azurdle</h2></div>
      <p>{services.length} services · {playable.length} official icons</p>
      <p><a href={catalog.source} target="_blank" rel="noreferrer">Azure product directory ↗</a><br/><a href={catalog.iconSource} target="_blank" rel="noreferrer">Microsoft icon sources & terms ↗</a><br/><a href="https://github.com/davidgamero/azurdle" target="_blank" rel="noreferrer">Source & credits ↗</a></p>
      <p className="fine-print">Independent educational project. Not affiliated with Microsoft. Product descriptions and icons belong to their respective owners. Catalog: {catalog.fetchedAt.slice(0, 10)}. Services without matched icons use a generic fallback and are excluded from icon puzzles.</p>
    </> },
  };
  const navigation = <MenuBar compact={compactHeader} status={mode === 'daily' ? `Daily #${connect ? connectNumber(date) : puzzleNumber(date)}` : 'Practice'} menus={[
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
    <header className="portal-header"><div className="portal-header-inner"><div className="brand-links"><button className="brand" onClick={() => switchMode('daily')} aria-label="Azurdle home"><img src={`${import.meta.env.BASE_URL}favicon.svg`} alt=""/><span>Azurdle<span className="brand-domain">.cloud</span></span></button>
      <a className="header-github" href="https://github.com/davidgamero/azurdle" target="_blank" rel="noopener noreferrer" aria-label="Azurdle on GitHub (opens in a new tab)" title="View source on GitHub"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .75a11.25 11.25 0 0 0-3.56 21.92c.56.1.77-.24.77-.54v-2.1c-3.13.68-3.79-1.33-3.79-1.33-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.69.08-.69 1.13.08 1.72 1.16 1.72 1.16 1 1.72 2.63 1.22 3.27.93.1-.73.39-1.22.71-1.5-2.5-.29-5.13-1.25-5.13-5.56 0-1.23.44-2.23 1.16-3.02-.12-.28-.5-1.43.11-2.98 0 0 .95-.3 3.1 1.15a10.83 10.83 0 0 1 5.64 0c2.15-1.46 3.1-1.15 3.1-1.15.61 1.55.23 2.7.11 2.98.72.79 1.16 1.79 1.16 3.02 0 4.32-2.63 5.27-5.14 5.55.4.35.76 1.03.76 2.08v3.11c0 .3.2.65.78.54A11.25 11.25 0 0 0 12 .75Z"/></svg><span>GitHub</span></a></div>{compactHeader ? navigation : <span className="header-caption">Azure service challenge</span>}</div></header>
    <main className={`game-panel ${connect ? 'connect-panel' : ''}`}>
      {!compactHeader && navigation}
      <nav className="game-tabs" aria-label="Games">
        <a href={import.meta.env.BASE_URL} aria-current={!connect && !icons ? 'page' : undefined}><GameIcon game="azurdle"/>Azurdle</a>
        <a href="?game=azconnect" aria-current={connect ? 'page' : undefined}><GameIcon game="azconnect"/>AzConnect{!playedConnect && <span className="new-game-badge">New</span>}</a>
        <a href="?game=icons" aria-current={icons ? 'page' : undefined}><GameIcon game="azicon"/>AzIcon</a>
      </nav>
      {icons ? <IconGame key={round ?? date} date={date} practice={round} next={newPractice} onRecord={record}/> :
        connect ? <ConnectGame key={board === null ? date : board} date={date} index={boardIndex} daily={board === null} openBoard={openBoard} next={newPractice} onRecord={record} onPlayed={() => setPlayedConnect(true)}/> :
        <div className="game-content">{route.notice && <p className="practice-notice" role="status">{route.notice}</p>}<GamePanel key={mode === 'daily' ? `daily-${date}` : `practice-${practice.code}`} mode={mode} date={date} practiceId={practice.answerId} practiceCode={practice.code} onNewPractice={newPractice} onRecord={record}/></div>}
    </main>
    {dialog && <Modal title={dialogs[dialog].title} wide={dialog === 'directory'} actionLabel={dialog === 'welcome' ? "Let's do it" : 'OK'} onClose={closeDialog}>{dialogs[dialog].body}</Modal>}
  </div>;
}
