import { useState } from 'react';
import { Chart } from './Chart.tsx';
import { practical } from './content.ts';
import { format, lengthBounds, releaseAt, steady, surfaces } from './physics.ts';
import { exportRecords, recordLabel, type TrialRecord } from './records.ts';
import { Energy, Icon, Metric, PanelTitle } from './ui.tsx';

export function printSheet(kind: 'practical' | 'summary') {
  document.documentElement.dataset.print = kind;
  window.print();
}

export function Notebook({ records, error, onBench }: { records: TrialRecord[]; error: string; onBench: () => void }) {
  const [selection, select] = useState('');
  const current = records.find(record => record.id === selection) ?? records[0];
  const base = current?.mode === 'pull' && current.setup.route === 'ramp' ? current.setup : records.find(record => record.mode === 'pull' && record.setup.route === 'ramp')?.setup;
  const comparable = records.flatMap((record, index) => {
    if (!base || record.mode !== 'pull' || record.setup.route !== 'ramp' || record.setup.height !== base.height || record.setup.weight !== base.weight ||
        record.setup.payload !== base.payload || (base.payload === 'crate' && base.surface !== record.setup.surface)) return [];
    const m = steady(record.setup);
    return [{ id: record.id, x: m.g.length, y: m.force, label: `Trial ${records.length - index}, ${format(m.g.length)} m and ${format(m.force)} N` }];
  });
  const curve = base ? Array.from({ length: 49 }, (_, index) => {
    const [min, max] = lengthBounds(base.height);
    const length = min + (max - min) * index / 48;
    return { x: length, y: steady({ ...base, length }).force };
  }) : [];
  const thisRelease = current?.mode === 'release' ? releaseAt(current.setup, current.elapsed) : null;
  const samples = current?.mode === 'release' && thisRelease ? Array.from({ length: 41 }, (_, i) => {
    const x = (current.elapsed || 1) * i / 40;
    return { x, ...releaseAt(current.setup, x) };
  }) : [];
  return <section className="experiment-page notebook-page">
    <div className="experiment-lead">
      <PanelTitle label="Observations and work" title="Lab notebook">Compare saved setups, inspect a trial, or take your measurements into class.</PanelTitle>
      <div className="inline-actions">
        <button className="secondary" onClick={() => printSheet('practical')}><Icon name="print" /> Print practical</button>
        <button className="secondary" disabled={!records.length} onClick={() => exportRecords(records)}><Icon name="export" /> Export CSV</button>
      </div>
    </div>
    {error && <p className="status-message" role="status">{error}</p>}
    {records.length === 0 ? <div className="empty-notebook"><Icon name="notebook" size={31} /><h3>Your measurements will appear here.</h3><p>Complete a pull or a release and record the trial.</p><button className="primary" onClick={onBench}>Open the bench</button></div> : <>
      <div className="notebook-grid">
        <div className="record-panel">
          <h3>Saved trials</h3>
          <div className="record-list">{records.map((record, index) => {
            const m = steady(record.setup);
            return <button type="button" key={record.id} aria-pressed={current?.id === record.id} onClick={() => select(record.id)}>
              <span><strong>{recordLabel(record)}</strong><small>Trial {records.length - index} · {format(m.g.angle, 1)}° · {format(m.g.length)} m</small></span>
              <span className="record-force">{record.mode === 'pull' ? `${format(m.force)} N` : `${format(releaseAt(record.setup, record.elapsed).speed)} m/s`}</span>
            </button>;
          })}</div>
        </div>
        {current && <TrialSummary record={current} />}
      </div>
      {curve.length > 0 && <div className="curve-panel">
        <Chart title="Steady effort versus ramp length" xLabel="Ramp length (m)" yUnit="N" maxX={2.2} maxY={Math.max(10, Math.ceil(Math.max(...curve.map(p => p.y)) / 10) * 10)}
          curve={curve} marks={comparable} selected={current?.id} select={select} />
        <p className="small-note">Model curve at {format(base!.height)} m rise and {format(base!.weight, 0)} N load. Select a point to open its saved trial. Points use the same payload and surface.</p>
      </div>}
      {thisRelease && <div className="chart-grid">
        <Chart title="Saved position trace" xLabel="Time (s)" yUnit="m" maxX={thisRelease.t || 1} maxY={thisRelease.g.length} curve={samples.map(p => ({ x: p.x, y: p.position }))} />
        <Chart title="Saved speed trace" xLabel="Time (s)" yUnit="m/s" maxX={thisRelease.t || 1} maxY={Math.max(1, Math.ceil(thisRelease.speed))} curve={samples.map(p => ({ x: p.x, y: p.speed }))} />
      </div>}
    </>}
    <PrintContent record={current} />
  </section>;
}

function TrialSummary({ record }: { record: TrialRecord }) {
  const m = steady(record.setup);
  const r = record.mode === 'release' ? releaseAt(record.setup, record.elapsed) : null;
  return <article className="summary-card">
    <div className="summary-head"><div><span className="eyebrow">Trial summary</span><h3>{recordLabel(record)}</h3></div>
      <button type="button" className="secondary" onClick={() => printSheet('summary')}><Icon name="print" size={16} /> Print summary</button></div>
    <div className="summary-metrics">
      <Metric name="Weight" unit="N">{format(record.setup.weight, 0)}</Metric>
      <Metric name="Rise" unit="m">{format(m.g.height)}</Metric>
      <Metric name="Length" unit="m">{format(m.g.length)}</Metric>
      <Metric name="Run" unit="m">{format(m.g.run)}</Metric>
      <Metric name="Angle" unit="°">{format(m.g.angle, 1)}</Metric>
      <Metric name="Normal force" unit="N">{format(m.normal)}</Metric>
      {r ? <>
        <Metric name="Time" unit="s">{format(r.t, 3)}</Metric><Metric name="Travel" unit="m">{format(r.travel)}</Metric>
        <Metric name="Signed acceleration" unit="m/s²">{format(r.signedAcceleration)}</Metric><Metric name="Speed" unit="m/s">{format(r.speed)}</Metric>
      </> : <>
        <Metric name="True effort" unit="N">{format(m.force)}</Metric>
        <Metric name="Indicated" unit="N">{format(m.reading.indicated)}</Metric>
        <Metric name="Balance reading" unit={m.reading.over ? undefined : 'N'}>{m.reading.over ? 'Over range' : format(m.reading.rounded, 1)}</Metric>
        <Metric name="Learner reading" unit={record.mode === 'pull' && record.observation !== null ? 'N' : undefined}>{record.mode === 'pull' ? format(record.observation, 1) : '—'}</Metric>
        <Metric name="MA / VR">{format(m.ma)} / {format(m.vr)}</Metric>
        <Metric name="Efficiency" unit={m.efficiency === null ? undefined : '%'}>{format(m.efficiency === null ? null : m.efficiency * 100, 1)}</Metric>
      </>}
    </div>
    <p className="small-note">{record.setup.route === 'lift' ? 'Vertical reference' : record.setup.payload === 'cart' ? 'Ideal wheels' : `${surfaces[record.setup.surface].name} surface`} · μₛ {(r?.material ?? m.material).static.toFixed(2)} · μₖ {(r?.material ?? m.material).kinetic.toFixed(2)} {r ? '· pre-impact record' : `· zero offset ${format(record.setup.zero, 1)} N · least count ${record.setup.division} N`}</p>
    <Energy input={r?.gravityWork ?? m.input} useful={r?.kinetic ?? m.useful} loss={r ? -r.frictionWork : m.dissipated}
      max={Math.max(1, Math.ceil(r?.gravityWork ?? m.input))} release={!!r} />
  </article>;
}

function PrintContent({ record }: { record?: TrialRecord }) {
  return <div className="print-only">
    <article className="print-sheet practical-sheet">
      <p>SAKURA ATELIER · THE MECHANICS WORKSHOP</p><h1>{practical.title}</h1>
      <p>Name _________________________ Class ___________ Date ___________</p>
      <h2>Aim</h2><p>{practical.aim}</p><h2>Equipment</h2><p>{practical.equipment}</p>
      <h2>Method</h2><ol>{practical.procedure.map(item => <li key={item}>{item}</li>)}</ol>
      <h2>Observations</h2>
      <table><thead><tr>{['Route','Load (N)','Rise (m)','Travel (m)','Effort (N)','Input (J)','Output (J)','MA'].map(t => <th key={t}>{t}</th>)}</tr></thead>
        <tbody>{['Lift','Short ramp','Medium ramp','Long ramp','Medium crate'].map(t => <tr key={t}><th>{t}</th>{Array.from({ length: 7 }, (_, n) => <td key={n} />)}</tr>)}</tbody></table>
      <h2>Discussion</h2><ol>{practical.questions.map(item => <li key={item}>{item}</li>)}</ol>
    </article>
    <article className="print-sheet summary-sheet">
      <p>SAKURA ATELIER · THE MECHANICS WORKSHOP</p><h1>Inclined Plane Lab</h1>{record && <TrialSummary record={record} />}
    </article>
  </div>;
}
