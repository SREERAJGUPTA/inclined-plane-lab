import { useEffect, useRef, useState } from 'react';
import { paths, type PathId } from './content.ts';
import { Stage } from './Stage.tsx';
import { Choice, Energy, Icon, Metric, NumberControl } from './ui.tsx';
import { newId, type RampRecord } from './records.ts';
import { caseSetup, canStart, changeGeometry, clamp, defaultSetup, format, geometry, lengthBounds, LIMITS, matchesReading, maxAngle, readGauge, runBounds, steady, surfaces, validateSetup, type GeometryField, type Setup } from './physics.ts';
import type { Quality, Screen } from './scene/Workshop.tsx';

type Phase = 'build' | 'predict' | 'run' | 'review';
type Trial = { id: string; setup: Setup; prediction: string | null };
type Settings = { view: Screen; setView: (view: Screen) => void; quality: Quality; reduced: boolean };
const steps: Phase[] = ['build', 'predict', 'run', 'review'];
const copy = {
  build: ['Build your ramp', 'Set the rise and move the sliding foot.'],
  predict: ['Predict the effort', 'Compare this route with a straight lift of the same load.'],
  run: ['Pull at steady speed', 'Move the handle along the path. Your gesture controls distance.'],
  review: ['Review your trial', 'Read the balance, then record the results.'],
} as const;
const presets = [
  { index: 0, label: 'Direct lift', icon: 'lift' },
  { index: 1, label: 'Steep', icon: 'bench' },
  { index: 2, label: 'Shallow', icon: 'rulers' },
] as const;

export function Bench({ path, active, settings, onSave, onCompare, forceRequest }: {
  path: PathId; active: boolean; settings: Settings; onSave: (record: RampRecord) => void; onCompare: () => void; forceRequest: number;
}) {
  const [setup, setSetup] = useState(defaultSetup);
  const [phase, setPhase] = useState<Phase>('build');
  const [trial, setTrial] = useState<Trial | null>(null);
  const [progress, setProgress] = useState(0);
  const [prediction, setPrediction] = useState<string | null>(null);
  const [observation, setObservation] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saved, setSaved] = useState(false);
  const [auto, setAuto] = useState<'forward' | 'slow' | null>(null);
  const [opening, setOpening] = useState(false);
  const [teacherReveal, setTeacherReveal] = useState(false);
  const currentProgress = useRef(0);
  const phaseTitle = useRef<HTMLHeadingElement>(null);
  const seen = useRef(forceRequest);
  const previousPhase = useRef(phase);
  const showing = trial?.setup ?? setup;
  const g = geometry(showing);
  const ramp = geometry({ ...showing, route: 'ramp' });
  const full = steady(showing);
  const model = steady(showing, progress);
  const isRamp = showing.route === 'ramp';
  const steadyLedger = path !== 'cbse';
  const canEdit = phase === 'build';
  const canPull = phase === 'run';
  const reading = canPull || phase === 'review';
  const drift = canPull && progress === 0 ? readGauge(0, showing.zero, showing.division) : full.reading;
  const flat = g.height === 0;

  useEffect(() => {
    if (active && previousPhase.current !== phase) phaseTitle.current?.focus({ preventScroll: true });
    previousPhase.current = phase;
  }, [active, phase]);

  useEffect(() => {
    if (seen.current === forceRequest) return;
    seen.current = forceRequest;
    settings.setView('forces');
  }, [forceRequest, settings]);

  useEffect(() => {
    if (!auto || !active || !canPull) return;
    let frame = 0;
    let previous = 0;
    function resetClock() { previous = 0; }
    const speed = auto === 'slow' ? .18 : .44;
    function tick(now: number) {
      if (!document.hidden) {
        if (previous) {
          const p = clamp(currentProgress.current + (now - previous) * speed / 1000, 0, 1);
          currentProgress.current = p;
          setProgress(p);
          if (p === 1) {
            setPhase('review');
            setAuto(null);
            return;
          }
        }
        previous = now;
      } else previous = 0;
      frame = requestAnimationFrame(tick);
    }
    document.addEventListener('visibilitychange', resetClock);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', resetClock);
    };
  }, [auto, active, canPull]);

  function patch(patchSetup: Partial<Setup>) {
    const next = { ...setup, ...patchSetup };
    try {
      validateSetup(next);
      setFeedback('');
      setSetup(next);
    } catch (error) { setFeedback(error instanceof Error ? error.message : 'Check the settings.'); }
  }
  function change(field: GeometryField, value: number) {
    try { patch(changeGeometry(setup, field, value)); }
    catch (error) { setFeedback(error instanceof Error ? error.message : 'Choose a supported slope.'); }
  }
  function dragPull(fraction: number) {
    if (!canPull) return;
    setAuto(null);
    currentProgress.current = fraction;
    setProgress(fraction);
    if (fraction >= 1 - 1e-9) setPhase('review');
  }
  function begin(reveal = false) {
    if (!canStart(setup)) {
      setFeedback(`The ${format(setup.effortLimit, 1)} N hand cannot start this load. The steady pull needs ${format(full.force)} N and the breakaway threshold is ${format(full.breakaway)} N.`);
      setPhase('build');
      return;
    }
    if (g.length <= 0) {
      setFeedback('Set a positive rise for the direct lift.');
      setPhase('build');
      return;
    }
    setObservation('');
    setFeedback('');
    setTeacherReveal(reveal);
    setSaved(false);
    setTrial({ id: newId(), setup: { ...setup }, prediction: reveal ? null : prediction });
    currentProgress.current = 0;
    setProgress(0);
    setPhase('run');
  }
  function reset(toBuild = false, replay = false) {
    setAuto(replay ? 'slow' : null);
    setFeedback('');
    currentProgress.current = 0;
    setProgress(0);
    setPhase(toBuild ? 'build' : 'run');
    if (toBuild) {
      setTrial(null);
      setPrediction(null);
      setSaved(false);
      setObservation('');
    }
    requestAnimationFrame(() => phaseTitle.current?.focus({ preventScroll: true }));
  }

  function saveReview() {
    if (!trial || saved) return;
    const value = observation.trim() ? Number(observation) : null;
    if (value !== null && (!Number.isFinite(value) || full.reading.over)) {
      setFeedback(full.reading.over ? 'Leave the learner reading blank for an over-range trial.' : 'Enter a number in newtons or leave the reading blank.');
      return;
    }
    onSave({ mode: 'pull', id: trial.id, setup: trial.setup, prediction: trial.prediction, observation: value, created: new Date().toISOString() });
    setSaved(true);
    setFeedback('Saved to your notebook.');
  }

  const direction = Math.abs(full.force - setup.weight) < .001 ? 'same' : full.force < setup.weight ? 'less' : 'more';
  const hint = phase === 'predict' ? 'Predict before you tension the balance.' : isRamp ? 'Drag the brass foot to change the run. The top datum stays put.' : 'The load’s centre of mass starts and finishes at the same height datums.';
  const caption = phase === 'run' ? 'Guided steady pull · the balance reads once the load moves.' : phase === 'review' ? 'Travel complete · trial inputs locked.' : canEdit && setup.locked === 'length' && isRamp ? 'Fixed length · change the angle to move the top pivot.' : hint;

  return <section hidden={!active} aria-label="Ramp bench">
    <div className="bench-grid">
      <div className="bench-stage-col">
        {active && <Stage {...settings} setup={showing} progress={progress} gauge={reading ? drift : null}
          footEnabled={canEdit && isRamp && setup.locked === 'height'} pullEnabled={canPull}
          onRun={run => change('run', run)} onPull={dragPull} opening={opening} setOpening={setOpening}
          engagement={reading ? (progress > 0 ? 1 : 0) : 0} showInstrument
          forceHidden={phase === 'predict'} forceMode="steady" caption={caption} />}
        <div className="readout-strip" aria-label="Apparatus measurements">
          <Metric name={isRamp ? 'Vertical rise' : 'Lift height'} unit="m">{format(g.height)}</Metric>
          <Metric name={isRamp ? 'Ramp length' : 'Lift distance'} unit="m">{format(g.length)}</Metric>
          <Metric name={isRamp ? 'Inclination' : 'Direction'} unit="°">{format(g.angle, 1)}</Metric>
          <Metric name={reading ? 'Steady effort' : 'Load weight'} unit={reading && full.reading.over ? undefined : 'N'}>
            {reading ? (full.reading.over ? '>100' : format(drift.rounded, 1)) : format(showing.weight, 0)}
          </Metric>
        </div>
      </div>
      <aside className="control-panel">
        <ol className="phase-strip" aria-label="Trial stages">{steps.map(step =>
          <li key={step} aria-current={phase === step ? 'step' : undefined} className={steps.indexOf(phase) > steps.indexOf(step) ? 'finished' : ''}>{step}</li>
        )}</ol>
        <div className="control-body">
          <h2 ref={phaseTitle} tabIndex={-1}>{copy[phase][0]}</h2>
          <p className="control-intro">{copy[phase][1]}</p>
          {phase === 'build' && <>
            <div className="control-group preset-group">
              <span className="field-label">Route presets</span>
              <div className="preset-buttons">
                {presets.map(item => <button key={item.index} type="button" className="preset" aria-pressed={setup.route === (item.index === 0 ? 'lift' : 'ramp') && (item.index === 0 || Math.abs(setup.length - caseSetup(item.index).length) < .001)}
                  onClick={() => patch({ route: caseSetup(item.index).route, height: .30, length: caseSetup(item.index).length, locked: 'height' })}>
                  <Icon name={item.icon} size={17} />{item.label}</button>)}
              </div>
            </div>
            <div className="control-group control-geometry">
              {isRamp && <Choice label="Geometry lock" value={setup.locked} options={[
                { id: 'height', label: 'Lock height', icon: 'lock' }, { id: 'length', label: 'Fixed length', icon: 'rulers' }
              ]} onChange={locked => patch({ locked })} />}
              {(!isRamp || setup.locked === 'height')
                ? <NumberControl label="Rise" units="m" value={ramp.height} range={[0, LIMITS.maxHeight]} step={.01} onValue={value => change('height', value)} slider={!isRamp} />
                : <NumberControl label="Deck length" units="m" value={ramp.length} range={[LIMITS.minLength, LIMITS.maxLength]} step={.01} onValue={value => change('length', value)} slider={false} />}
              {isRamp && setup.locked === 'height' &&
                <NumberControl label="Horizontal run" units="m" value={ramp.run} range={runBounds(ramp.height)} step={.005} onValue={value => change('run', value)} />}
              {isRamp && setup.locked === 'length' &&
                <NumberControl label="Inclination" units="°" value={ramp.angle} range={[0, maxAngle(ramp.length)]} step={.25} decimals={1} onValue={value => change('angle', value)} />}
            </div>
            <div className="control-group payload-group">
              <Choice label="Payload" value={setup.payload} options={[{ id: 'cart', label: 'Ideal cart', icon: 'cart' }, { id: 'crate', label: 'Crate', icon: 'box' }]} onChange={payload => patch({ payload })} />
              {isRamp && setup.payload === 'crate' && <label className="select-field">Surface panel<select value={setup.surface} onChange={event => patch({ surface: event.target.value as Setup['surface'] })}>
                {Object.entries(surfaces).map(([id, material]) => <option key={id} value={id}>{material.name} · μₖ {material.kinetic.toFixed(2)}</option>)}
              </select></label>}
              <NumberControl label="Load weight" units="N" value={setup.weight} range={[1, LIMITS.maxWeight]} step={1} decimals={0} slider={false} onValue={weight => patch({ weight })} />
            </div>
            {(steadyLedger || setup.limitMode || setup.zero !== 0 || setup.division !== .1) && <details className="details-plain">
              <summary>Effort limit and gauge <Icon name="chevron" size={15} /></summary>
              <div className="detail-controls">
                <label className="toggle-label"><input type="checkbox" checked={setup.limitMode} onChange={event => patch({ limitMode: event.target.checked })} /> Force Limit mode</label>
                {setup.limitMode && <NumberControl label="Available effort" units="N" value={setup.effortLimit} range={[0, LIMITS.maxEffort]} step={.5} decimals={1} onValue={effortLimit => patch({ effortLimit })} />}
                <NumberControl label="Zero offset" units="N" value={setup.zero} range={[-5, 5]} step={.1} decimals={1} slider={false} onValue={zero => patch({ zero })} />
                <label className="select-field">Least count<select value={setup.division} onChange={event => patch({ division: Number(event.target.value) })}>
                  {[.1, .5, 1].map(n => <option key={n} value={n}>{n} N</option>)}</select></label>
              </div>
            </details>}
            {flat && <p className="small-note">Zero rise. Lift ratios are undefined.</p>}
            <button className="primary full" type="button" onClick={() => { setPhase('predict'); setFeedback(''); }}>Make a prediction</button>
          </>}
          {phase === 'predict' && <>
            <fieldset className="prediction-list"><legend>Compared with a vertical lift, this route needs</legend>
              {([{ id: 'less', name: 'Less effort' }, { id: 'same', name: 'The same effort' }, { id: 'more', name: 'More effort' }]).map(item =>
                <label key={item.id}><input type="radio" name="bench-prediction" checked={prediction === item.id} onChange={() => setPrediction(item.id)} /> {item.name}</label>
              )}
            </fieldset>
            <p className="small-note">{setup.route === 'lift' ? 'This setup is the vertical reference. Record it before trying a slope.' : 'Picture the pull along the surface and how far the load must travel.'}</p>
            <button type="button" className="primary full" disabled={!prediction} onClick={() => begin()}>Start trial</button>
            <div className="small-actions"><button type="button" className="text-button" onClick={() => reset(true)}>Edit setup</button>
              <button type="button" className="text-button" onClick={() => begin(true)}>Teacher demonstration</button></div>
          </>}
          {phase === 'run' && <>
            <div className="run-data"><Metric name="Travel" unit="m">{format(model.distance)}</Metric><Metric name="Rise" unit="m">{format(model.rise)}</Metric></div>
            <NumberControl label="Pull progress" units="%" value={progress * 100} range={[0, 100]} step={1} decimals={0} onValue={value => dragPull(value / 100)} />
            <div className="stack-actions">
              <button className="primary full" type="button" onClick={() => dragPull(progress + Math.min(.10 / Math.max(.1, g.length), 1 - progress))}>Pull 10 cm</button>
              <button type="button" className="secondary full" onClick={() => setAuto(auto ? null : 'forward')}>{auto ? 'Pause pull' : 'Play steady pull'}</button>
            </div>
            {path === 'faculty' && <Energy input={model.input} useful={model.useful} loss={model.dissipated} max={Math.max(1, Math.ceil(full.input))} />}
            {setup.limitMode && <p className="small-note">Available effort {format(setup.effortLimit, 1)} N · threshold {format(full.breakaway)} N.</p>}
            <div className="small-actions"><button type="button" className="text-button" onClick={() => reset()}>Restart trial</button>
              <button type="button" className="text-button" onClick={() => reset(true)}>Stop and edit</button></div>
          </>}
          {phase === 'review' && <>
            <div className="run-data"><Metric name={path === 'cbse' ? 'Ideal MA' : 'Velocity ratio'}>{format(full.vr)}</Metric>
              <Metric name="Measured MA">{format(flat || !full.reading.rounded || full.reading.rounded < 0 ? null : setup.weight / full.reading.rounded)}</Metric></div>
            {steadyLedger && <div className="run-data"><Metric name="Model MA">{format(full.ma)}</Metric><Metric name="Efficiency" unit={full.efficiency === null ? undefined : '%'}>{format(full.efficiency === null ? null : 100 * full.efficiency, 1)}</Metric></div>}
            {path === 'faculty' && <div className="run-data"><Metric name="Gravity work" unit="J">{format(full.workGravity)}</Metric><Metric name="Friction work" unit="J">{format(full.workFriction)}</Metric></div>}
            <Energy input={full.input} useful={full.useful} loss={full.dissipated} max={Math.max(1, Math.ceil(full.input))} />
            <p className="small-note">{teacherReveal ? 'Demonstration trial.' : trial?.prediction === direction ? 'The reading supports your prediction.' : 'Use the balance readings to revise your prediction.'} {flat && 'No vertical rise. Lift ratios are undefined.'}</p>
            <label className="observation-field">Your balance reading <span><input type="text" inputMode="decimal" value={observation} onChange={event => { setObservation(event.target.value); setFeedback(''); }} disabled={saved || full.reading.over} /> N</span></label>
            {observation.trim() && Number.isFinite(Number(observation)) && <p className="small-note">{matchesReading(Number(observation), full.reading, showing.division) ? 'Reading matches the gauge to its least count.' : 'Check the pointer and least count.'}</p>}
            {path === 'faculty' && <p className="small-note">True {format(full.force)} N · indicated {format(full.reading.indicated)} N · least count {showing.division} N.</p>}
            <button className="primary full" type="button" onClick={saveReview} disabled={saved}>{saved ? 'Trial recorded' : 'Record trial'}</button>
            <div className="small-actions"><button type="button" className="text-button" onClick={() => reset(false, true)}>Slow replay</button>
              <button type="button" className="text-button" onClick={() => reset(true)}>New setup</button></div>
          </>}
          {feedback && <p className={saved ? 'status-message' : 'input-error'} role="status">{feedback}</p>}
        </div>
      </aside>
    </div>
    <div className="bench-bottom">
      <div className="lesson-note"><span className="eyebrow">{paths[path].label}</span><h2>{paths[path].intro}</h2><p>{paths[path].calculation}</p><p className="small-note">{paths[path].task}</p></div>
      <div className="lesson-note comparison-note"><Icon name="comparison" size={23} /><h2>Same load, same height</h2><p>Compare four routes with a single progress control.</p><button type="button" className="secondary" onClick={onCompare}>Open the comparison</button></div>
    </div>
  </section>;
}
