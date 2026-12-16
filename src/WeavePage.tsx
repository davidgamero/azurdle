import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { byId, shortName } from './game';
import { anotherIndex, boards, check, dailyIndex, finished, start, toggle } from './weave';
import './styles.css';
import './weave.css';

const label = (id: string) => shortName(byId.get(id)!);

function WeavePage() {
  const [daily] = useState(() => dailyIndex());
  const [round, setRound] = useState(() => start(daily));
  const { index, selected, solved, misses, tiles } = round;
  const over = finished(round);
  const status = useRef<HTMLParagraphElement>(null);
  const groups = boards[index];
  const revealed = over ? groups.map((_, i) => i) : solved;

  return <>
    <header className="portal-header"><div className="portal-header-inner">
      <a className="weave-home" href="../">Azurdle</a>
      <span>{index === daily ? 'Daily (UTC)' : 'Practice'} · Board {index + 1}</span>
    </div></header>
    <main className="weave">
      <h1>Cloud Weave</h1>
      <p>Find four threads of four Azure services. Think about their jobs, the words in their names, or even the letters.</p>
      <div className="weave-bar">
        <strong>{solved.length}/4 woven · {misses.length}/4 mistakes</strong>
        <button onClick={() => {
          setRound(start(anotherIndex(index)));
          status.current?.focus();
        }}>Random board</button>
      </div>
      <p role="status" tabIndex={-1} ref={status}>{round.message}</p>
      {!over && <>
        <div className="weave-list" role="group" aria-label="Available services">
          {tiles.map(id => <button key={id} aria-label={label(id)} aria-pressed={selected.includes(id)}
            onClick={() => setRound(toggle(round, id))}>{label(id)}</button>)}
        </div>
        <div className="weave-actions">
          <button disabled={!selected.length} onClick={() => setRound({ ...round, selected: [], message: 'Selection cleared.' })}>Clear</button>
          <button disabled={selected.length !== 4} onClick={() => {
            const next = check(round);
            setRound(next);
            if (finished(next) || !next.selected.length) status.current?.focus();
          }}>Check thread ({selected.length}/4)</button>
        </div>
      </>}
      {revealed.map(i => <section key={i}>
        <strong>{solved.includes(i) ? 'Woven' : 'Revealed'} · {groups[i].title}</strong>
        <p>{groups[i].ids.map(label).join(' · ')}</p>
      </section>)}
      <footer>Service names from the <a href="https://azure.microsoft.com/en-us/products/">Azure product directory</a> via Azurdle. Independent game, not endorsed by Microsoft.</footer>
    </main>
  </>;
}

createRoot(document.getElementById('root')!).render(<WeavePage />);
