import { useEffect, useRef, useState } from 'react';
import { caseSetup, cases, changeGeometry, clamp, defaultSetup, format, geometry, maxAngle, releaseAt, releaseModel, releaseSetup, steady, surfaces, type Setup, type Surface } from './physics.ts';
import { MiniRig } from './Diagram.tsx';
import { Chart } from './Chart.tsx';
import { Stage } from './Stage.tsx';
import { Choice, Energy, Icon, Metric, NumberControl, PanelTitle } from './ui.tsx';
import { misconceptions } from './content.ts';
import { newId, type ReleaseRecord } from './records.ts';
import type { Quality, Screen } from './scene/Workshop.tsx';

export function SameHeight({ active, onTest }: { active: boolean; onTest: (type: (typeof misconceptions)[number]['test']) => void }) {
  const [prediction, setPrediction] = useState<string>('');
  const [revealed, setRevealed] = useState(false);
  const [teacher, setTeacher] = useState(false);
  const [progress, setProgress] = useState(1);
  const [hintLevel, setHintLevel] = useState<Record<string, number>>({});
  return <section hidden={!active} className="experiment-page">
    <div className="experiment-lead">
      <PanelTitle label="Guided investigation" title="Same load, same height">Compare a straight lift and three ideal ramps. The payload weighs 60 N and rises 0.30 m on every route.</PanelTitle>
      <div className="experiment-invariant"><Metric name="Payload" unit="N">60</Metric><Metric name="Fixed rise" unit="m">0.30</Metric></div>
    </div>
    {!revealed ? <div className="prediction-card">
      <fieldset className="prediction-list"><legend>Which route needs the smallest pull?</legend>
        {cases.map((c, i) => <label key={c.label}><input type="radio" name="comparison-prediction" value={i} checked={prediction === String(i)} onChange={event => setPrediction(event.target.value)} /> {c.label}</label>)}
      </fieldset>
      <div className="inline-actions"><button className="primary" disabled={!prediction} onClick={() => setRevealed(true)}>Reveal measurements</button>
        <button className="text-button" onClick={() => { setTeacher(true); setRevealed(true); }}>Teacher reveal</button></div>
    </div> : <div className="comparison-progress">
      <div><strong>Linked progress</strong><p>{teacher ? 'Teacher demonstration. ' : prediction === '3' ? 'Your prediction matches the measurements. ' : 'Use the force arrows to revise your prediction. '}All four loads are at the same fraction of their route.</p></div>
      <NumberControl label="Path progress" value={progress * 100} units="%" range={[0, 100]} step={1} decimals={0} onValue={value => setProgress(value / 100)} />
      <button className="text-button" onClick={() => { setRevealed(false); setTeacher(false); setPrediction(''); }}>Predict again</button>
    </div>}
    <div className="compare-grid">
      {cases.map((sample, i) => {
        const setup = caseSetup(i);
        const m = steady(setup, progress);
        return <article className="route-card" key={sample.label}>
          <h3><Icon name={i === 0 ? 'lift' : 'bench'} />{sample.label}</h3>
          <span className="route-sub">{format(geometry(setup).length)} m route</span>
          {revealed ? <>
            <MiniRig setup={setup} progress={progress} />
            <div className="route-readings">
              <Metric name="Effort" unit="N">{format(m.force, 0)}</Metric><Metric name="Travel" unit="m">{format(m.distance)}</Metric>
              <Metric name="Rise" unit="m">{format(m.rise)}</Metric></div>
            <Energy input={m.input} useful={m.useful} loss={m.dissipated} max={18} />
          </> : <MiniRig setup={setup} progress={0} revealed={false} />}
        </article>;
      })}
    </div>
    {revealed && <p className="science-note">At the endpoint each ideal route adds 18 J of gravitational potential energy. Compare force × travel at any position on the shared progress control.</p>}
    <Design />
    <section className="claims">
      <PanelTitle label="Check your reasoning" title="Test five claims">Use a diagram first, then bring in an equation and compare it with the experiment.</PanelTitle>
      <div className="claim-list">{misconceptions.map(item => {
        const count = hintLevel[item.id] ?? 0;
        return <details key={item.id} className="claim"><summary>{item.claim}<Icon name="plus" size={16} /></summary>
          <div className="claim-content">
            <p>{item.diagramHint}</p>
            {count >= 1 && <p className="equation">{item.equationHint}</p>}
            {count >= 2 && <p>{item.explanation}</p>}
            <div className="inline-actions">
              {count < 2 && <button className="secondary" onClick={() => setHintLevel({ ...hintLevel, [item.id]: count + 1 })}>{count === 0 ? 'Show equation hint' : 'Show explanation'}</button>}
              <button className="text-button" onClick={() => onTest(item.test)}>Open experiment</button>
            </div>
          </div>
        </details>;
      })}</div>
    </section>
  </section>;
}

function Design() {
  const [length, setLength] = useState(0);
  const [rough, setRough] = useState(false);
  const [tested, setTested] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonChecked, setReasonChecked] = useState(false);
  const setup: Setup = { ...defaultSetup, payload: rough ? 'crate' : 'cart', surface: rough ? 'rough' : 'ideal', length: length || 1.2, limitMode: true, effortLimit: 18 };
  const result = steady(setup);
  const fits = setup.length <= 1.30 + 1e-9;
  const sustains = result.force <= 18 + 1e-9;
  function test() {
    if (length <= 0) return;
    setTested(true);
    if (!rough && fits && sustains) setUnlocked(true);
  }
  return <section className="design-card" id="design-tools">
    <div>
      <PanelTitle label="Design challenge" title="The 18 N limit">Lift the same 60 N load through 0.30 m with a board no longer than 1.30 m and 18 N of available effort.</PanelTitle>
      <div className="design-options">
        {cases.slice(1).map(sample => <button className="secondary" key={sample.length} aria-pressed={length === sample.length}
          onClick={() => { setLength(sample.length); setTested(false); setReasonChecked(false); }}>{format(sample.length)} m</button>)}
      </div>
      {unlocked && <>
        <NumberControl label="Build a board" value={length} units="m" range={[.35, 2.20]} step={.005} onValue={value => { setLength(value); setTested(false); setReasonChecked(false); }} />
        <label className="toggle-label"><input type="checkbox" checked={rough} onChange={event => { setRough(event.target.checked); setTested(false); setReasonChecked(false); }} /> Use the rough panel and crate</label>
      </>}
      <button className="primary" disabled={length <= 0} onClick={test}>Test this board</button>
      {tested && <div className="design-evidence" role="status">
        <strong>{fits && sustains ? 'Both limits satisfied' : 'This design exceeds a limit'}</strong>
        <p>{format(setup.length)} m {fits ? 'fits' : 'exceeds'} the board limit. The steady pull needs {format(result.force)} N{rough ? ` and breakaway needs more than ${format(result.breakaway)} N` : ''}.</p>
        {rough && <p>Test the longest permitted board. How does friction affect the 18 N limit?</p>}
      </div>}
    </div>
    <div className="design-sketch">
      <MiniRig setup={setup} progress={tested && fits && sustains ? 1 : .12} />
      <p><Icon name="lock" size={15} /> Rise fixed at 0.30 m</p>
      {tested && <>
        <label className="explanation-label">Which observation supports your decision?<select value={reason} onChange={event => { setReason(event.target.value); setReasonChecked(false); }}>
          <option value="">Choose evidence</option><option value="both">Compare the board length and measured effort with both limits.</option>
          <option value="height">The vertical rise stays constant.</option><option value="weight">The payload weighs 60 N.</option>
        </select></label>
        <button className="text-button" disabled={!reason} onClick={() => setReasonChecked(true)}>Check reasoning</button>
        {reasonChecked && <p role="status">{reason === 'both' ? 'Yes. Support the conclusion with the two readings above.' : 'The rise and weight are controls. Use the board length and measured effort to decide.'}</p>}
      </>}
    </div>
  </section>;
}

type Settings = { view: Screen; setView: (view: Screen) => void; quality: Quality; reduced: boolean };
export function ReleaseLab({ active, settings, onSave }: { active: boolean; settings: Settings; onSave: (record: ReleaseRecord) => void }) {
  const [setup, setSetup] = useState(releaseSetup);
  const [elapsed, setElapsed] = useState(0);
  const [released, setReleased] = useState(false);
  const [measured, setMeasured] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<'1' | '0.35'>('1');
  const [id, setId] = useState('');
  const [saved, setSaved] = useState(false);
  const [opening, setOpening] = useState(false);
  const watch = useRef(0);
  const resetFocus = useRef<HTMLButtonElement>(null);
  const r = releaseModel(setup);
  const show = releaseAt(setup, elapsed);
  const measuredForces = released ? 'release' : 'held';
  useEffect(() => {
    if (!playing || !active) return;
    let before = 0;
    let frame = 0;
    function resetClock() { before = 0; }
    function tick(ts: number) {
      if (!document.hidden) {
        if (before) {
          watch.current = Math.min(r.stopTime, watch.current + (ts - before) * Number(speed) / 1000);
          setElapsed(watch.current);
          if (watch.current >= r.stopTime) {
            setPlaying(false);
            setMeasured(true);
            return;
          }
        }
        before = ts;
      }
      frame = requestAnimationFrame(tick);
    }
    document.addEventListener('visibilitychange', resetClock);
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', resetClock); };
  }, [playing, active, r.stopTime, speed]);

  function start() {
    setId(newId());
    setReleased(true);
    setMeasured(!r.slides);
    setPlaying(r.slides);
    watch.current = 0;
    setElapsed(0);
  }
  function reset() {
    setReleased(false);
    setPlaying(false);
    setMeasured(false);
    setSaved(false);
    watch.current = 0;
    setElapsed(0);
    requestAnimationFrame(() => resetFocus.current?.focus({ preventScroll: true }));
  }
  function replay() {
    watch.current = 0;
    setElapsed(0);
    setSpeed('0.35');
    setPlaying(r.slides);
  }
  function save() {
    if (!measured || saved) return;
    setSaved(true);
    onSave({ id, setup: { ...setup }, elapsed: r.stopTime, mode: 'release', created: new Date().toISOString() });
  }

  const totalTime = r.slides ? r.stopTime : 1;
  const timeMax = Math.ceil(totalTime * 10) / 10;
  const samples = Array.from({ length: 41 }, (_, index) => {
    const t = (r.slides ? elapsed : 1) * index / 40;
    const s = releaseAt(setup, t);
    return { x: t, position: s.position, speed: s.speed };
  });
  return <section hidden={!active} className="experiment-page">
    <div className="experiment-lead"><PanelTitle label="Motion experiment" title="Release Lab">Set the incline, remove the brake and compare the onset of sliding with the acceleration that follows.</PanelTitle></div>
    <div className="bench-grid">
      <div className="bench-stage-col">
        {active && <Stage {...settings} setup={setup} progress={show.fraction} gauge={null} footEnabled={false} pullEnabled={false}
          onRun={() => undefined} onPull={() => undefined} opening={opening} setOpening={setOpening} showInstrument={false} engagement={0}
          forceMode={measuredForces} caption={!released ? 'Crate parked at the upper datum. Release removes the brake.' : r.slides ? 'Positive along the ramp is toward the top. The record ends before impact.' : 'The crate remains in static equilibrium after the brake is removed.'} />}
        <div className="readout-strip" aria-label="Release data">
          <Metric name="Inclination" unit="°">{format(r.g.angle, 1)}</Metric>
          <Metric name="Travel" unit="m">{format(show.travel)}</Metric>
          <Metric name="Speed" unit="m/s">{format(show.speed)}</Metric>
          <Metric name="Signed acceleration" unit="m/s²">{format(released ? show.signedAcceleration : 0)}</Metric>
        </div>
      </div>
      <aside className="control-panel release-controls"><div className="control-body">
        <h2>{released ? 'Observe motion' : 'Set the release'}</h2>
        <p className="control-intro">{released ? (r.slides ? (playing ? 'Kinetic friction acts upslope as the crate accelerates down.' : 'Review the measurement on the time control.') : 'Static friction balances the downslope component.') : 'Find the smallest angle at which the crate starts sliding.'}</p>
        <div className="design-options" aria-label="Release angle presets">{[20, 30].map(angle => <button key={angle} className="secondary" disabled={released}
          aria-pressed={Math.abs(angle - r.g.angle) < .01} onClick={() => setSetup(value => changeGeometry(value, 'angle', angle))}>{angle}° preset</button>)}</div>
        <NumberControl label="Release angle" value={r.g.angle} range={[0, maxAngle(setup.length)]} units="°" step={.25} decimals={2} disabled={released}
          onValue={angle => setSetup(value => changeGeometry(value, 'angle', angle))} />
        <label className="select-field">Surface panel<select value={setup.surface} disabled={released} onChange={event => setSetup(value => ({ ...value, surface: event.target.value as Surface }))}>
          {Object.entries(surfaces).map(([id, material]) => <option key={id} value={id}>{material.name} · μₛ {material.static.toFixed(2)} · μₖ {material.kinetic.toFixed(2)}</option>)}
        </select></label>
        {!released ? <button type="button" ref={resetFocus} className="primary full" onClick={start}>Release crate</button> : <>
          <div className="run-data"><Metric name="Threshold" unit="°">{format(r.threshold)}</Metric><Metric name="Friction" unit="N">{format(r.friction)}</Metric></div>
          <div className="run-data"><Metric name="Static ceiling" unit="N">{format(r.maxStatic)}</Metric><Metric name="Time" unit="s">{format(show.t, 3)}</Metric></div>
          <Energy input={show.gravityWork} useful={show.kinetic} loss={-show.frictionWork} max={Math.max(1, Math.ceil(setup.weight * setup.height))} release />
          {measured && r.slides && <NumberControl label="Replay time" value={elapsed} units="s" range={[0, r.stopTime]} decimals={3} step={.001}
            onValue={value => { setPlaying(false); watch.current = value; setElapsed(value); }} />}
          <button className="primary full" disabled={saved || !measured} onClick={save}>{saved ? 'Release recorded' : 'Record release'}</button>
          <div className="small-actions">{r.slides && measured && <button className="text-button" disabled={playing} onClick={replay}>Slow replay</button>}<button className="text-button" onClick={reset}>Reset release</button></div>
        </>}
        <Choice label="Release playback speed" value={speed} options={[{ id: '1', label: '1× speed' }, { id: '0.35', label: '0.35× speed' }]} onChange={setSpeed} />
      </div></aside>
    </div>
    {released && <div className="chart-grid">
      <Chart title="Position from the bottom" xLabel="Time (s)" yUnit="m" maxX={timeMax} maxY={1.2} curve={samples.map(p => ({ x: p.x, y: p.position }))} />
      <Chart title="Speed along the ramp" xLabel="Time (s)" yUnit="m/s" maxX={timeMax} maxY={Math.max(1, Math.ceil(r.stopTime * r.accel))} curve={samples.map(p => ({ x: p.x, y: p.speed }))} />
    </div>}
  </section>;
}
