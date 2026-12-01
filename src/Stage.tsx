import { lazy, Suspense, useEffect, useState } from 'react';
import type { Screen, Quality } from './scene/Workshop.tsx';
const Workshop = lazy(() => import('./scene/Workshop.tsx'));
import { ExactDiagram } from './Diagram.tsx';
import { format, type Setup, type Reading } from './physics.ts';
import { Icon } from './ui.tsx';

type StageProps = {
  setup: Setup; progress: number; view: Screen; setView: (view: Screen) => void;
  quality: Quality; reduced: boolean; gauge: Reading | null; footEnabled: boolean; pullEnabled: boolean;
  onRun: (run: number) => void; onPull: (progress: number) => void; opening: boolean; setOpening: (play: boolean) => void;
  showInstrument: boolean; engagement: number; forceMode: 'steady' | 'held' | 'release'; caption: string;
  forceHidden?: boolean;
};

export function Stage(props: StageProps) {
  const [failed, setFailed] = useState(false);
  const [components, setComponents] = useState(false);
  const [tune, reset] = useState(0);
  const { setup, progress, view, setView, opening, setOpening, reduced } = props;
  const actualView = failed && (view === 'workshop' || view === 'side') ? 'diagram' : view;
  const diagram = actualView === 'diagram' || actualView === 'forces';
  const film = opening && !reduced && !failed;
  const activeView = film ? 'workshop' : actualView;
  const options = [
    { id: 'workshop', label: '3D Bench', icon: 'box' },
    { id: 'side', label: 'Side', icon: 'side' },
    { id: 'forces', label: 'Forces', icon: 'rulers' },
    { id: 'diagram', label: '2D', icon: 'bench' },
  ] as const;
  useEffect(() => {
    if (!film) return;
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpening(false);
    }
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [film, setOpening]);
  return <section className="stage" aria-label="Interactive apparatus">
    <div className="stage-window" data-view={activeView}>
      {diagram && !film
        ? <ExactDiagram setup={setup} progress={progress} arrows={actualView === 'forces' && !props.forceHidden} components={components}
          forceMode={props.forceMode} footEnabled={props.footEnabled} pullEnabled={props.pullEnabled} showInstrument={props.showInstrument}
          onRun={props.onRun} onPull={props.onPull} />
        : <Suspense fallback={<div className="stage-loading" role="status">Preparing the bench</div>}><Workshop setup={setup} progress={progress} view={activeView} quality={props.quality} reduced={reduced} opening={film}
          showInstrument={props.showInstrument} engagement={props.engagement} footEnabled={props.footEnabled} pullEnabled={props.pullEnabled}
          tune={tune} onRun={props.onRun} onPull={props.onPull} onFilmEnd={() => setOpening(false)}
          onFailure={() => { setFailed(true); setOpening(false); setView('diagram'); }} /></Suspense>}
      <div className="stage-toolbar">
        {!film ? <>
          <div className="view-switch" role="group" aria-label="Apparatus view">
            {options.map(option => <button type="button" key={option.id} aria-pressed={activeView === option.id}
              disabled={failed && (option.id === 'workshop' || option.id === 'side')} onClick={() => setView(option.id)}>
              <Icon name={option.icon} size={15} />{option.label}</button>)}
          </div>
          <button className="scene-icon-button" type="button" aria-label="Reset apparatus camera"
            title="Reset apparatus camera" onClick={() => { setView(failed ? 'diagram' : 'workshop'); reset(v => v + 2); }}>
            <Icon name="reset" size={17} />
          </button>
        </> : <button className="scene-icon-button skip-film" type="button" onClick={() => setOpening(false)}>Skip opening <Icon name="x" size={16} /></button>}
      </div>
      {props.gauge && !film && <div className="gauge-hud" aria-label={props.gauge.over ? 'Balance over range' : `Spring balance reads ${props.gauge.rounded} newtons`}>
        <span><Icon name="gauge" size={15} /> Spring balance</span>
        <b>{props.gauge.over ? 'Over range' : format(props.gauge.rounded, 1)} {!props.gauge.over && <small>N</small>}</b>
      </div>}
      {film && <div className="film-title"><span>SAKURA ATELIER</span><strong>Inclined Plane Lab</strong></div>}
    </div>
    <div className="stage-caption">
      <div><span>{film ? 'Opening film · same load, same height' : props.caption}</span>
        {failed && <small className="fallback-status" role="status">WebGL unavailable · interactive diagram active</small>}</div>
      {actualView === 'forces' && !props.forceHidden && !film &&
        <label className="toggle-label"><input type="checkbox" checked={components} onChange={event => setComponents(event.target.checked)} /> Gravity components</label>}
      {!diagram && !opening && !reduced && props.showInstrument &&
        <button type="button" className="text-button" onClick={() => setOpening(true)}><Icon name="play" size={13} /> Opening film</button>}
    </div>
  </section>;
}
