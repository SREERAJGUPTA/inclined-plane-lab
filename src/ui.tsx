import { useId, useState, type ReactNode, type CSSProperties } from 'react';
import { clamp, format } from './physics.ts';

const shapes: Record<string, ReactNode> = {
  bench: <><path d="M3 18h18M4 16h14V6L4 16Z"/><path d="M18 11v5"/></>,
  comparison: <><path d="M5 20V4m7 16V9m7 11V4m-16 16h18"/><circle cx="12" cy="9" r="2"/></>,
  release: <><path d="M3 18h18L7 6m7 2v6m-2-2 2 2 2-2"/><path d="M2 7h5"/></>,
  notebook: <><rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18m3-12h5m-5 4h5m-5 4h3M3 8h4m-4 5h4m-4 5h4"/></>,
  flower: <><path d="M12 10C6 4 9 1 12 5c3-4 6-1 1 5 7-4 10 1 5 3 5 3 1 7-4 3-1 7-5 6-5-1-6 5-9 1-4-2-4-4 0-7 7-3Z"/><circle cx="12" cy="12" r="1.15" fill="currentColor" stroke="none"/></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></>,
  play: <path d="M7 5.3a1 1 0 0 1 1.5-.86l11 6.7a1 1 0 0 1 0 1.72l-11 6.7A1 1 0 0 1 7 18.7Z"/>,
  reset: <><path d="M4 11a8 8 0 1 1 1.2 5.2"/><path d="M4 5v6h6"/></>,
  settings: <><path d="M4 6h16m-16 6h16m-16 6h16"/><circle cx="10" cy="6" r="2" fill="var(--paper)"/><circle cx="15" cy="12" r="2" fill="var(--paper)"/><circle cx="8" cy="18" r="2" fill="var(--paper)"/></>,
  project: <><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v5m-4 0h8m-6-9 3-3 2 1"/></>,
  chevron: <path d="m6 9 6 6 6-6"/>,
  rulers: <><path d="M4 19h16V5L4 19Z"/><path d="M9 19v-3m4 3v-3m4 3v-3"/></>,
  side: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M6 15h12m-2-7v7"/></>,
  box: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/></>,
  check: <path d="m5 12 4 4 10-10"/>,
  x: <path d="m6 6 12 12M18 6 6 18"/>,
  plus: <path d="M5 12h14m-7-7v14"/>,
  moon: <path d="M20 14a8 8 0 1 1-10-10 7 7 0 0 0 10 10Z"/>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>,
  gauge: <><path d="M4 18h16a8 8 0 1 0-16 0Z"/><path d="m12 15 4-5m-9 4h.01m5-5h.01m5 5h.01"/></>,
  export: <><path d="M12 3v12m-4-4 4 4 4-4M4 15v5h16v-5"/></>,
  print: <><path d="M6 8V3h12v5m-12 9H3V8h18v9h-3m-12-3h12v7H6Z"/><path d="M17 11h1"/></>,
  cart: <><path d="M4 14h15l2-7H8m-5-3h3l1 10"/><circle cx="8" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></>,
  lift: <><path d="M4 20h16M8 17V5m-4 4 4-4 4 4"/><rect x="13" y="11" width="6" height="6" rx="1"/></>
};
export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name] ?? shapes.info}</svg>;
}

export function NumberControl({ label, value, range, step, units, onValue, decimals = 2, disabled = false, slider = true }:
  { label: string; value: number; range: [number, number]; step: number; units: string; decimals?: number; onValue: (value: number) => void; disabled?: boolean; slider?: boolean }) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [min, max] = range;
  function commit() {
    if (draft === null) return;
    const numeric = Number(draft);
    if (!draft.trim() || !Number.isFinite(numeric) || numeric < min - 1e-9 || numeric > max + 1e-9) {
      setError(`Enter ${format(min, decimals)}–${format(max, decimals)} ${units}.`);
      return;
    }
    onValue(clamp(numeric, min, max));
    setDraft(null);
    setError('');
  }
  return <div className="number-control">
    <div className="number-top">
      <label htmlFor={id}>{label}</label>
      <div className="number-field">
        <input id={id} type="text" inputMode="decimal" disabled={disabled} autoComplete="off" value={disabled ? format(value, decimals) : draft ?? format(value, decimals)}
          onChange={event => { setDraft(event.target.value); setError(''); }}
          onBlur={commit} onKeyDown={event => {
            if (event.key === 'Enter') { event.preventDefault(); commit(); }
            if (event.key === 'Escape') { setDraft(null); setError(''); }
          }}
          aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} />
        <span>{units}</span>
      </div>
    </div>
    {slider && <input type="range" aria-label={`${label} slider`} min={min} max={max} step={step} value={value} disabled={disabled || min === max}
      style={{ '--fill': `${max === min ? 0 : 100 * (value - min) / (max - min)}%` } as CSSProperties}
      onChange={event => { setDraft(null); setError(''); onValue(Number(event.target.value)); }} />}
    {error && <p className="input-error" role="alert" id={`${id}-error`}>{error}</p>}
  </div>;
}

export function Choice<T extends string>({ label, value, options, onChange, disabled = false }:
  { label: string; value: T; options: readonly { id: T; label: string; icon?: string }[]; onChange: (id: T) => void; disabled?: boolean }) {
  return <div className="segmented" role="group" aria-label={label}>
    {options.map(option => <button key={option.id} type="button" disabled={disabled} aria-pressed={option.id === value} onClick={() => onChange(option.id)}>
      {option.icon && <Icon name={option.icon} size={15} />}{option.label}
    </button>)}
  </div>;
}

export function Metric({ name, children, unit }: { name: string; children: ReactNode; unit?: string }) {
  return <div className="metric"><span className="metric-name">{name}</span><span className="metric-value">{children}{unit && <small>{unit}</small>}</span></div>;
}

export function Energy({ input, useful, loss, max, release = false }: { input: number; useful: number; loss: number; max: number; release?: boolean }) {
  const scale = Math.max(max, 1);
  const style = (n: number) => ({ width: `${clamp(100 * n / scale, 0, 100)}%` });
  return <div className="energy" aria-label={`${release ? 'Gravity' : 'Input'} ${format(input)} joules, ${release ? 'kinetic' : 'useful'} ${format(useful)} joules, heat ${format(loss)} joules`}>
    <div className="energy-label"><span>{release ? 'Gravity work' : 'Input work'}</span><strong>{format(input)} J</strong></div>
    <div className="energy-track"><i className="energy-in" style={style(input)} /></div>
    <div className="energy-label"><span>{release ? 'Kinetic energy' : 'Useful work'} + heat</span><strong>{format(useful)} + {format(loss)} J</strong></div>
    <div className="energy-track"><i className="energy-useful" style={style(useful)} /><i className="energy-heat" style={style(loss)} /></div>
    <div className="energy-scale"><span>0 J</span><span>{format(max, max % 1 === 0 ? 0 : 1)} J</span></div>
  </div>;
}

export function PanelTitle({ label, title, children }: { label?: string; title: string; children?: ReactNode }) {
  return <header className="panel-title">{label && <span className="eyebrow">{label}</span>}<h2>{title}</h2>{children && <p>{children}</p>}</header>;
}
