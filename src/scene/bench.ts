import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeInstrument } from './instrument.ts';
import { COM, DATUM, EXTENSION, LOAD_Z, LIFT_X, LIFT_Z, TOP_X, WHEEL_RADIUS, rig } from '../rig.ts';
import { geometry, readGauge, steady, type Setup } from '../physics.ts';

const zOfLoad = LOAD_Z;
const width = .50;

function grain(base: string, kind: 'oak' | 'dark' | 'steel' | 'grit', seed: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const context = canvas.getContext('2d')!;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  context.fillStyle = base;
  context.fillRect(0, 0, 512, 192);
  for (let i = 0; i < (kind === 'grit' ? 5200 : 650); i++) {
    const y = random() * 192;
    const x = random() * 512;
    context.strokeStyle = random() > .4 ? `rgba(61,40,19,${random() * .13})` : `rgba(255,247,218,${random() * .24})`;
    context.lineWidth = kind === 'grit' ? 1.5 : 1;
    context.beginPath();
    context.moveTo(x, y);
    context.bezierCurveTo(x + 18, y - 1, x + 38, y + 5, x + (kind === 'grit' ? 2 : 15 + random() * 420), y + (kind === 'steel' ? 0 : random() * 3));
    context.stroke();
  }
  if (kind === 'oak' || kind === 'dark') {
    for (let i = 0; i < 7; i++) {
      const y = 8 + i * 27 + random() * 9;
      const shade = context.createLinearGradient(0, y - 3, 0, y + 3);
      shade.addColorStop(0, 'rgba(100,61,36,0)');
      shade.addColorStop(.5, 'rgba(88,52,34,.24)');
      shade.addColorStop(1, 'rgba(255,222,176,.20)');
      context.fillStyle = shade;
      context.fillRect(0, y - 3, 512, 6);
    }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function faceLabel(label: string, color = '#163230', clear = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d')!;
  if (!clear) {
    const fill = context.createLinearGradient(0, 0, 512, 128);
    fill.addColorStop(0, '#b89b66');
    fill.addColorStop(.6, '#eed9a5');
    fill.addColorStop(1, '#c5a774');
    context.fillStyle = fill;
    context.fillRect(0, 0, 512, 128);
    context.strokeStyle = '#6e583e';
    context.lineWidth = 4;
    context.strokeRect(8, 8, 496, 112);
  }
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '600 49px sans-serif';
  context.fillStyle = color;
  context.fillText(label, 256, 66, 490);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map, transparent: clear });
}

function makeRuler() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 0, 128);
  bg.addColorStop(0, '#b79b73');
  bg.addColorStop(.25, '#e1c997');
  bg.addColorStop(1, '#c3a87a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#69523d';
  ctx.strokeRect(3, 4, 2042, 120);
  ctx.fillStyle = '#544331';
  ctx.textAlign = 'center';
  ctx.font = '24px sans-serif';
  for (let i = 0; i <= 150; i++) {
    const x = 20 + i * (2008 / 150);
    const major = i % 10 === 0;
    ctx.fillRect(x, 10, major ? 3 : 1.7, major ? 73 : i % 5 === 0 ? 53 : 30);
    if (major) ctx.fillText(String(300 - i * 2), x, 114);
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.MeshStandardMaterial({ map, color: 0xffffff, roughness: .47, metalness: .3 });
}

export function makeBench(scene: T.Scene) {
  const oak = new T.MeshStandardMaterial({ map: grain('#cba878', 'oak', 48), roughness: .62 });
  const maple = new T.MeshStandardMaterial({ map: grain('#e4c49a', 'oak', 92), roughness: .58 });
  const cedar = new T.MeshStandardMaterial({ map: grain('#937451', 'dark', 35), roughness: .72 });
  const crateWood = new T.MeshStandardMaterial({ map: grain('#bb8150', 'oak', 51), roughness: .65 });
  const rough = new T.MeshStandardMaterial({ map: grain('#736b65', 'grit', 81), roughness: .94 });
  const metal = new T.MeshStandardMaterial({ map: grain('#b2b8b4', 'steel', 18), roughness: .26, metalness: .78 });
  const brass = new T.MeshStandardMaterial({ color: '#c8a36b', roughness: .28, metalness: .73 });
  const dark = new T.MeshStandardMaterial({ color: '#26393b', roughness: .63, metalness: .33 });
  const enamel = new T.MeshStandardMaterial({ color: '#284d48', roughness: .43, metalness: .36 });
  const slate = new T.MeshStandardMaterial({ color: '#535d57', roughness: .82 });
  const rubber = new T.MeshStandardMaterial({ color: '#20282a', roughness: .9 });
  const ivory = new T.MeshStandardMaterial({ color: '#ece3ce', roughness: .56 });
  const brassMark = faceLabel('SAKURA  /  RAMP BENCH');
  const base = new T.Group();
  scene.add(base);

  const pooled = new Map<string, T.BufferGeometry>();
  function box(parent: T.Object3D, mat: T.Material, x: number, y: number, z: number,
               sx: number, sy: number, sz: number, edge = .008) {
    const key = [sx, sy, sz, edge].join(':');
    let geo = pooled.get(key);
    if (!geo) {
      geo = new RoundedBoxGeometry(sx, sy, sz, 2, edge);
      pooled.set(key, geo);
    }
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function pin(parent: T.Object3D, mat: T.Material, x: number, y: number, z: number, radius: number, length: number) {
    const m = new T.Mesh(new T.CylinderGeometry(radius, radius, length, 20), mat);
    m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  box(base, oak, 0, -.053, .025, 3.06, .106, 1.38, .028);
  box(base, cedar, 0, -.161, .595, 2.87, .143, .087, .013);
  box(base, cedar, 0, -.161, -.55, 2.87, .143, .087, .013);
  for (const x of [-1.27, 1.27]) {
    for (const z of [-.53, .57]) box(base, oak, x, -.514, z, .146, .734, .143, .014);
    box(base, cedar, x, -.65, .012, .094, .095, 1.10);
  }
  const plate = new T.Mesh(new T.PlaneGeometry(.38, .09), brassMark);
  plate.position.set(.86, -.154, .64);
  base.add(plate);

  // Engraved brass position rail and paired T-slots guide the mobile foot.
  const ruler = new T.Mesh(new T.PlaneGeometry(2.95, .102), makeRuler());
  ruler.position.set(0, .002, .594);
  ruler.rotation.x = -Math.PI / 2;
  base.add(ruler);
  for (const z of [zOfLoad - .185, zOfLoad + .185]) {
    box(base, dark, -.18, .006, z, 2.37, .016, .054, .004);
    box(base, brass, -.18, .018, z, 2.37, .010, .017, .003);
  }

  const foot = new T.Group();
  base.add(foot);
  for (const z of [zOfLoad - .185, zOfLoad + .185]) {
    box(foot, enamel, 0, .042, z, .233, .049, .10);
    box(foot, dark, 0, .114, z, .115, .114, .064);
    box(foot, metal, 0, .177, z, .067, .11, .051);
    pin(foot, brass, 0, DATUM - .018, z, .033, .083);
    pin(foot, metal, 0, .044, z, .026, .111);
  }
  box(foot, slate, 0, .055, zOfLoad, .086, .041, .42);
  const footKnob = pin(foot, brass, 0, .076, zOfLoad + .30, .056, .044);
  pin(foot, dark, 0, .076, zOfLoad + .326, .031, .012);

  const mast = new T.Group();
  base.add(mast);
  const columns = [-.222, .222].map(z => {
    box(mast, enamel, TOP_X, .057, zOfLoad + z, .24, .10, .113);
    const post = box(mast, dark, TOP_X, .13, zOfLoad + z, .089, 1, .077);
    const rod = box(mast, metal, TOP_X, .15, zOfLoad + z, .058, 1, .054);
    const pivot = pin(mast, brass, TOP_X, 0, zOfLoad + z, .042, .115);
    pin(pivot, metal, 0, .064, 0, .019, .014);
    return { post, rod, pivot };
  });
  const landing = box(mast, oak, 1.293, 0, zOfLoad, .376, .067, .54);
  const landingLeg = box(mast, slate, 1.333, .1, zOfLoad + .155, .102, 1, .084);
  const landingLegRear = box(mast, slate, 1.333, .1, zOfLoad - .155, .102, 1, .084);
  const mastScale = new T.Mesh(new T.PlaneGeometry(.82, .047), makeRuler());
  mastScale.rotation.z = Math.PI / 2;
  mastScale.position.set(TOP_X + .067, .607, zOfLoad + .253);
  mast.add(mastScale);

  const lift = new T.Group();
  base.add(lift);
  const liftPost = box(lift, enamel, LIFT_X, .34, -.61, .077, 1, .09);
  const liftShelf = box(lift, maple, LIFT_X, DATUM - .029, LIFT_Z, .27, .057, .27);
  const liftBrace = box(lift, metal, LIFT_X, .535, -.551, .082, .066, .146);
  box(lift, brass, LIFT_X, .042, -.584, .22, .068, .13);
  const liftLabel = new T.Mesh(new T.PlaneGeometry(.24, .055), faceLabel('VERTICAL LIFT'));
  liftLabel.position.set(LIFT_X, .191, LIFT_Z + .137);
  lift.add(liftLabel);

  const deck = new T.Group();
  base.add(deck);
  // A full-width upper panel overlaps the narrower panel carried by the sliding foot.
  const lower = box(deck, maple, 0, -.025, 0, 1, .050, width, .008);
  const upper = box(deck, maple, 0, -.024, 0, 1, .048, width - .062, .009);
  const sideRails = [-.242, .242].map(z => box(deck, enamel, 0, -.04, z, 1, .045, .027, .006));
  const lowerRails = [-.208, .208].map(z => box(deck, metal, 0, -.064, z, 1, .027, .027, .006));
  const panelJoints = [-1, 1].flatMap(sign => [-.234, .234].map(z => ({ sign, mesh: pin(deck, brass, 0, -.024, z, .021, .024) })));
  const datumMarks = [box(deck, brass, 0, .002, .214, .012, .005, .059), box(deck, brass, 0, .002, .214, .012, .005, .059)];
  const centreline = box(deck, ivory, 0, .0015, -.182, 1, .003, .008, .001);
  const topDatum = new T.Object3D();
  const liftDatum = new T.Object3D();
  deck.add(topDatum);
  lift.add(liftDatum);

  const payload = new T.Group();
  const crate = new T.Group();
  const cart = new T.Group();
  base.add(payload);
  const loadCentre = new T.Object3D();
  loadCentre.position.y = COM;
  payload.add(crate, cart, loadCentre);
  box(crate, crateWood, 0, .091, 0, .248, .178, .240, .012);
  for (const z of [-.124, .124]) {
    for (let i = 0; i < 4; i++) box(crate, i % 2 ? oak : crateWood, 0, .027 + i * .045, z, .247, .039, .012, .003);
    for (const x of [-.101, .101]) {
      box(crate, cedar, x, .091, z + Math.sign(z) * .008, .027, .184, .017);
      for (const y of [.035, .144]) pin(crate, brass, x, y, z + Math.sign(z) * .017, .007, .005);
    }
  }
  for (const x of [-.087, .087]) box(crate, cedar, x, .009, 0, .057, .018, .253);
  box(crate, enamel, 0, .151, 0, .035, .026, .262);
  const crateBadge = new T.Mesh(new T.PlaneGeometry(.126, .032), faceLabel('PAYLOAD'));
  crateBadge.position.set(0, .089, .135);
  crate.add(crateBadge);
  pin(crate, brass, .128, .107, 0, .016, .067);

  box(cart, enamel, 0, .067, 0, .264, .048, .229, .012);
  box(cart, metal, 0, .093, 0, .249, .015, .219);
  box(cart, crateWood, -.012, .133, 0, .174, .065, .162, .008);
  box(cart, cedar, -.012, .168, 0, .177, .012, .162, .006);
  for (const x of [-.072, .042]) box(cart, brass, x, .158, 0, .021, .024, .174, .004);
  pin(cart, brass, .128, .107, 0, .017, .065);
  const cartBadge = new T.Mesh(new T.PlaneGeometry(.108, .029), faceLabel('IDEAL CART'));
  cartBadge.position.set(-.012, .135, .083);
  cart.add(cartBadge);

  const wheels: T.Group[] = [];
  for (const x of [-.091, .091]) {
    pin(cart, metal, x, WHEEL_RADIUS, 0, .009, .284);
    for (const z of [-.13, .13]) {
      const wheel = new T.Group();
      wheel.position.set(x, WHEEL_RADIUS, z);
      cart.add(wheel);
      pin(wheel, rubber, 0, 0, 0, WHEEL_RADIUS, .032);
      pin(wheel, metal, 0, 0, Math.sign(z) * .016, .031, .007);
      pin(wheel, enamel, 0, 0, Math.sign(z) * .020, .013, .009);
      box(wheel, brass, .019, 0, Math.sign(z) * .020, .017, .006, .005, .001);
      wheels.push(wheel);
    }
  }

  const liftRing = new T.Mesh(new T.TorusGeometry(.011, .003, 8, 22), brass);
  liftRing.position.set(0, .183, 0);
  payload.add(liftRing);
  const instrument = makeInstrument();
  base.add(instrument.group);
  const ghost = new T.Line(new T.BufferGeometry(), new T.LineDashedMaterial({ color: '#8c4056', dashSize: .035, gapSize: .018, transparent: true, opacity: .9, depthTest: false }));
  ghost.renderOrder = 5;
  base.add(ghost);
  const ghostPosition = new T.BufferAttribute(new Float32Array(6), 3);
  ghost.geometry.setAttribute('position', ghostPosition);
  ghost.frustumCulled = false;
  const trailPosition = new T.BufferAttribute(new Float32Array(6), 3);
  const trail = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#366759', depthTest: false }));
  trail.geometry.setAttribute('position', trailPosition);
  trail.frustumCulled = false;
  trail.renderOrder = 6;
  const up = new T.Vector3(1, 0, 0);
  const newForce = new T.ArrowHelper(up, new T.Vector3(), .30, 0x257361, .042, .028);
  const oldForce = new T.ArrowHelper(up, new T.Vector3(), .30, 0xa84860, .042, .028);
  base.add(trail, newForce, oldForce);
  for (const arrow of [newForce, oldForce]) {
    (arrow.line.material as T.Material).depthTest = false;
    (arrow.cone.material as T.Material).depthTest = false;
    arrow.line.renderOrder = arrow.cone.renderOrder = 7;
  }
  function alignForce(arrow: T.ArrowHelper, model: ReturnType<typeof rig>, force: number, z: number) {
    up.set(model.g.cos, model.g.sin, 0);
    arrow.setDirection(up);
    arrow.setLength(force * .0135, Math.min(.058, force * .006), .035);
    arrow.position.set(model.centre[0], model.centre[1] + .062, z);
  }

  function update(setup: Setup, fraction: number, engagement: number, showInstrument: boolean, film: boolean) {
    const frame = rig(setup, fraction);
    const rampGeometry = geometry({ ...setup, route: 'ramp' });
    const x = TOP_X - rampGeometry.run;
    foot.position.x = x;
    const y = DATUM + rampGeometry.height;
    for (const { post, rod, pivot } of columns) {
      post.scale.y = y * .59;
      post.position.y = y * .295;
      rod.scale.y = y * .75;
      rod.position.y = y * .61;
      pivot.position.y = y - .023;
    }
    landing.position.y = y - .0335;
    for (const leg of [landingLeg, landingLegRear]) {
      leg.scale.y = y - .06;
      leg.position.y = (y - .06) / 2;
    }
    const isLift = setup.route === 'lift';
    mast.visible = !isLift;
    deck.visible = !isLift;
    foot.visible = !isLift;
    lift.visible = true;
    liftPost.position.y = (y + .12) / 2;
    liftPost.scale.y = y + .12;
    liftShelf.position.y = DATUM + (isLift && fraction >= .999 ? setup.height : 0) - .0285;
    liftBrace.position.y = y + .1;
    deck.position.set(x, DATUM, zOfLoad);
    deck.rotation.z = rampGeometry.angle * Math.PI / 180;
    const travel = rampGeometry.length;
    topDatum.position.x = travel;
    liftDatum.position.set(LIFT_X, y, LIFT_Z);
    const fullLength = travel + EXTENSION * 2;
    const material = setup.payload === 'cart' || setup.surface === 'ideal' ? maple : setup.surface === 'medium' ? oak : rough;
    lower.material = material;
    upper.material = material;
    lower.scale.x = fullLength * .65;
    lower.position.x = -EXTENSION + lower.scale.x / 2;
    upper.scale.x = fullLength * .61;
    upper.position.x = travel + EXTENSION - upper.scale.x / 2;
    for (const rail of sideRails) {
      rail.scale.x = fullLength;
      rail.position.x = travel / 2;
    }
    for (const rail of lowerRails) {
      rail.scale.x = fullLength * .95;
      rail.position.x = travel / 2;
    }
    for (const { sign, mesh } of panelJoints) mesh.position.x = sign < 0 ? -.094 : travel + .094;
    centreline.scale.x = travel;
    centreline.position.x = travel / 2;
    datumMarks[1].position.x = travel;
    payload.position.fromArray(frame.contact);
    payload.rotation.z = isLift ? 0 : frame.g.angle * Math.PI / 180;
    liftRing.visible = isLift;
    crate.visible = setup.payload === 'crate';
    cart.visible = setup.payload === 'cart';
    for (const wheel of wheels) wheel.rotation.z = isLift ? 0 : -frame.s / WHEEL_RADIUS;
    instrument.group.visible = showInstrument;
    instrument.group.position.fromArray(frame.hitch);
    instrument.group.rotation.z = frame.g.angle * Math.PI / 180;
    if (showInstrument) {
      const force = steady(setup).force * engagement;
      instrument.update(readGauge(force, setup.zero, setup.division).indicated, engagement, force);
    }
    ghost.visible = trail.visible = newForce.visible = oldForce.visible = film;
    if (film) {
      const shortSetup = { ...setup, length: .60 };
      const short = rig(shortSetup, fraction);
      ghostPosition.setXYZ(0, short.start[0], short.start[1] + .055, -.20);
      ghostPosition.setXYZ(1, short.top[0], short.top[1] + .055, -.20);
      ghostPosition.needsUpdate = true;
      ghost.computeLineDistances();
      trailPosition.setXYZ(0, frame.start[0], frame.start[1] + .031, .345);
      trailPosition.setXYZ(1, frame.top[0], frame.top[1] + .031, .345);
      trailPosition.needsUpdate = true;
      alignForce(newForce, frame, steady(setup).force, .35);
      alignForce(oldForce, short, steady(shortSetup).force, -.20);
    }
    return frame;
  }

  return { update, footKnob, handle: instrument.handle, hitch: instrument.group, wheels, payload, topDatum, liftDatum, loadCentre };
}
