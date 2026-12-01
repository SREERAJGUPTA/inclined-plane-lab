import { format } from './physics.ts';

type Sample = { x: number; y: number; id?: string; label?: string };
export function Chart({ title, xLabel, yUnit, maxX, maxY, curve, marks = [], selected, select }:
  { title: string; xLabel: string; yUnit: string; maxX: number; maxY: number; curve: Sample[]; marks?: Sample[]; selected?: string; select?: (id: string) => void }) {
  const width = 500, height = 200;
  const left = 51, right = 25, top = 18, bottom = 47;
  const x = (v: number) => left + v / Math.max(.1, maxX) * (width - left - right);
  const y = (v: number) => height - bottom - v / Math.max(.1, maxY) * (height - top - bottom);
  const ticks = [0, .25, .5, .75, 1];
  return <div className="chart">
    <h3>{title}</h3>
    <svg viewBox={`0 0 ${width} ${height}`} aria-label={`${title}, ${xLabel}, ${yUnit}`}>
      {ticks.map(v => <g key={v}>
        <path d={`M${left} ${y(v * maxY)}H${width - right}`} stroke="#dcded4" />
        <text x={left - 7} y={y(v * maxY) + 4} textAnchor="end">{format(v * maxY, maxY > 12 ? 0 : 1)}</text>
        <text x={x(v * maxX)} y={height - bottom + 18} textAnchor="middle">{format(v * maxX, maxX >= 10 ? 0 : 1)}</text>
      </g>)}
      <path d={`M${left} ${top}V${height - bottom}H${width - right}`} stroke="#9ba79b" fill="none" />
      <text x={left} y={12}>{yUnit}</text>
      <text x={width / 2} y={height - 8} textAnchor="middle">{xLabel}</text>
      {curve.length > 0 && <path d={curve.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.x)} ${y(p.y)}`).join(' ')} fill="none" stroke="#427b69" strokeWidth="2.8" />}
      {marks.map((p, i) => <g key={i} tabIndex={p.id && select ? 0 : undefined} role={p.id && select ? 'button' : undefined}
        className={p.id && select ? 'chart-mark' : undefined} aria-label={p.label}
        onClick={() => p.id && select?.(p.id)}
        onKeyDown={event => { if (p.id && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); select?.(p.id); } }}>
        <circle cx={x(p.x)} cy={y(p.y)} r={p.id && p.id === selected ? 7 : 5} fill={p.id && p.id === selected ? '#a45165' : '#2e6556'} stroke="white" strokeWidth="1.6" />
        <title>{p.label ?? `${format(p.x)} · ${format(p.y)} ${yUnit}`}</title>
      </g>)}
    </svg>
  </div>;
}
