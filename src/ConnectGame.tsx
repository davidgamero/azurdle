import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { DailyRecord } from './game';
import { byId, displayName, type Service } from './catalog';
import { Chances, ServiceIcon } from './components';
import { boards, canCheck, connectNumber, missLimit, restoreChecks, score } from './connect';

export function ConnectHelp() {
  return <>
    <h2>Find the hidden connections.</h2>
    <p>Select four Azure services that share a common purpose and press Check. Solve the groups in any order. Each correct set reveals its theme and an explanation.</p>
    <p>“One away” means three picks belong together. Swap one service and try again. Three solved groups complete the last one automatically. Five misses reveal the solution.</p>
    <p>Daily boards rotate at 00:00 UTC. Practice lets you choose any board without affecting your streak.</p>
  </>;
}

// Keep the full product name available to assistive technology on small tiles.
const compactLabels: Record<string, string> = {
  'azure-managed-instance-for-apache-cassandra': 'Managed Cassandra',
  'azure-infrastructure-resiliency-manager': 'Resiliency Manager',
  'azure-kubernetes-service-aks': 'AKS',
  'azure-resource-manager-templates': 'ARM templates',
  'azure-web-application-firewall': 'Web App Firewall',
  'azure-database-migration-service': 'Database Migration',
  'azure-database-for-postgresql': 'PostgreSQL',
  'azure-document-intelligence-in-foundry-tools': 'Document AI',
  'azure-ai-immersive-reader': 'Immersive Reader',
  'azure-multicloud-interconnect': 'Multi-cloud Link',
  'azure-deployment-environments': 'Deploy Envs',
  'azure-kubernetes-fleet-manager': 'K8s Fleet Manager',
  'azure-virtual-network-manager': 'VNet Manager',
  'content-safety-in-foundry-control-plane': 'Content Safety',
  'data-science-virtual-machines': 'Data Science VMs',
  'observability-in-foundry-control-plane': 'Foundry Monitoring',
  'sql-server-on-azure-virtual-machines': 'SQL Server on VMs',
  'update-management-center': 'Update Manager',
  'defender-external-attack-surface-management': 'Defender EASM',
  'github-advanced-security': 'GitHub Adv. Security',
  'github-advanced-security-for-azure-devops': 'GHAS for DevOps',
  'virtual-machine-scale-sets': 'VM Scale Sets',
};

// Prefer meaningful word breaks over orphaned letters on narrow phones.
const breaks: Record<string, string> = {
  Application: 'Appli\u00adcation', Attestation: 'Attes\u00adtation', Blueprints: 'Blue\u00adprints',
  Cassandra: 'Cas\u00adsandra', Communication: 'Communi\u00adcation', Computer: 'Com\u00adputer',
  Databricks: 'Data\u00adbricks', Dedicated: 'Dedi\u00adcated', Document: 'Docu\u00adment',
  DocumentDB: 'Docu\u00admentDB', Embedded: 'Em\u00adbedded', Enterprise: 'Enter\u00adprise',
  ExpressRoute: 'Express\u00adRoute', HDInsight: 'HD\u00adInsight', Immersive: 'Immer\u00adsive',
  Language: 'Lan\u00adguage', Management: 'Manage\u00adment', Notification: 'Notifi\u00adcation',
  OpenShift: 'Open\u00adShift', Operations: 'Oper\u00adations', Playwright: 'Play\u00adwright',
  PostgreSQL: 'Postgre\u00adSQL', Protection: 'Pro\u00adtection', Resiliency: 'Resil\u00adiency',
  templates: 'tem\u00adplates', Translator: 'Trans\u00adlator',
};

function TileContent({ service }: { service: Service }) {
  const name = displayName(service);
  const label = compactLabels[service.id] ?? name.replace(/^Microsoft (Azure )?/, '')
    .replace(/ in Foundry (Models|Tools)$/, '').replace(/ \(formerly Azure AD\)$/, '');
  const initials = label.split(/\s+/).filter(word => word !== 'for').map(word => word[0]).join('').toUpperCase();
  return <>
    {service.playable ? <ServiceIcon service={service}/> : <span className="connect-monogram" aria-hidden="true">{initials}</span>}
    <span className="connect-name">{name}</span><span className="connect-short">{label.split(' ').map(word => breaks[word] ?? word).join(' ')}</span>
  </>;
}

function shuffle(ids: string[]) {
  const result = [...ids];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const savePrefix = 'azconnect:v1:';
export const connectPlayedKey = 'azconnect:played';

export function hasPlayedConnect() {
  try {
    if (localStorage.getItem(connectPlayedKey)) return true;
    // Earlier versions saved an empty array even when someone only opened a board.
    return Object.keys(localStorage).some(key => {
      if (!key.startsWith(savePrefix)) return false;
      try {
        const history = JSON.parse(localStorage.getItem(key) ?? 'null');
        return Array.isArray(history) && history.length > 0;
      } catch { return false; }
    });
  } catch { return false; }
}

type Props = {
  date: string; index: number; daily: boolean; openBoard: (index: number) => void;
  next: () => void; onRecord: (record: DailyRecord) => void; onPlayed: () => void;
};

export function ConnectGame({ date, index, daily, openBoard, next, onRecord, onPlayed }: Props) {
  const board = boards[index];
  const key = `${savePrefix}${daily ? date : `practice:${index}`}`;
  const [checks, setChecks] = useState(() => {
    try { return restoreChecks(board, localStorage.getItem(key)); } catch { return []; }
  });
  const { solved, matches, misses, won, finished, remaining } = score(board, checks);
  const [picked, setPicked] = useState<string[]>([]);
  const [order, setOrder] = useState(() => shuffle(remaining));
  const [notice, setNotice] = useState('');
  const [manual, setManual] = useState('');
  const [storageFailed, setStorageFailed] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<string, DOMRect>());
  const [toast, setToast] = useState('');
  const revealed = [...solved, ...board.map((_, i) => i).filter(i => finished && !solved.has(i))];
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2000);
    return () => window.clearTimeout(timer);
  }, [toast, checks]);

  // Center each service over its original tile before moving it into the bar.
  useLayoutEffect(() => {
    const root = panel.current;
    if (!root || !positions.current.size) return;
    const rows = [...root.querySelectorAll<HTMLElement>('.connection')];
    const target = rows[solved.size - 1];
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const item of root.querySelectorAll<HTMLElement>('[data-service]')) {
        const from = positions.current.get(item.dataset.service!);
        if (!from) continue;
        const to = item.getBoundingClientRect();
        const x = from.left - to.left + (from.width - to.width) / 2;
        const y = from.top - to.top + (from.height - to.height) / 2;
        const scale = Math.min(1, from.width / to.width, from.height / to.height);
        item.animate([
          { transform: `translate(${x}px, ${y}px) scale(${scale})` },
          { transform: 'none' },
        ], { duration: 440, easing: 'cubic-bezier(.2,.75,.25,1)' });
      }
      for (const row of rows.slice(solved.size - 1)) {
        row.querySelector('h2')?.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 300, duration: 200, fill: 'backwards' });
      }
    }
    positions.current.clear();
  }, [checks]);
  const link = new URL(daily ? '?game=azconnect' : `?game=azconnect&board=${index + 1}`, location.href).href;
  const title = daily ? `AzConnect #${connectNumber(date)}` : `AzConnect practice #${index + 1}`;
  const result = `${title} · ${won ? 4 : solved.size}/4\n${matches.map(n => n === 4 ? '🔗' : `${n}/4`).join(' ')}`;
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(checks)); } catch { setStorageFailed(true); }
    // Store wins in the five existing distribution bins (zero through four misses).
    if (daily && finished) onRecord({ date, won, attempts: won ? misses + 1 : missLimit });
  }, [checks, key, daily, finished, date, won, misses]);

  function check() {
    const attempt = { ids: picked };
    if (!canCheck(board, checks, attempt)) return;
    if (!checks.length) {
      onPlayed();
      try { localStorage.setItem(connectPlayedKey, 'true'); } catch { setStorageFailed(true); }
    }
    const updated = [...checks, attempt];
    const state = score(board, updated);
    setChecks(updated);
    const count = state.matches.at(-1);
    if (count === 4) {
      panel.current?.querySelectorAll<HTMLElement>('.connect-tiles button').forEach(tile => {
        positions.current.set(tile.dataset.service!, tile.getBoundingClientRect());
      });
      setPicked([]); setNotice(''); setToast('');
    } else {
      setToast(count === 3 ? 'One away' : 'Try another combination');
      if (state.finished) panel.current?.scrollIntoView({ block: 'start' });
    }
  }
  async function copy(value: string) {
    setManual('');
    try { await navigator.clipboard.writeText(value); setNotice('Copied!'); }
    catch { setManual(value); setNotice('Select and copy below.'); }
  }
  async function share() {
    if (navigator.share) {
      try { await navigator.share({ text: result, url: link }); setNotice('Shared!'); return; }
      catch (error) { if (error instanceof Error && error.name === 'AbortError') return; }
    }
    await copy(`${result}\n${link}`);
  }
  const duplicate = picked.length === 4 && !canCheck(board, checks, { ids: picked });
  return <div className="game-content connect" ref={panel}>
    <div role="status" className="connect-toast">{toast}</div>
    <header className="game-heading"><h1 className="sr-only">AzConnect</h1>
      <span className="attempt-counter">{won ? 4 : solved.size}/4 connected</span>
      <Chances label="Misses left" remaining={missLimit - misses} total={missLimit}/>
    </header>
    {!daily && <div className="practice-share-row">
      <select aria-label="Practice board" className="portal-button" value={index} onChange={e => openBoard(Number(e.target.value))}>
        {boards.map((_, i) => <option key={i} value={i}>Board {i + 1} of {boards.length}</option>)}
      </select>
      <button className="portal-button" onClick={() => copy(link)}>Copy link</button>
    </div>}
    {!finished && <p>Find four services that share a common purpose.</p>}
    {revealed.map(i => {
      const group = board[i];
      return <section className="connection" data-color={i} key={i} tabIndex={-1} aria-label={group.label}>
        <h2>{group.label}</h2>
        {!won && !solved.has(i) && <p className="revealed-group">Revealed after five misses</p>}
        <div className="connection-services">{group.serviceIds.map(id => {
          const service = byId.get(id)!;
          return <div key={id} data-service={id} title={service.name}><TileContent service={service}/></div>;
        })}</div>
        <details><summary>Why they connect</summary><p>{group.explanation}</p></details>
      </section>;
    })}
    {finished ? <section className="connect-result" aria-label="Game result">
      <h2>{won ? 'All themes connected!' : 'Five misses — here are the connections'}</h2>
      <div className="game-actions result-actions">
        <button className="portal-button primary" onClick={share}>Share result</button>
        <button className="portal-button" onClick={() => copy(`${result}\n${link}`)}>Copy result</button>
        <button className="portal-button next-game" onClick={next}>{daily ? 'Try practice' : 'Next board'} →</button>
      </div>
      {daily ? <p className="next-puzzle">Next daily at 00:00 UTC</p> : <button className="portal-button" onClick={() => {
        setChecks([]); setPicked([]); setNotice(''); setToast(''); setManual(''); setOrder(shuffle(board.flatMap(g => g.serviceIds)));
      }}>Replay board</button>}
    </section> : <>
      <div className="connect-tiles" role="group" aria-label="Unconnected Azure services">
        {order.filter(id => remaining.includes(id)).map(id => {
          const selected = picked.includes(id);
          const service = byId.get(id)!;
          return <button key={id} data-service={id} aria-label={displayName(service)} title={service.name} aria-pressed={selected} disabled={!selected && picked.length === 4} onClick={() => {
            setPicked(selected ? picked.filter(value => value !== id) : [...picked, id]); setNotice(''); setToast('');
          }}><TileContent service={service}/></button>;
        })}
      </div>
    </>}
    <div className="connect-controls">
      <div role="status">{notice || (duplicate ? 'Already checked. Try a different set.' : '')}</div>
      {manual && <textarea aria-label="Copy manually" className="practice-link" readOnly value={manual} onFocus={event => event.target.select()}/>}
      {!finished && <div className="connect-buttons">
        <button className="portal-button" onClick={() => setOrder(shuffle(order))}>Shuffle</button>
        <button className="portal-button" onClick={() => { setPicked([]); setNotice(''); setToast(''); }}>Clear</button>
        <button className="portal-button primary" disabled={picked.length !== 4 || duplicate} onClick={check}>Check {picked.length}/4</button>
      </div>}
    </div>
    {storageFailed && <p role="status">Storage unavailable. Progress won’t be saved.</p>}
  </div>;
}
