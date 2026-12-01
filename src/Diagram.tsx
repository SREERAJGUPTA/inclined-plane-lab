import { useId, useRef, type PointerEvent } from 'react';
import { clamp, forceVectors, runBounds, steady, format, type Setup, type Vector } from './physics.ts';
import { rig, COM, DATUM, EXTENSION, TOP_X, WHEEL_RADIUS } from './rig.ts';

type DiagramProps = {
  setup: Setup; progress: number; arrows: boolean; components: boolean; forceMode: 'steady' | 'held' | 'release';
  footEnabled: boolean; pullEnabled: boolean; showInstrument: boolean;
  onRun: (run: number) => void; onPull: (progress: number) => void;
};
type Point = [number, number];
const paint = { weight: '#a34559', normal: '#256c95', effort: '#22705e', friction: '#9a602a', brake: '#62527c', parallel: '#a34559', perpendicular: '#a34559' };
const forceLabels = { weight: 'Weight', normal: 'Normal', effort: 'Effort', friction: 'Friction', brake: 'Brake', parallel: 'Gravity ∥', perpendicular: 'Gravity ⟂' };

export function ExactDiagram({ setup, progress, arrows, components, forceMode, footEnabled, pullEnabled, showInstrument, onRun, onPull }: DiagramProps) {
  const root = useRef<SVGSVGElement>(null);
  const liveDrag = useRef<{ which: 'foot' | 'pull'; id: number; p: Point; start: number } | null>(null);
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const f = rig(setup, progress);
  const length = f.g.length;
  const theta = f.g.angle;
  const lift = setup.route === 'lift';
  const x0 = lift ? -1.35 : -1.52;
  const scale = 204;
  const point = (x: number, y: number): Point => [75 + (x - x0) * scale, 380 - y * scale];
  const start = point(f.start[0], f.start[1]);
  const top = point(f.top[0], f.top[1]);
  const centre = point(f.centre[0], f.centre[1]);
  const contact = point(f.contact[0], f.contact[1]);
  const hitch = point(f.hitch[0], f.hitch[1]);
  const pull: Point = [hitch[0] + f.g.cos * 83, hitch[1] - f.g.sin * 83];
  const foot = point(f.start[0] - (arrows ? .21 : 0), .075);
  const vectors = forceVectors(setup, forceMode);
  const forceScale = Math.min(1.48, 95 / setup.weight);
  const measures = ['weight', 'normal', 'effort', 'friction', 'brake', ...(components ? ['parallel', 'perpendicular'] : [])] as (keyof typeof vectors)[];

  function coords(event: PointerEvent<SVGGElement>): Point {
    const owner = root.current!;
    const p = owner.createSVGPoint();
    p.x = event.clientX;
    p.y = event.clientY;
    const mapped = p.matrixTransform(owner.getScreenCTM()?.inverse());
    return [mapped.x, mapped.y];
  }
  function begin(event: PointerEvent<SVGGElement>, which: 'foot' | 'pull') {
    if (event.button > 0 || liveDrag.current) return;
    event.preventDefault();
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    liveDrag.current = { which, id: event.pointerId, p: coords(event), start: which === 'foot' ? f.g.run : progress };
  }
  function move(event: PointerEvent<SVGGElement>) {
    const d = liveDrag.current;
    if (!d || event.pointerId !== d.id) return;
    const p = coords(event);
    if (d.which === 'foot') onRun(clamp(d.start - (p[0] - d.p[0]) / scale, ...runBounds(setup.height)));
    else onPull(clamp(d.start + ((p[0] - d.p[0]) * f.g.cos - (p[1] - d.p[1]) * f.g.sin) / Math.max(20, length * scale), 0, 1));
  }
  function stop(event: PointerEvent<SVGGElement>) {
    if (event.pointerId === liveDrag.current?.id) liveDrag.current = null;
  }
  function arrow(id: keyof typeof vectors) {
    const v: Vector = vectors[id];
    const mag = Math.hypot(...v);
    if (mag < 1e-6) return null;
    const base = id === 'effort' ? hitch : id === 'normal' || id === 'friction' || id === 'brake' ? contact : centre;
    const e = [base[0] + v[0] * forceScale, base[1] - v[1] * forceScale];
    return <line key={id} data-vector={id} data-value={mag.toFixed(6)} x1={base[0]} y1={base[1]} x2={e[0]} y2={e[1]}
      stroke={paint[id]} strokeWidth={3} strokeDasharray={id === 'parallel' || id === 'perpendicular' ? '5 4' : undefined}
      markerEnd={`url(#${uid}-${id})`} />;
  }

  return <div className="diagram-area">
    <svg ref={root} viewBox="0 0 840 414" className="exact-svg" aria-label={arrows ? 'Orthographic force and geometry diagram' : 'Interactive side diagram'}>
      <defs>
        <pattern id={`${uid}-grid`} width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0v24" fill="none" stroke="#d7ddd3" strokeWidth=".7" /></pattern>
        <linearGradient id={`${uid}-deck`} x2="0" y2="1"><stop stopColor="#d8ba87" /><stop offset="1" stopColor="#a78a60" /></linearGradient>
        {measures.map(id => <marker key={id} id={`${uid}-${id}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="3.4" markerHeight="3.4" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" fill={paint[id]} /></marker>)}
      </defs>
      <rect width="840" height="414" fill="#f4f6ee" />
      <rect width="840" height="414" fill={`url(#${uid}-grid)`} />
      <path d="M70 380H764" stroke="#adad95" strokeWidth="2" />
      <rect x="70" y="381" width="694" height="12" fill="#dac29d" rx="4" />
      {arrows && <>
        <path d={`M80 ${point(0, DATUM + COM)[1]}H760 M80 ${point(0, DATUM + COM + f.g.height)[1]}H760`} className="datum-lines" />
        <text x="85" y={point(0, DATUM + COM + f.g.height)[1] - 9} className="diagram-label subtle" visibility={f.g.height < .09 ? 'hidden' : 'visible'}>Finish COM datum</text>
        <text x="85" y={point(0, DATUM + COM)[1] + 18} className="diagram-label subtle">Start COM datum</text>
      </>}
      {lift ? <>
        <rect x={start[0] + 45} y={top[1] - 33} width="14" height={380 - top[1] + 33} fill="#46736a" rx="4" />
        <path d={`M${start[0]} ${start[1]}V${top[1]}`} className="dimension-line" />
        <rect x={start[0] - 31} y={start[1] + 1} width="63" height="10" fill="#baa17b" rx="3" />
        {f.g.height > 0 && <text x={start[0] + 70} y={(start[1] + top[1]) / 2} className="diagram-label">{format(f.g.height)} m</text>}
      </> : <>
        <path d={`M${start[0]} ${start[1]}H${top[0]}V${top[1]}`} className="dimension-line" />
        <path d={`M${top[0] - 14} ${start[1]}v-14h14`} className="dimension-line" visibility={f.g.height < .09 ? 'hidden' : 'visible'} />
        <rect x={start[0] - 17} y={start[1]} width="34" height={380 - start[1]} fill="#60857b" rx="3" />
        <rect x={top[0] - 10} y={top[1]} width="20" height={380 - top[1]} fill="#63877e" rx="3" />
        <circle cx={top[0]} cy={top[1] + 3} r="9" fill="#ac8b58" />
        <text x={top[0] + 52} y={top[1] - 3} className="diagram-label subtle">Top pivot</text>
        <g transform={`translate(${start[0]} ${start[1]}) rotate(${-theta})`}>
          <rect x={-EXTENSION * scale} y="0" width={(f.g.length + 2 * EXTENSION) * scale} height="9" rx="3" fill={`url(#${uid}-deck)`} />
          <rect x={-.095 * scale} y="9" width={(f.g.length + .19) * scale} height="5" rx="2" fill="#4d6a61" />
          <path d={`M0 0v-7M${length * scale} 0v-7`} stroke="#906d38" strokeWidth="3" />
        </g>
        <text x={(start[0] + top[0]) / 2} y={start[1] + 29} textAnchor="middle" className="diagram-label">{format(f.g.run)} m run</text>
        <text x={top[0] + 20} y={(start[1] + top[1]) / 2 + 17} className="diagram-label">{format(f.g.height)} m rise</text>
        <text x={start[0] + 20} y={start[1] - 17} className="diagram-label">{format(theta, 1)}°</text>
        <text x={(start[0] + top[0]) / 2 + 34} y={(start[1] + top[1]) / 2 - 24} className="diagram-label">{format(length)} m slope</text>
      </>}
      <g transform={`translate(${contact[0]} ${contact[1]}) rotate(${lift ? 0 : -theta})`} data-contact={f.contact.map(v => v.toFixed(4)).join(',')}>
        {setup.payload === 'cart' ? <>
          <rect x="-27" y="-20" width="54" height="9" rx="3" fill="#2d5b50"/>
          <rect x="-18" y="-36" width="34" height="15" rx="2" fill="#b78154" stroke="#946841"/>
          {[-18, 18].map(cx => <g key={cx} transform={`translate(${cx} ${-WHEEL_RADIUS * scale}) rotate(${lift ? 0 : f.s / WHEEL_RADIUS / Math.PI * 180})`}>
            <circle r={WHEEL_RADIUS * scale} fill="#334441"/><circle r="5" fill="#c4b491"/><path d="M0-5v10m-5-5h10" stroke="#5d5f52" />
          </g>)}
        </> : <><rect x="-25" y="-36" width="50" height="36" rx="4" fill="#bb905f" stroke="#8b623e" />
          <path d="M-22-25h44m-44 10h44m-36-20v32m28-32v32" stroke="#8b623e" opacity=".65" /></>}
      </g>
      {showInstrument && !arrows && <g transform={`translate(${hitch[0]} ${hitch[1]}) rotate(${-theta})`}>
        <path d="M0 0h18m45 0h12" stroke="#47665d" strokeWidth="3" />
        <rect x="17" y="-7.5" width="47" height="15" rx="4" fill="#d3bd8c" stroke="#84734d" />
        <path d="M23 0l4-3 4 6 4-6 4 6 4-6 4 6 4-6 4 3" stroke="#526d62" strokeWidth="1.6" fill="none" />
        <rect x="74" y="-7" width="15" height="14" rx="5" fill="none" stroke="#28584a" strokeWidth="4" />
      </g>}
      {arrows && <g>{measures.map(arrow)}<circle cx={centre[0]} cy={centre[1]} r="3.1" fill="#213934" /><circle cx={contact[0]} cy={contact[1]} r="2.5" fill="#213934" /></g>}
      {([{ type: 'foot', at: foot, enabled: footEnabled && !lift, text: '↔', label: 'Drag diagram ramp foot' }, { type: 'pull', at: pull, enabled: pullEnabled, text: '›', label: 'Pull diagram spring balance' }] as const).filter(item => item.enabled).map(item =>
        <g key={item.type} className="svg-handle" role="button" tabIndex={0} aria-label={item.label} transform={`translate(${item.at[0]} ${item.at[1]})`}
          onPointerDown={event => begin(event, item.type)} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
          onKeyDown={event => {
            if (!['Enter', ' ', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(event.key)) return;
            event.preventDefault();
            const delta = ['ArrowLeft', 'ArrowDown'].includes(event.key) ? -1 : 1;
            if (item.type === 'foot') onRun(clamp(f.g.run + .04 * delta, ...runBounds(setup.height)));
            else onPull(clamp(progress + .1 * delta, 0, 1));
          }}>
          <circle r="45" fill="transparent" />
          <circle r="22" fill="#f9f6e8" stroke="#3b7667" strokeWidth="2" />
          <text y="6" textAnchor="middle" fill="#255b4c" fontSize="20">{item.text}</text>
        </g>)}
    </svg>
    {arrows && <div className="force-legend" aria-label="Force values">{measures.map(id => {
      const mag = Math.hypot(...vectors[id]);
      if ((id === 'brake' || id === 'friction' || id === 'effort' || id === 'normal') && mag < 1e-6) return null;
      return <span key={id}><i style={{ background: paint[id] }} />{forceLabels[id]} <b>{format(mag)} N</b></span>;
    })}</div>}
  </div>;
}

export function MiniRig({ setup, progress, revealed = true }: { setup: Setup; progress: number; revealed?: boolean }) {
  const f = rig(setup, progress);
  const { force } = steady(setup, progress);
  const lift = setup.route === 'lift';
  const s = 117;
  const coords = (x: number, y: number): Point => [321 - (TOP_X - x) * s, 135 - y * s];
  const start = coords(lift ? TOP_X : f.start[0], f.start[1]);
  const end = coords(TOP_X, f.top[1]);
  const body = coords(lift ? TOP_X : f.contact[0], f.contact[1]);
  const arrow = .70 * force;
  return <svg viewBox="0 0 366 152" className="mini-rig" aria-label={`${format(f.g.length * progress)} meters traveled`}>
    <path d="M39 135H350" stroke="#b9b29d" />
    <path d={`M43 ${start[1] - COM * s}H352 M43 ${end[1] - COM * s}H352`} strokeDasharray="3 4" stroke="#bcb6a8" />
    <path d={`M${start[0]} ${start[1]}L${end[0]} ${end[1]}`} stroke={lift ? '#789e90' : '#b79b62'} strokeWidth={lift ? 2 : 7} strokeDasharray={lift ? '4 4' : undefined} strokeLinecap="round" />
    <path d={`M${start[0]} ${start[1] + 9}L${body[0]} ${body[1] + 9}`} stroke="#9e5770" strokeWidth="3" strokeLinecap="round" />
    <rect x="320" y={end[1] + 3} width="7" height={132 - end[1]} rx="2" fill="#97a292" />
    <g transform={`translate(${body[0]} ${body[1]}) rotate(${lift ? 0 : -f.g.angle})`}>
      <rect x="-14" y="-16" width="28" height="13" rx="3" fill="#3b6d5d" />
      <rect x="-10" y="-23" width="20" height="9" rx="2" fill="#b38556" />
      <circle cx="-8" cy="-3" r="3.5" fill="#253c35" /><circle cx="8" cy="-3" r="3.5" fill="#253c35" />
    </g>
    {revealed && <g transform={`translate(${body[0] + (lift ? 0 : 13)} ${body[1] - (lift ? 25 : 15)}) rotate(${-f.g.angle})`}>
      <path d={`M0 0H${arrow}m-5-3 5 3-5 3`} stroke="#1c7155" fill="none" strokeWidth="2" />
    </g>}
  </svg>;
}
