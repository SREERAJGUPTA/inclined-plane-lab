export const G = 9.81;
export const RAD = Math.PI / 180;
export const LIMITS = { minLength: .35, maxLength: 2.2, maxHeight: .8, maxAngle: 60, maxWeight: 150, maxEffort: 250 } as const;
export const GAUGE_RANGE = 100;

export const surfaces = {
  ideal: { name: 'Smooth', detail: 'frictionless reference', static: 0, kinetic: 0 },
  medium: { name: 'Medium', detail: 'oak practice panel', static: .32, kinetic: .20 },
  rough: { name: 'Rough', detail: 'grit practice panel', static: .50, kinetic: .30 }
} as const;

export type Surface = keyof typeof surfaces;
export type Route = 'ramp' | 'lift';
export type Payload = 'cart' | 'crate';
export type Lock = 'height' | 'length';
export type Geometry = { height: number; length: number; run: number; angle: number; sin: number; cos: number };
export type Setup = {
  route: Route; locked: Lock; height: number; length: number; weight: number;
  surface: Surface; payload: Payload; limitMode: boolean; effortLimit: number;
  zero: number; division: number
};
export type Reading = { trueForce: number; indicated: number; rounded: number | null; over: boolean };
export type Vector = [number, number];
export type Forces = { weight: Vector; normal: Vector; effort: Vector; friction: Vector; brake: Vector; parallel: Vector; perpendicular: Vector };

export const defaultSetup: Setup = {
  route: 'ramp', locked: 'height', height: .30, length: 1.20, weight: 60,
  surface: 'ideal', payload: 'cart', limitMode: false, effortLimit: 18, zero: 0, division: .1
};
export const releaseSetup: Setup = { ...defaultSetup, locked: 'length', height: 1.2 * Math.sin(30 * RAD), payload: 'crate', surface: 'rough' };
export const cases = [
  { label: 'Direct lift', route: 'lift', length: .30 },
  { label: 'Short ramp', route: 'ramp', length: .60 },
  { label: 'Medium ramp', route: 'ramp', length: 1.20 },
  { label: 'Long ramp', route: 'ramp', length: 1.80 }
] as const;

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function within(value: number, min: number, max: number, name: string) {
  if (!Number.isFinite(value) || value < min - 1e-9 || value > max + 1e-9) {
    throw new RangeError(`${name} must be between ${min.toFixed(3)} and ${max.toFixed(3)}.`);
  }
  return clamp(value, min, max);
}

export function lengthBounds(height: number): [number, number] {
  return [Math.max(LIMITS.minLength, height / Math.sin(LIMITS.maxAngle * RAD)), LIMITS.maxLength];
}

export function runBounds(height: number): [number, number] {
  return lengthBounds(height).map(length => Math.sqrt(Math.max(0, length ** 2 - height ** 2))) as [number, number];
}

export function maxAngle(length: number) {
  return Math.min(LIMITS.maxAngle, Math.asin(Math.min(1, LIMITS.maxHeight / length)) / RAD);
}

export function geometry(setup: Pick<Setup, 'route' | 'length' | 'height'>): Geometry {
  const height = within(setup.height, 0, LIMITS.maxHeight, 'Rise');
  if (setup.route === 'lift') {
    return { height, length: height, run: 0, angle: 90, sin: 1, cos: 0 };
  }
  const length = within(setup.length, ...lengthBounds(height), 'Slope length');
  const sin = height / length;
  const run = Math.sqrt(Math.max(0, (length - height) * (length + height)));
  return { height, length, run, angle: Math.atan2(height, run) / RAD, sin, cos: run / length };
}

export function validateSetup(setup: Setup) {
  if (!['ramp', 'lift'].includes(setup.route) || !(setup.surface in surfaces) ||
      !['crate', 'cart'].includes(setup.payload) || !['height', 'length'].includes(setup.locked) ||
      ![.1, .5, 1].includes(setup.division) || typeof setup.limitMode !== 'boolean') {
    throw new RangeError('Choose a supported route, payload, surface and gauge scale.');
  }
  const ramp = geometry({ ...setup, route: 'ramp' });
  within(setup.weight, 1, LIMITS.maxWeight, 'Payload weight');
  within(setup.effortLimit, 0, LIMITS.maxEffort, 'Effort limit');
  within(setup.zero, -5, 5, 'Zero offset');
  return ramp;
}

export type GeometryField = 'height' | 'length' | 'run' | 'angle';
export function changeGeometry(setup: Setup, field: GeometryField, value: number): Setup {
  const ramp = geometry({ ...setup, route: 'ramp' });
  if (field === 'height') {
    const height = within(value, 0, LIMITS.maxHeight, 'Rise');
    const run = clamp(ramp.run, ...runBounds(height));
    return { ...setup, height, length: Math.hypot(height, run) };
  }
  if (field === 'run') {
    return { ...setup, length: Math.hypot(ramp.height, within(value, ...runBounds(ramp.height), 'Horizontal run')) };
  }
  if (field === 'angle') {
    const angle = within(value, 0, maxAngle(ramp.length), 'Inclination');
    return { ...setup, height: ramp.length * Math.sin(angle * RAD) };
  }
  const bounds: [number, number] = setup.locked === 'height' ? lengthBounds(ramp.height) : [LIMITS.minLength, LIMITS.maxLength];
  const length = within(value, ...bounds, 'Slope length');
  const height = setup.locked === 'height' ? ramp.height : length * Math.sin(Math.min(ramp.angle, maxAngle(length)) * RAD);
  return { ...setup, length, height };
}

export function coefficients(setup: Setup) {
  return setup.route === 'lift' || setup.payload === 'cart' ? surfaces.ideal : surfaces[setup.surface];
}

export function readGauge(trueForce: number, zero: number, division: number): Reading {
  const indicated = trueForce + zero;
  const over = indicated > GAUGE_RANGE + 1e-9;
  const rounded = over ? null : Number((Math.round((indicated + 1e-9) / division) * division).toFixed(2));
  return { trueForce, indicated, rounded, over };
}

export function steady(setup: Setup, fraction = 1) {
  const g = geometry(setup);
  const f = clamp(fraction, 0, 1);
  const material = coefficients(setup);
  const normal = setup.weight * g.cos;
  const downslope = setup.weight * g.sin;
  const friction = material.kinetic * normal;
  const force = downslope + friction;
  const breakaway = downslope + material.static * normal;
  const distance = g.length * f;
  const rise = g.height * f;
  const useful = setup.weight * rise;
  const dissipated = friction * distance;
  const input = force * distance;
  return {
    g, normal, downslope, friction, force, breakaway, material, distance, rise, useful, dissipated, input,
    vr: g.height > 0 ? g.length / g.height : null,
    ma: g.height > 0 && force > 0 ? setup.weight / force : null,
    efficiency: g.height > 0 && input > 0 ? useful / input : null,
    workGravity: -useful, workFriction: -dissipated,
    reading: readGauge(force, setup.zero, setup.division)
  };
}

export function canStart(setup: Setup) {
  const m = steady(setup);
  return !setup.limitMode || (m.material.static > 0
    ? setup.effortLimit > m.breakaway + 1e-8
    : setup.effortLimit + 1e-8 >= m.breakaway);
}

export function releaseModel(setup: Setup) {
  const g = geometry({ ...setup, route: 'ramp' });
  const material = surfaces[setup.surface];
  const normal = setup.weight * g.cos;
  const downslope = setup.weight * g.sin;
  const maxStatic = material.static * normal;
  const slides = downslope > maxStatic + 1e-9;
  const accel = slides ? G * (g.sin - material.kinetic * g.cos) : 0;
  return {
    g, material, normal, downslope, maxStatic, slides, accel,
    threshold: Math.atan(material.static) / RAD,
    friction: slides ? material.kinetic * normal : downslope,
    stopTime: slides ? Math.sqrt(2 * g.length / accel) : 0
  };
}

export function releaseAt(setup: Setup, elapsed: number) {
  const m = releaseModel(setup);
  const t = clamp(elapsed, 0, m.stopTime);
  const travel = Math.min(m.g.length, .5 * m.accel * t * t);
  const speed = m.accel * t;
  const drop = travel * m.g.sin;
  return {
    ...m, t, travel, position: m.g.length - travel, fraction: 1 - travel / m.g.length,
    speed, velocity: speed === 0 ? 0 : -speed, signedAcceleration: m.accel === 0 ? 0 : -m.accel,
    gravityWork: setup.weight * drop, frictionWork: -m.friction * travel,
    kinetic: .5 * (setup.weight / G) * speed * speed,
    ended: m.slides && elapsed >= m.stopTime
  };
}

export function forceVectors(setup: Setup, mode: 'steady' | 'held' | 'release'): Forces {
  const g = geometry(setup);
  const along = (value: number): Vector => [value * g.cos, value * g.sin];
  const across = (value: number): Vector => [-value * g.sin, value * g.cos];
  const m = steady(setup);
  const r = mode === 'release' ? releaseModel(setup) : null;
  const frictionHeld = Math.min(m.downslope, m.material.static * m.normal);
  const friction = mode === 'steady' ? -m.friction : (r?.friction ?? frictionHeld);
  return {
    weight: [0, -setup.weight],
    normal: across(m.normal), effort: along(mode === 'steady' ? m.force : 0),
    friction: along(friction), brake: along(mode === 'held' ? m.downslope - frictionHeld : 0),
    parallel: along(-m.downslope), perpendicular: across(-m.normal)
  };
}

export function caseSetup(index: number): Setup {
  const sample = cases[index];
  return { ...defaultSetup, route: sample.route, length: sample.route === 'ramp' ? sample.length : defaultSetup.length };
}

export function matchesReading(input: number, reading: Reading, division: number) {
  return reading.rounded !== null && Number.isFinite(input) && Math.abs(reading.rounded - input) <= division / 2 + 1e-9;
}

export function format(value: number | null, decimals = 2) {
  return value === null ? '—' : value.toFixed(decimals);
}
