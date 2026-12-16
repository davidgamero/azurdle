import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { byId, shortName } from './catalog';
import { Chances, useWeavePlayed } from './components';
import { GroupIcon, useGroupAnimation } from './grouping';
import { shuffle, type Mode } from './game';
import { Portal, useDailyRecords } from './Portal';
import { load, save } from './storage';
import { anotherIndex, boards, check, dailyIndex, finished, readRound, start, toggle, weaveNumber, type Round } from './weave';
import './styles.css';
import './weave.css';

function WeaveService({ id }: { id: string }) {
  const service = byId.get(id)!;
  const name = shortName(service);
  return <><GroupIcon service={service} label={name} base="../"/><span>{name}</span></>;
}

function WeaveHelp() {
  return <>
    <h2>Find four hidden threads.</h2>
    <p>Pick four services and press <strong>Check thread</strong>. Look for similar jobs, words hidden in names, or patterns in the letters you see.</p>
    <p>Three belong together? Swap one. Each new incorrect set costs a circle. Four misses reveal the remaining threads. Repeating a miss costs nothing.</p>
    <p>Daily puzzles change at 00:00 UTC. Choose <strong>Game → Practice</strong> to resume practice or <strong>New practice</strong> to start another board. Only daily games count toward your streak.</p>
    <p className="fine-print">Cloud Weave by Scott Hanselman.</p>
  </>;
}

function practiceIndex() {
  const index = Number(new URLSearchParams(location.search).get('board')) - 1;
  return Number.isInteger(index) && boards[index] ? index : null;
}

function WeavePage() {
  const { date, records, record } = useDailyRecords('weave:records');
  const { played, markPlayed } = useWeavePlayed();
  const [practice, setPractice] = useState(practiceIndex);
  const last = useRef(Number(load('weave:last') ?? -1));
  const rounds = useRef(new Map<string, Round>());
  const index = practice ?? dailyIndex(Date.parse(date));
  const key = practice === null ? `weave:daily:${date}` : `weave:practice:${index}`;
  useEffect(() => {
    const restore = () => setPractice(practiceIndex());
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  useEffect(() => {
    if (practice !== null) { last.current = practice; save('weave:last', practice); }
  }, [practice]);
  function navigate(next: number | null) {
    const url = new URL(location.href);
    if (next === null) url.searchParams.delete('board');
    else url.searchParams.set('board', String(next + 1));
    if (url.href !== location.href) history.pushState(null, '', url);
    setPractice(next);
  }
  function newPractice() {
    const next = anotherIndex(index);
    rounds.current.set(`weave:practice:${next}`, start(next));
    navigate(next);
  }
  function switchMode(mode: Mode) {
    if (mode === 'daily') navigate(null);
    else if (boards[last.current]) navigate(last.current);
    else newPractice();
  }
  return <Portal active="weave" playedWeave={played} mode={practice === null ? 'daily' : 'practice'} date={date}
    number={weaveNumber(date)} records={records} switchMode={switchMode} newPractice={newPractice} help={<WeaveHelp/>}>
    <WeaveRound key={key} daily={practice === null} initial={() => rounds.current.get(key) ?? readRound(load(key), index)}
      markPlayed={markPlayed} newPractice={newPractice} onSave={round => {
        rounds.current.set(key, round);
        if (practice === null && finished(round)) {
          const won = round.solved.length === 4;
          record({ date, won, attempts: won ? round.misses.length + 1 : 4 });
        }
        return save(key, round);
      }}/>
  </Portal>;
}

type RoundProps = {
  daily: boolean; initial: () => Round; onSave: (round: Round) => boolean;
  markPlayed: () => void; newPractice: () => void;
};

function WeaveRound({ daily, initial, onSave, markPlayed, newPractice }: RoundProps) {
  const [round, setRound] = useState(initial);
  const [storageFailed, setStorageFailed] = useState(false);
  useLayoutEffect(() => { setStorageFailed(!onSave(round)); }, [round]);
  const { index, selected, solved, misses, tiles } = round;
  const over = finished(round);
  const status = useRef<HTMLParagraphElement>(null);
  const groups = boards[index];
  const revealed = [...solved, ...groups.map((_, i) => i).filter(i => over && !solved.includes(i))];
  const { panel, capture } = useGroupAnimation(solved.length);
  const [fade, setFade] = useState<'out' | 'in' | null>(null);
  function rearrange() {
    setRound({ ...round, tiles: shuffle(tiles, true) });
  }
  const [toast, setToast] = useState('');
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2000);
    return () => window.clearTimeout(timer);
  }, [toast, round]);

  function submit() {
    const next = check(round);
    markPlayed();
    if (next.solved.length > solved.length) capture();
    setToast(next.selected.length && !finished(next) ? next.message : '');
    setRound(next);
    if (finished(next)) status.current?.focus();
  }

  return <div className="game-content connect weave" ref={panel}>
    <header className="game-heading"><h1 className="sr-only">Cloud Weave</h1>
      <span className="attempt-counter">{solved.length}/4 woven</span>
      <Chances label="Misses left" remaining={4 - misses.length} total={4}/>
    </header>
    {!over && <p>Pick four services that share a thread. Look for common jobs, words or even letters.</p>}
    <p role="status" ref={status} tabIndex={-1} className={over ? 'connect-result' : 'sr-only'}>{round.message}</p>
    <div aria-hidden="true" className="connect-toast">{toast}</div>
    {revealed.map(i => <section key={i} className="connection" data-color={i} tabIndex={-1} aria-label={groups[i].title}>
      <h2>{groups[i].title}</h2>
      {!solved.includes(i) && <p className="revealed-group">Revealed after four misses</p>}
      <div className="connection-services">{groups[i].ids.map(id =>
        <div key={id} data-service={id}><WeaveService id={id}/></div>)}</div>
    </section>)}
    {!over && <>
      <div className="weave-list connect-tiles" role="group" aria-label="Available services"
        data-fade={fade ?? undefined} inert={!!fade} onAnimationEnd={event => {
          if (event.target !== event.currentTarget) return;
          if (fade === 'out') {
            rearrange();
            setFade('in');
          } else setFade(null);
        }}>
        {tiles.map(id => {
          const name = shortName(byId.get(id)!);
          return <button key={id} data-service={id} data-long={name.length > 22} aria-label={name} aria-pressed={selected.includes(id)}
            disabled={selected.length === 4 && !selected.includes(id)} onClick={() => { setToast(''); setRound(toggle(round, id)); }}>
            <WeaveService id={id}/>
          </button>;
        })}
      </div>
      <div className="connect-controls"><div className="connect-buttons">
        <button className="portal-button" aria-disabled={!!fade} onClick={() => {
          if (fade) return;
          if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) rearrange();
          else setFade('out');
        }}>Shuffle</button>
        <button className="portal-button" disabled={!!fade || !selected.length} onClick={() => { setToast(''); setRound({ ...round, selected: [], message: 'Selection cleared.' }); }}>Clear</button>
        <button className="portal-button primary" disabled={!!fade || selected.length !== 4} onClick={submit}>Check thread ({selected.length}/4)</button>
      </div></div>
    </>}
    {over && <div className="connect-result">
      <button className="portal-button primary" onClick={newPractice}>{daily ? 'Try practice' : 'Play again'} →</button>
      {daily && <p className="next-puzzle">Next daily at 00:00 UTC</p>}
    </div>}
    {storageFailed && <p className="storage-notice">Storage unavailable. Progress won’t be saved.</p>}
  </div>;
}

createRoot(document.getElementById('root')!).render(<WeavePage />);
