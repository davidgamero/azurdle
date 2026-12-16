import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { byId, shortName } from './catalog';
import { Chances, GameTabs, useWeavePlayed } from './components';
import { GroupIcon, useGroupAnimation } from './grouping';
import { shuffle } from './game';
import { anotherIndex, boards, check, dailyIndex, finished, start, toggle } from './weave';
import './styles.css';
import './weave.css';

function WeaveService({ id }: { id: string }) {
  const service = byId.get(id)!;
  const name = shortName(service);
  return <><GroupIcon service={service} label={name} base="../"/><span>{name}</span></>;
}

function WeavePage() {
  const [daily, setDaily] = useState(() => start(dailyIndex()));
  const [practice, setPractice] = useState<ReturnType<typeof start> | null>(null);
  const { played, markPlayed } = useWeavePlayed();
  const round = practice ?? daily;
  const setRound = practice ? setPractice : setDaily;
  useEffect(() => {
    const refresh = () => {
      const today = dailyIndex();
      setDaily(previous => previous.index === today ? previous : start(today));
    };
    const timer = window.setInterval(refresh, 1000);
    return () => window.clearInterval(timer);
  }, []);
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

  return <div className="portal-app">
    <header className="portal-header"><div className="portal-header-inner">
      <a className="brand weave-home" href="../"><img src="../favicon.svg" alt=""/><span>Azurdle<span className="weave-domain">.cloud</span></span></a>
      <span className="weave-mode">{practice ? 'Practice' : 'Daily (UTC)'} · Board {index + 1}</span>
    </div></header>
    <main className="game-panel connect-panel weave">
      <GameTabs active="weave" playedWeave={played}/>
      <div className="game-content connect" ref={panel}>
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
        <div className="weave-modes">
          {practice && <button className="portal-button" disabled={!!fade} onClick={() => { setToast(''); setPractice(null); panel.current?.scrollIntoView(); }}>Back to daily</button>}
          <button className="portal-button" disabled={!!fade} onClick={() => {
            setToast(''); setPractice(start(anotherIndex(index))); panel.current?.scrollIntoView();
          }}>Random board</button>
        </div>
        <footer>Service names from the <a href="https://azure.microsoft.com/en-us/products/">Azure product directory</a> via Azurdle. Independent game, not endorsed by Microsoft.</footer>
      </div>
    </main>
  </div>;
}

createRoot(document.getElementById('root')!).render(<WeavePage />);
