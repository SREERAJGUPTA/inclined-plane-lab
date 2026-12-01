import { clamp, geometry, type Setup } from './physics.ts';

export const DATUM = .237;
export const TOP_X = .89;
export const LOAD_Z = .035;
export const LIFT_X = 1.255;
export const LIFT_Z = -.48;
export const COM = .107;
export const EXTENSION = .23;
export const WHEEL_RADIUS = .047;
export type Point3 = [number, number, number];

export function rig(setup: Setup, fraction: number) {
  const g = geometry(setup);
  const p = clamp(fraction, 0, 1);
  const lift = setup.route === 'lift';
  const start: Point3 = [lift ? LIFT_X : TOP_X - g.run, DATUM, lift ? LIFT_Z : LOAD_Z];
  const top: Point3 = [lift ? LIFT_X : TOP_X, DATUM + g.height, start[2]];
  const offset = lift ? 0 : COM * g.sin / (1 + g.cos);
  const s = g.length * p + offset;
  const contact: Point3 = [start[0] + s * g.cos, start[1] + s * g.sin, start[2]];
  const centre: Point3 = lift
    ? [contact[0], contact[1] + COM, contact[2]]
    : [contact[0] - COM * g.sin, contact[1] + COM * g.cos, contact[2]];
  const hitch: Point3 = lift
    ? [centre[0], centre[1] + .084, centre[2]]
    : [contact[0] + .136 * g.cos - COM * g.sin, contact[1] + .136 * g.sin + COM * g.cos, contact[2]];
  return { g, start, top, contact, centre, hitch, p, offset, s };
}
