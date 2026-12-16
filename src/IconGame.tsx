import { useEffect, useRef, useState } from 'react';
import { ServiceIcon } from './components';
import { byId, guessFeedback } from './catalog';
import { isFinished, isWon, makeAttempt, MAX_ATTEMPTS, puzzleNumber, resultTiles, type DailyRecord } from './game';
import { iconRound, readIconGame } from './iconRound';
import './iconGame.css';

export function IconHelp() {
  return <>
    <h2>Guess the Icon</h2>
    <p>Pick the icon for the named Azure service. You have five guesses. Each pick reveals its service name.</p>
    <p><strong>Green ✓</strong> is correct. <strong className="close-text">Yellow ≈</strong> means the service shares a category with the answer. <strong>Red ×</strong> means no matching categories.</p>
    <p>The daily grid changes at midnight UTC. In practice, use <strong>Copy link</strong> to send someone the same grid with their own guesses.</p>
  </>;
}

type Props = { date: string; practice: string | null; next: () => void; onRecord: (record: DailyRecord) => void };

export function IconGame({ date, practice, next, onRecord }: Props) {
  const [round] = useState(() => iconRound(date, practice));
  const { answer, choices } = round;
  const key = `azurdle:icons:v1:${practice ?? date}`;
  const [game, setGame] = useState(() => {
    try { return readIconGame(localStorage.getItem(key), round); }
    catch { return readIconGame(null, round); }
  });
  const [storageFailed, setStorageFailed] = useState(false);
  const [status, setStatus] = useState('');
  const [manual, setManual] = useState<'link' | 'result' | null>(null);
  const [sharing, setSharing] = useState(false);
  const result = useRef<HTMLElement>(null);
  const finished = isFinished(game), won = isWon(game);
  const count = game.attempts.length;
  const tiles = resultTiles(game).slice(0, count);
  const url = new URL('?game=icons', location.href);
  if (practice) url.searchParams.set('round', practice);
  const title = `Azurdle · Guess the Icon ${practice ? 'practice' : `#${puzzleNumber(date)}`}`;
  const text = `${title} ${won ? count : 'X'}/${MAX_ATTEMPTS}\n${tiles.map(tile => tile.emoji).join('')}`;
  const shareValue = `${text}\n${url.href}`;

  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(game)); }
    catch { setStorageFailed(true); }
    if (!practice && finished) onRecord({ date, won, attempts: count });
  }, [key, game]);

  useEffect(() => {
    if (finished) result.current?.focus();
  }, [finished]);

  async function copy(kind: 'link' | 'result') {
    try {
      await navigator.clipboard.writeText(kind === 'link' ? url.href : shareValue);
      setManual(null);
      setStatus(kind === 'link' ? 'Link copied!' : 'Copied!');
    } catch {
      setManual(kind);
      setStatus('Select and copy below.');
    }
  }

  async function share() {
    const data = { title, text, url: url.href };
    setSharing(true);
    setManual(null);
    setStatus('');
    try {
      if (!navigator.share || (navigator.canShare && !navigator.canShare(data))) return await copy('result');
      await navigator.share(data);
      setStatus('Shared!');
    } catch (error) {
      if (!(error && typeof error === 'object' && 'name' in error && error.name === 'AbortError')) await copy('result');
    } finally { setSharing(false); }
  }

  return <div className="game-content icon-game">
    <header className="game-heading">
      <h1>Guess the Icon</h1>
      {!finished && <span className="attempt-counter">{MAX_ATTEMPTS - count} {count === MAX_ATTEMPTS - 1 ? 'guess' : 'guesses'} left</span>}
    </header>
    {practice && <div className="practice-sharing">
      <div className="practice-share-row"><code aria-label="Practice code">{practice}</code><button className="portal-button" onClick={() => copy('link')}>Copy link</button></div>
      {!finished && <div className="practice-link-status" role="status">{status}</div>}
      {manual === 'link' && <input className="practice-link" aria-label="Practice puzzle link" readOnly value={url.href} onFocus={event => event.target.select()}/>}
    </div>}
    <h2 className="icon-prompt"><span>Find the icon for</span>{answer.name}</h2>
    <div className="icon-grid" role="group" aria-label="Icon choices">
      {choices.map((item, index) => {
        const guess = game.attempts.findIndex(attempt => attempt.id === item.id);
        const revealed = finished && item.id === answer.id;
        const tile = tiles[guess];
        const state = tile?.state ?? (revealed ? 'correct' : '');
        const label = tile || revealed ? `: ${item.name}, ${tile?.label ?? 'Correct icon'}` : '';
        return <button key={item.id} className={`icon-choice ${state}`} aria-label={`Icon ${index + 1}${label}`}
          disabled={finished} aria-disabled={finished || !!tile} onClick={() => {
            if (tile || finished) return;
            setStatus(''); setManual(null);
            setGame(current => makeAttempt(current, item.id));
          }}>
          <ServiceIcon service={item}/>
          {state && <span>{state === 'correct' ? '✓' : state === 'close' ? '≈' : '×'}{tile && guess + 1}</span>}
        </button>;
      })}
    </div>
    <ol className="icon-history" aria-live="polite" aria-label="Guesses">
      {game.attempts.map(({ id }, index) => {
        const item = byId.get(id!)!;
        const tile = tiles[index];
        const { sharedCategories } = guessFeedback(answer.id, id);
        return <li key={id} className={tile.state}><span>{index + 1}</span><ServiceIcon service={item}/>
          <span>{item.name}</span><strong>{tile.label}{tile.state === 'close' && `: ${sharedCategories.join(', ')}`}</strong>
        </li>;
      })}
    </ol>
    {finished && <section ref={result} tabIndex={-1} className="result-panel" aria-label="Game result">
      <div className="answer"><p className="result-score">{won ? `Solved in ${count}/${MAX_ATTEMPTS}` : 'Out of guesses'}</p>
        <div className="answer-icon"><ServiceIcon service={answer}/></div><h2>{answer.name}</h2>
      </div>
      <div className="game-actions result-actions">
        <button className="portal-button primary" onClick={share} disabled={sharing}>Share result</button>
        <button className="portal-button" onClick={() => copy('result')}>Copy result</button>
        <button className="portal-button next-game" onClick={next}>{practice ? 'Play again' : 'Try practice'} →</button>
      </div>
      <div className="share-status" role="status">{status}</div>
      {manual === 'result' && <textarea aria-label="Shareable result" readOnly value={shareValue} onFocus={event => event.target.select()}/>}
    </section>}
    {storageFailed && <p role="status" className="storage-notice">Browser storage is unavailable. Progress can’t be saved.</p>}
  </div>;
}
