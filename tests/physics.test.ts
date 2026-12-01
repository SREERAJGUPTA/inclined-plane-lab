import { test } from 'node:test';
import assert from 'node:assert/strict';
import { caseSetup, steady, releaseAt, releaseModel, defaultSetup, releaseSetup, geometry, changeGeometry, forceVectors, readGauge, matchesReading, validateSetup, canStart } from '../src/physics.ts';
import { rig, DATUM, COM, TOP_X, EXTENSION } from '../src/rig.ts';

function near(actual: number, expected: number, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should equal ${expected} ± ${tolerance}`);
}

test('60 N same-height reference reproduces the four independent force and distance pairs', () => {
  for (const [index, [force, distance]] of [[60,.30],[30,.60],[15,1.20],[10,1.80]].entries()) {
    const full = steady(caseSetup(index));
    near(full.force, force); near(full.distance, distance); near(full.useful, 18); near(full.input, 18);
    const partial = steady(caseSetup(index), .37);
    near(partial.distance, distance * .37); near(partial.input, 6.66); near(partial.rise, .111);
  }
});

test('medium sliding case, force, work, MA and efficiency', () => {
  const m = steady({ ...defaultSetup, payload: 'crate', surface: 'medium' });
  near(m.normal, 58.09475, .00001); near(m.force, 26.61895, .00001);
  near(m.input, 31.94274, .00001); near(m.dissipated, 13.94274, .00001);
  near(m.useful, 18); near(m.efficiency! * 100, 56.35083, .00001); near(m.ma!, 2.25403, .00001);
  near(m.efficiency!, m.ma! / m.vr!); near(m.input + m.workGravity + m.workFriction, 0);
  assert.ok(m.breakaway > m.force);
});

test('release threshold, static response and exact pre-impact travel stop', () => {
  const at20 = changeGeometry(releaseSetup, 'angle', 20);
  const at30 = changeGeometry(releaseSetup, 'angle', 30);
  near(releaseModel(at20).threshold, 26.565051177);
  assert.equal(releaseModel(at20).slides, false);
  assert.equal(releaseModel(at30).slides, true);
  near(releaseModel(at20).friction, 20.5212085995);
  assert.ok(releaseModel(at20).friction < releaseModel(at20).maxStatic);
  const atThreshold = changeGeometry(releaseSetup, 'angle', 26.565051177078);
  assert.equal(releaseModel(atThreshold).slides, false);
  const r = releaseAt(at30, 10);
  near(r.accel, 2.3562872367);
  near(r.t, 1.009233146, .00001);
  near(r.travel, 1.20); near(r.position, 0);
  near(r.gravityWork + r.frictionWork, r.kinetic);
  assert.equal(r.ended, true);
});

test('lock height fixes the physical top pivot and all routes share the absolute COM datums', () => {
  for (const index of [0, 1, 2, 3]) {
    const c = caseSetup(index);
    const start = rig(c, 0);
    const end = rig(c, 1);
    near(start.centre[1], DATUM + COM);
    near(end.centre[1], DATUM + COM + .30);
    near(Math.hypot(end.centre[0]-start.centre[0],end.centre[1]-start.centre[1]), geometry(c).length);
    if (c.route === 'ramp') near(end.top[0], TOP_X);
  }
  const longer = changeGeometry(defaultSetup, 'run', 1.7);
  assert.deepEqual(rig(defaultSetup, 0).top, rig(longer, 1).top);
  assert.ok(rig(longer, 0).start[0] < rig(defaultSetup, 0).start[0]);
  const steepest = changeGeometry({ ...defaultSetup, length: .6 }, 'angle', 60);
  assert.ok(rig(steepest, 1).offset + .13 < EXTENSION);
  const fixed = changeGeometry(defaultSetup, 'angle', 25);
  near(fixed.length, defaultSetup.length); near(fixed.height, .5071419141);
});

test('steady force vectors close and held brake carries the unbalanced component', () => {
  for (const setup of [defaultSetup, { ...defaultSetup, payload: 'crate', surface: 'rough' } as const, caseSetup(0)]) {
    const f = forceVectors(setup, 'steady');
    for (const i of [0, 1]) near(f.weight[i] + f.normal[i] + f.effort[i] + f.friction[i], 0);
    near(f.effort[0] * f.normal[0] + f.effort[1] * f.normal[1], 0);
  }
  const held = forceVectors(releaseSetup, 'held');
  assert.ok(held.brake[0] > 0);
  for (const i of [0, 1]) near(held.weight[i] + held.normal[i] + held.friction[i] + held.brake[i], 0);
});

test('gauge bias, quantisation, range and scoring affect measurement only', () => {
  const nominal = steady(defaultSetup);
  const biased = steady({ ...defaultSetup, zero: -.3, division: .5 });
  near(nominal.force, biased.force); near(nominal.input, biased.input);
  near(biased.reading.indicated, 14.7); near(biased.reading.rounded!, 14.5);
  assert.ok(matchesReading(14.6, biased.reading, .5));
  assert.equal(matchesReading(15, biased.reading, .5), false);
  assert.equal(readGauge(120, 1, .5).rounded, null);
  assert.equal(readGauge(100, 0, .5).over, false);
});

test('flat and unsupported inputs', () => {
  const flat = steady({ ...defaultSetup, height: 0 });
  assert.equal(flat.ma, null); assert.equal(flat.vr, null); assert.equal(flat.efficiency, null);
  near(flat.input, 0);
  assert.throws(() => changeGeometry(defaultSetup, 'run', NaN), RangeError);
  assert.throws(() => changeGeometry(defaultSetup, 'length', .15), RangeError);
  assert.throws(() => validateSetup({ ...defaultSetup, weight: -1 }), RangeError);
});

test('18 N design capacity and board range with ideal and rough panels', () => {
  assert.ok(canStart({ ...defaultSetup, length: 1, limitMode: true }));
  assert.equal(canStart({ ...defaultSetup, length: .99, limitMode: true }), false);
  assert.ok(steady({ ...defaultSetup, length: 1.30, payload: 'crate', surface: 'rough' }).force > 18);
  assert.equal(canStart({ ...defaultSetup, length: 1.2, payload: 'crate', surface: 'medium', limitMode: true, effortLimit: 30 }), false);
});
