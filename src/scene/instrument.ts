import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const RANGE = 100;
const DIAL_WIDTH = 0.196;
const DIAL_CENTER = 0.214;
const DIAL_Y = 0.039;
const DIAL_Z = 0.036;
const DIAL_HEIGHT = 0.028;
const SPRING_START = 0.123;
const SPRING_LENGTH = 0.174;
const MAX_EXTENSION = 0.027;
const STRAP_SEGMENTS = 12;

function metal(color: string, metalness: number, roughness: number) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

function addMesh(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x: number,
  y = 0,
  z = 0,
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function chamfered(
  parent: THREE.Group,
  material: THREE.Material,
  width: number,
  height: number,
  depth: number,
  radius: number,
  x: number,
  y = 0,
  z = 0,
) {
  const geometry = new RoundedBoxGeometry(width, height, depth, 2, radius);
  const mesh = addMesh(parent, geometry, material, x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function dialFraction(forceN: number) {
  return 0.90 - 0.81 * THREE.MathUtils.clamp(forceN / RANGE, 0, 1);
}

function makeDialTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 146;
  const context = canvas.getContext('2d');
  if (!context) return null;

  const { width, height } = canvas;
  const tint = context.createLinearGradient(0, 0, 0, height);
  tint.addColorStop(0, '#f5f1e4');
  tint.addColorStop(0.48, '#e5e0d0');
  tint.addColorStop(1, '#eae5d6');
  context.fillStyle = tint;
  context.fillRect(0, 0, width, height);
  context.strokeStyle = '#b3ad99';
  context.lineWidth = 3;
  context.strokeRect(4, 4, width - 8, height - 8);

  context.strokeStyle = '#283e37';
  context.fillStyle = '#23352f';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '600 36px sans-serif';
  for (let force = 0; force <= RANGE; force += 5) {
    const x = dialFraction(force) * width;
    const numbered = force % 20 === 0;
    const tickHeight = numbered ? 48 : force % 10 === 0 ? 34 : 21;
    context.lineWidth = numbered ? 5 : 3;
    context.beginPath();
    context.moveTo(x, 133);
    context.lineTo(x, 133 - tickHeight);
    context.stroke();
    if (numbered) context.fillText(String(force), x, 49);
  }
  context.font = 'bold 39px sans-serif';
  context.fillText('N', width * 0.966, 58);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

class SpringPath extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super();
  }

  override getPoint(t: number, target = new THREE.Vector3()) {
    const phase = t * Math.PI * 2 * 12;
    const radius = 0.015 * Math.min(1, 18 * t, 18 * (1 - t));
    return target.set(SPRING_LENGTH * t, Math.cos(phase) * radius, Math.sin(phase) * radius);
  }
}

function makeStrapGeometry() {
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array((STRAP_SEGMENTS + 1) * 6), 3);
  positions.setUsage(THREE.DynamicDrawUsage);
  const indices: number[] = [];
  for (let segment = 0; segment < STRAP_SEGMENTS; segment++) {
    const left = segment * 2;
    indices.push(left, left + 1, left + 2, left + 2, left + 1, left + 3);
  }
  geometry.setAttribute('position', positions);
  geometry.setIndex(indices);
  return { geometry, positions };
}

/** Build a spring balance whose frame is measured from the load's hitch. */
export function makeInstrument(): {
  group: THREE.Group;
  handle: THREE.Object3D;
  update(indicatedForce: number, tension: number, trueForce?: number): void;
} {
  const group = new THREE.Group();
  group.name = 'Spring balance';
  const casing = new THREE.Group();
  casing.name = 'Spring balance casing';
  group.add(casing);

  const stainless = metal('#bcc3bd', 0.54, 0.31);
  const polished = metal('#e5e4d9', 0.52, 0.24);
  const brass = metal('#b69a61', 0.57, 0.38);
  const petrol = metal('#234640', 0.08, 0.65);
  const gripRubber = metal('#192e2d', 0.02, 0.81);
  const well = metal('#23332f', 0.12, 0.76);

  const { geometry: strapGeometry, positions } = makeStrapGeometry();
  const strap = addMesh(group, strapGeometry, new THREE.MeshStandardMaterial({
    color: '#344f44',
    roughness: 0.83,
    side: THREE.DoubleSide,
  }), 0);
  strap.name = 'Load strap';
  strap.frustumCulled = false;
  const ringGeometry = new THREE.TorusGeometry(0.010, 0.0027, 8, 23);
  addMesh(group, ringGeometry, polished, 0.009, 0.002);
  addMesh(group, ringGeometry, stainless, 0.073, 0.002);

  const drawbar = addMesh(group, new THREE.CylinderGeometry(0.0043, 0.0043, 0.050, 12),
    polished, (0.074 + SPRING_START) / 2, -0.003);
  drawbar.rotation.z = Math.PI / 2;
  addMesh(group, new THREE.TorusGeometry(0.006, 0.0017, 8, 14),
    brass, SPRING_START, -0.003);

  // Rear shell and two end collars support the rails around the exposed well.
  chamfered(casing, stainless, 0.259, 0.092, 0.018, 0.008, 0.216, 0.003, -0.026);
  chamfered(casing, well, 0.222, 0.056, 0.004, 0.001, 0.213, -0.007, -0.0168);
  for (const x of [0.091, 0.333]) {
    chamfered(casing, stainless, 0.026, 0.092, 0.071, 0.006, x, 0.006, -0.002);
    chamfered(casing, brass, 0.012, 0.077, 0.072, 0.004, x, 0.005, -0.001);
  }
  chamfered(casing, brass, 0.238, 0.033, 0.017, 0.003, 0.212, 0.038, 0.0265);
  chamfered(casing, stainless, 0.239, 0.012, 0.014, 0.003, 0.212, -0.033, 0.026);
  chamfered(casing, petrol, 0.214, 0.0025, 0.007, 0.001, 0.213, 0.021, 0.030);

  const screwGeometry = new THREE.CylinderGeometry(0.0033, 0.0033, 0.0017, 12);
  const slotGeometry = new THREE.BoxGeometry(0.0045, 0.0006, 0.0006);
  for (const x of [0.106, 0.317]) {
    for (const y of [-0.032, 0.037]) {
      const screw = addMesh(casing, screwGeometry, polished, x, y, 0.0355);
      screw.rotation.x = Math.PI / 2;
      addMesh(casing, slotGeometry, well, x, y, 0.0367).rotation.z = Math.PI / 5;
    }
  }
  addMesh(casing, new THREE.PlaneGeometry(DIAL_WIDTH, DIAL_HEIGHT),
    new THREE.MeshStandardMaterial({ color: '#efece3', map: makeDialTexture(), roughness: 0.72 }),
    DIAL_CENTER, DIAL_Y, DIAL_Z);

  const spring = addMesh(group, new THREE.TubeGeometry(new SpringPath(), 144, 0.0018, 7, false),
    polished, SPRING_START, -0.003);
  spring.name = 'Spring helix';
  addMesh(casing, new THREE.TorusGeometry(0.006, 0.0017, 8, 14), brass,
    SPRING_START + SPRING_LENGTH, -0.003);
  const backPin = addMesh(casing, new THREE.CylinderGeometry(0.004, 0.004, 0.042, 14),
    polished, 0.316, -0.003);
  backPin.rotation.z = Math.PI / 2;

  const pointerProfile = new THREE.Shape();
  pointerProfile.moveTo(-0.0052, -0.007);
  pointerProfile.lineTo(0.0052, -0.007);
  pointerProfile.lineTo(0.0031, 0.001);
  pointerProfile.lineTo(0, 0.0055);
  pointerProfile.lineTo(-0.0031, 0.001);
  const pointer = addMesh(casing, new THREE.ShapeGeometry(pointerProfile),
    new THREE.MeshStandardMaterial({ color: '#b53d36', roughness: 0.56, emissive: '#331410' }),
    DIAL_CENTER, 0.020, 0.038);
  pointer.name = 'Calibration cursor';

  const handle = new THREE.Group();
  handle.name = 'Balance handle';
  handle.position.set(0.384, 0, 0);
  casing.add(handle);
  const loopPoints = [
    [-0.035, 0], [-0.021, 0.029], [-0.007, 0.039], [0.025, 0.037],
    [0.037, 0.025], [0.037, -0.025], [0.025, -0.037], [-0.007, -0.039], [-0.021, -0.029],
  ];
  const loop = new THREE.CatmullRomCurve3(loopPoints.map(([x, y]) => new THREE.Vector3(x, y, 0)), true);
  addMesh(handle, new THREE.TubeGeometry(loop, 42, 0.0043, 8, true), stainless, 0).castShadow = true;
  chamfered(handle, gripRubber, 0.018, 0.064, 0.024, 0.007, 0.037);
  const gripRib = new THREE.TorusGeometry(0.009, 0.0008, 5, 12);
  for (const y of [-0.019, -0.0095, 0, 0.0095, 0.019]) {
    addMesh(handle, gripRib, petrol, 0.037, y).rotation.x = Math.PI / 2;
  }
  addMesh(casing, new THREE.TorusGeometry(0.008, 0.0021, 8, 18), brass, 0.348);

  let previousTension = -1;
  function update(indicatedForce: number, tension: number, trueForce = indicatedForce) {
    const engagement = Number.isFinite(tension) ? THREE.MathUtils.clamp(tension, 0, 1) : 0;
    const load = Number.isFinite(trueForce) ? THREE.MathUtils.clamp(trueForce / RANGE, 0, 1) : 0;
    const dialReading = Number.isFinite(indicatedForce) ? indicatedForce : 0;
    const extension = MAX_EXTENSION * load * engagement;
    casing.position.x = extension;
    spring.scale.x = 1 + extension / SPRING_LENGTH;
    pointer.position.x = DIAL_CENTER + (dialFraction(dialReading) - 0.5) * DIAL_WIDTH;

    if (engagement === previousTension) return;
    previousTension = engagement;
    for (let i = 0; i <= STRAP_SEGMENTS; i++) {
      const fraction = i / STRAP_SEGMENTS;
      const x = THREE.MathUtils.lerp(0.014, 0.067, fraction);
      const sag = 0.011 * (1 - engagement) * Math.sin(Math.PI * fraction);
      positions.setXYZ(i * 2, x, 0.002 - sag, -0.007);
      positions.setXYZ(i * 2 + 1, x, 0.002 - sag, 0.007);
    }
    positions.needsUpdate = true;
    strapGeometry.computeVertexNormals();
  }
  update(0, 0);
  return { group, handle, update };
}
