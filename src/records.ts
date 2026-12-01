import { releaseAt, steady, validateSetup, type Setup } from './physics.ts';

export type RampRecord = { id: string; created: string; mode: 'pull'; setup: Setup; observation: number | null; prediction: string | null };
export type ReleaseRecord = { id: string; created: string; mode: 'release'; setup: Setup; elapsed: number };
export type TrialRecord = RampRecord | ReleaseRecord;
const notebookKey = `sakura-incline:notebook:v1:${location.pathname.replace(/index\.html$/, '')}`;

export function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function loadRecords(): { records: TrialRecord[]; error: string } {
  try {
    const raw = localStorage.getItem(notebookKey);
    const records: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(records)) throw new Error('Unexpected notebook format');
    for (const record of records as TrialRecord[]) {
      if (typeof record?.id !== 'string' || typeof record.created !== 'string' || !['pull', 'release'].includes(record.mode) ||
          (record.mode === 'release' && (!Number.isFinite(record.elapsed) || record.elapsed < 0)) ||
          (record.mode === 'pull' && record.observation !== null && !Number.isFinite(record.observation))) throw new Error('Invalid trial');
      validateSetup(record.setup);
    }
    return { records: records as TrialRecord[], error: '' };
  } catch {
    return { records: [], error: 'The browser could not open the saved notebook. New trials can be exported as CSV.' };
  }
}

export function persistRecords(records: TrialRecord[]) {
  try {
    localStorage.setItem(notebookKey, JSON.stringify(records));
    return '';
  } catch {
    return 'Browser storage is unavailable or full. The current trials are in this session. Export CSV to keep them.';
  }
}

export function recordLabel(record: TrialRecord) {
  if (record.mode === 'release') return `${record.setup.surface === 'rough' ? 'Rough' : record.setup.surface === 'medium' ? 'Medium' : 'Smooth'} release`;
  if (record.setup.route === 'lift') return 'Vertical lift';
  return `${record.setup.payload === 'cart' ? 'Cart' : 'Crate'} pull`;
}

export function exportRecords(records: TrialRecord[]) {
  const header = ['Trial', 'Saved time (ISO)', 'Method', 'Route', 'Payload', 'Weight (N)', 'Surface', 'Static coefficient', 'Kinetic coefficient', 'Angle (deg)', 'Path length (m)', 'Horizontal run (m)', 'Set rise (m)', 'Travel (m)', 'Vertical change (m)', 'True effort (N)', 'Indication (N)', 'Rounded reading (N)', 'Gauge status', 'Zero offset (N)', 'Least count (N)', 'Learner reading (N)', 'Prediction', 'Normal (N)', 'Input (J)', 'Useful output (J)', 'Heat (J)', 'Efficiency (%)', 'MA', 'VR', 'Elapsed (s)', 'Signed acceleration (m/s²)', 'Speed (m/s)', 'Gravity work (J)', 'Friction work (J)', 'Kinetic (J)'];
  const rows = records.map(record => {
    const setup = record.setup;
    const m = steady(setup);
    const r = record.mode === 'release' ? releaseAt(setup, record.elapsed) : null;
    const material = r?.material ?? m.material;
    return [
      record.id, record.created, record.mode, setup.route, setup.payload, setup.weight, setup.surface, material.static, material.kinetic,
      m.g.angle, m.g.length, m.g.run, m.g.height, r?.travel ?? m.distance, r ? -r.travel * r.g.sin : m.rise,
      r ? '' : m.force, r ? '' : m.reading.indicated, r ? '' : m.reading.rounded, r ? '' : m.reading.over ? 'Over range' : 'In range',
      setup.zero, setup.division, record.mode === 'pull' ? record.observation : '', record.mode === 'pull' ? record.prediction : '',
      m.normal, r ? '' : m.input, r ? '' : m.useful, r ? -r.frictionWork : m.dissipated, r || m.efficiency === null ? '' : m.efficiency * 100,
      r ? '' : m.ma, r ? '' : m.vr, r?.t, r?.signedAcceleration, r?.speed, r?.gravityWork ?? m.workGravity, r?.frictionWork ?? m.workFriction, r?.kinetic
    ];
  });
  const csv = [header, ...rows].map(row => row.map(value => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Inclined-Plane-Trials.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
