import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Bench } from './Bench.tsx';
import { ReleaseLab, SameHeight } from './Experiments.tsx';
import { Notebook } from './Notebook.tsx';
import { paths, type PathId } from './content.ts';
import { loadRecords, persistRecords, type TrialRecord } from './records.ts';
import { Icon } from './ui.tsx';
import type { Quality, Screen } from './scene/Workshop.tsx';

type Page = 'bench' | 'same-height' | 'release' | 'notebook';
const tabs: { id: Page; title: string; icon: string }[] = [
  { id: 'bench', title: 'Bench', icon: 'bench' },
  { id: 'same-height', title: 'Same height', icon: 'comparison' },
  { id: 'release', title: 'Release Lab', icon: 'release' },
  { id: 'notebook', title: 'Notebook', icon: 'notebook' },
];
function route(): Page {
  const hash = location.hash.slice(1);
  return tabs.find(tab => tab.id === hash)?.id ?? (hash === 'design-tools' ? 'same-height' : 'bench');
}

function useOffline() {
  const [status, setStatus] = useState<'ready' | 'preparing' | 'local' | 'failed'>(import.meta.env.PROD ? 'preparing' : 'local');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    if (!('serviceWorker' in navigator)) { setStatus('failed'); return; }
    let alive = true;
    let timeout = 0;
    const arm = () => timeout = window.setTimeout(() => { if (alive) setStatus('failed'); }, 18000);
    const workerUrl = new URL('sw.js', new URL('.', location.href));
    arm();
    navigator.serviceWorker.register(workerUrl).then(async registration => {
      const initial = registration.active ?? registration.installing ?? registration.waiting;
      initial?.addEventListener('statechange', () => {
        if (alive && initial.state === 'redundant' && !registration.active) setStatus('failed');
      });
      await navigator.serviceWorker.ready;
      if (!alive) return;
      clearTimeout(timeout);
      setStatus('ready');
    }).catch(() => { if (alive) { clearTimeout(timeout); setStatus('failed'); } });
    return () => { alive = false; clearTimeout(timeout); };
  }, [attempt]);
  return { status, tryAgain: () => { setStatus('preparing'); retry(n => n + 1); } };
}

function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const container = dialog.current;
    container?.showModal();
    return () => {
      container?.close();
      opener?.focus({ preventScroll: true });
    };
  }, []);
  return <dialog className="modal" ref={dialog} onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="modal-content">
      <div className="modal-title"><h2>{title}</h2><button type="button" className="icon-button" onClick={onClose} aria-label="Close dialog"><Icon name="x" /></button></div>
      {children}
    </div>
  </dialog>;
}

export function App() {
  const [page, setPage] = useState(route);
  const [path, setPath] = useState<PathId>('cbse');
  const [benchView, setBenchView] = useState<Screen>('workshop');
  const [releaseView, setReleaseView] = useState<Screen>('workshop');
  const [quality, setQuality] = useState<Quality>(() => innerWidth < 740 ? 'classroom' : 'studio');
  const [systemMotion, setSystemMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [reduced, setReduced] = useState(false);
  const [project, setProject] = useState(false);
  const [dialog, setDialog] = useState<'settings' | 'model' | null>(null);
  const [forceRequest, setForceRequest] = useState(0);
  const [data, setData] = useState(loadRecords);
  const offline = useOffline();

  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const apply = (event: MediaQueryListEvent) => setSystemMotion(event.matches);
    query.addEventListener('change', apply);
    const change = () => setPage(route());
    window.addEventListener('hashchange', change);
    return () => { query.removeEventListener('change', apply); window.removeEventListener('hashchange', change); };
  }, []);

  const save = useCallback((record: TrialRecord) => {
    setData(previous => {
      if (previous.records.some(existing => existing.id === record.id)) return previous;
      const records = [record, ...previous.records];
      return { records, error: persistRecords(records) };
    });
  }, []);

  function go(next: Page, anchor?: string) {
    setPage(next);
    const hash = anchor ?? next;
    if (location.hash !== `#${hash}`) history.pushState(null, '', `#${hash}`);
    requestAnimationFrame(() => anchor ? document.getElementById(anchor)?.scrollIntoView({ block: 'start' }) : window.scrollTo(0, 0));
  }

  const reduce = reduced || systemMotion;
  return <div className={`app${project ? ' projection' : ''}`}>
    <a className="skip-link" href="#main">Skip to the laboratory</a>
    <header className="topbar">
      <div className="topbar-inner">
        <a className="brand" href="#bench" onClick={event => { event.preventDefault(); go('bench'); }}>
          <span className="brand-icon"><Icon name="flower" size={24} /></span>
          <span><strong>Sakura Atelier</strong><small>The Mechanics Workshop</small></span>
        </a>
        <nav aria-label="Lab sections" className="main-nav">
          {tabs.map(tab => <a key={tab.id} href={`#${tab.id}`} aria-current={page === tab.id ? 'page' : undefined}
            onClick={event => { if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; event.preventDefault(); go(tab.id); }}>
            <Icon name={tab.icon} size={17} />{tab.title}{tab.id === 'notebook' && data.records.length > 0 && <small className="tab-count">{data.records.length}</small>}
          </a>)}
        </nav>
        <div className="global-actions">
          <button type="button" className="icon-button" aria-label={project ? 'Exit projection mode' : 'Projection mode'}
            aria-pressed={project} title="Projection mode" onClick={() => setProject(value => !value)}><Icon name="project" size={20} /></button>
          <button type="button" className="icon-button" aria-label="Display settings" title="Display settings" onClick={() => setDialog('settings')}><Icon name="settings" size={20} /></button>
        </div>
      </div>
    </header>
    <main id="main" className="main-shell" tabIndex={-1}>
      <div className={`lab-heading${page !== 'bench' ? ' compact' : ''}`}>
        {page === 'bench' ? <div><span className="eyebrow lab-kicker"><span /> Simple machines</span>
          <h1>Inclined Plane Lab</h1><p>How does a longer ramp change the force and distance you need to lift a load?</p></div>
          : <div className="lab-crumb"><span className="eyebrow">Inclined Plane Lab</span></div>}
        <label className="path-picker"><span>Learning path</span><div><select aria-label="Learning path" value={path} onChange={event => setPath(event.target.value as PathId)}>
          {Object.entries(paths).map(([id, item]) => <option value={id} key={id}>{item.label}</option>)}
        </select><Icon name="chevron" size={16} /></div></label>
      </div>
      <Bench active={page === 'bench'} path={path} settings={{ view: benchView, setView: setBenchView, quality, reduced: reduce }}
        onSave={save} onCompare={() => go('same-height')} forceRequest={forceRequest} />
      <SameHeight active={page === 'same-height'} onTest={type => {
        if (type === 'forces') { go('bench'); setForceRequest(n => n + 1); }
        if (type === 'release') go('release');
        if (type === 'same-height') go('same-height');
        if (type === 'design') go('same-height', 'design-tools');
      }} />
      <ReleaseLab active={page === 'release'} settings={{ view: releaseView, setView: setReleaseView, quality, reduced: reduce }} onSave={save} />
      {page === 'notebook' && <Notebook records={data.records} error={data.error} onBench={() => go('bench')} />}
      {data.error && page !== 'notebook' && <p className="status-message" role="status">{data.error}</p>}
      <footer className="footer">
        <span><Icon name="flower" size={17} /> Sakura Atelier · The Mechanics Workshop</span>
        <div>
          {offline.status === 'ready' && <span className="offline-ready"><Icon name="check" size={14} /> Ready offline</span>}
          {offline.status === 'preparing' && <span>Preparing offline access</span>}
          {offline.status === 'failed' && <button type="button" className="text-button" onClick={offline.tryAgain}>Retry offline setup</button>}
          <button type="button" className="text-button" onClick={() => setDialog('model')}>Model notes</button>
        </div>
      </footer>
    </main>
    {dialog === 'settings' && <Dialog title="Display settings" onClose={() => setDialog(null)}>
      <label className="select-field">Render quality<select value={quality} onChange={event => setQuality(event.target.value as Quality)}>
        <option value="studio">Studio · detailed lighting</option><option value="classroom">Classroom · lighter shadows</option><option value="lite">Lite · low graphics load</option>
      </select></label>
      <div className="dialog-toggles">
        <label className="toggle-label"><input type="checkbox" checked={reduce} disabled={systemMotion} onChange={event => setReduced(event.target.checked)} /> Reduce decorative motion</label>
        <label className="toggle-label"><input type="checkbox" checked={project} onChange={event => setProject(event.target.checked)} /> Projection mode</label>
      </div>
      <p>Use 2D for a lighter interactive view. Every view shares the same apparatus and trial.</p>
    </Dialog>}
    {dialog === 'model' && <Dialog title="Model notes" onClose={() => setDialog(null)}>
      <div className="model-notes">
        <h3>Geometry and contact</h3><p>End-to-end travel is L. The vertical rise h = L sin θ and the horizontal run x = L cos θ. Small deck extensions support the full payload at each endpoint. The contact centre shifts along the deck by c tan(θ/2) so the centre of mass starts at the same absolute height for every route.</p>
        <h3>Steady pull</h3><p>The pull is parallel to the surface. With uphill positive, N = P cos θ and the steady effort is P sin θ + μₖN. Ideal wheels have negligible rolling resistance and rotational inertia. The handle controls progress through this constant-speed model. Force Limit first checks the static breakaway threshold. Gauge offset and least count affect the indicated and recorded reading.</p>
        <h3>Release</h3><p>Gravity uses g = 9.81 m/s². The parked brake carries the downslope demand beyond static friction. After release, static friction balances the downslope force up to μₛN. If it slips, acceleration is −g(sin θ − μₖ cos θ). The solution uses analytic constant acceleration and ends pre-impact.</p>
        <h3>Energy and ratios</h3><p>Steady input work equals the rise in potential energy plus heat. Release converts the loss of potential energy into kinetic energy and heat. At zero rise or zero input the lift ratios show a dash when undefined. The 100 N scale can go over range.</p>
        <h3>Curriculum references</h3><ul>
          <li><a href="https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart1/ScienceSt_SecP1_2026-27.pdf" target="_blank" rel="noreferrer">CBSE Science Standard 2026–27</a></li>
          <li><a href="https://epathshala.ncert.gov.in/topicc.php?id=0906&amp;ln=en&amp;type=" target="_blank" rel="noreferrer">NCERT Exploration, Chapter 7, Activity 7.3</a></li>
          <li><a href="https://cisce.org/wp-content/uploads/2025/03/10.-Physics.pdf" target="_blank" rel="noreferrer">CISCE Physics, ICSE 2027</a></li>
          <li><a href="https://openstax.org/books/physics/pages/9-3-simple-machines" target="_blank" rel="noreferrer">OpenStax · Simple Machines</a></li>
          <li><a href="https://openstax.org/books/college-physics-2e/pages/5-1-friction" target="_blank" rel="noreferrer">OpenStax · Friction</a></li>
        </ul>
      </div>
    </Dialog>}
  </div>;
}
