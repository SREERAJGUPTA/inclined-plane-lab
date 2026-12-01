import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Tier = 'studio' | 'classroom' | 'lite';
type Point = [number, number, number];

interface Instance {
  at: Point;
  scale: Point;
  turn?: THREE.Quaternion;
  color?: THREE.ColorRepresentation;
}

interface Bough {
  points: Point[];
  start: number;
  tip: number;
  clusters: number;
}

const box = new THREE.BoxGeometry();
const vector = (p: Point) => new THREE.Vector3(...p);
const rotation = (x: number, y: number, z: number) =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));

function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function instances(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  items: Instance[],
  receiveShadow = true,
) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const matrix = new THREE.Matrix4();
  const upright = new THREE.Quaternion();
  const shade = new THREE.Color();
  items.forEach(({ at, scale, turn, color }, i) => {
    matrix.compose(vector(at), turn ?? upright, vector(scale));
    mesh.setMatrixAt(i, matrix);
    if (color !== undefined) mesh.setColorAt(i, shade.set(color));
  });
  mesh.receiveShadow = receiveShadow;
  mesh.computeBoundingSphere();
  group.add(mesh);
  return mesh;
}

function textureSheet(kind: 'oak' | 'paper' | 'plaster' | 'stone' | 'bark') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d')!;
  const raster = context.createImageData(canvas.width, canvas.height);
  const random = randomSource(54);
  const bases = {
    oak: [209, 177, 137],
    paper: [239, 228, 207],
    plaster: [221, 215, 195],
    stone: [150, 154, 146],
    bark: [139, 122, 108],
  };
  const base = bases[kind];
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const noise = random() - 0.5;
      let grain = noise * 8 + 4 * Math.sin(x * 0.09 + y * 0.05) * Math.sin(y * 0.12);
      if (kind === 'oak' || kind === 'bark') {
        const bend = 2.2 * Math.sin(y * 0.031 + x * 0.052) + 1.4 * Math.sin(y * 0.067);
        const stripe = x * 0.79 + bend;
        grain += 5.5 * Math.sin(stripe) + 2.5 * Math.sin(stripe * 2.3 + x * 0.04);
        if (kind === 'bark') {
          grain += 6.5 * Math.sin(stripe * 0.77 + Math.cos(y * 0.12)) - 9 * (noise > 0.43 ? 1 : 0);
        }
      } else if (kind === 'paper') {
        grain = grain * 0.29 + 0.9 * Math.cos(x * 0.6) + 0.8 * Math.sin(y * 0.65);
      } else if (kind === 'stone') {
        grain = grain * 1.15 + 5 * Math.cos(x * 0.035 + Math.sin(y * 0.05)) * Math.sin(y * 0.045);
      }
      const index = 4 * (y * canvas.width + x);
      for (let channel = 0; channel < 3; channel += 1) raster.data[index + channel] = base[channel] + grain;
      raster.data[index + 3] = 255;
    }
  }
  context.putImageData(raster, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function paintedBackdrop() {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 256;
  const context = canvas.getContext('2d')!;
  const sky = context.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, '#c0d2cc');
  sky.addColorStop(0.51, '#edf0da');
  sky.addColorStop(0.80, '#dedec4');
  sky.addColorStop(1, '#a6ab88');
  context.fillStyle = sky;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const light = context.createRadialGradient(272, 68, 7, 272, 68, 185);
  light.addColorStop(0, '#fffbeb');
  light.addColorStop(1, '#ffffee00');
  context.fillStyle = light;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const random = randomSource(153);
  for (let i = 0; i < 38; i += 1) {
    const x = random() * 384;
    const y = 166 + random() * 112;
    const radius = 12 + 35 * random();
    const haze = context.createRadialGradient(x, y, 0, x, y, radius);
    haze.addColorStop(0, i % 3 === 0 ? '#6c8b6c54' : '#838f6840');
    haze.addColorStop(1, '#838f6800');
    context.fillStyle = haze;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function shadowStamp() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext('2d')!;
  const random = randomSource(290);
  context.filter = 'blur(3px)';
  context.lineCap = 'round';
  context.strokeStyle = '#42433536';
  context.lineWidth = 8;
  context.beginPath();
  context.moveTo(410, 253);
  context.bezierCurveTo(356, 143, 275, 115, 181, 66);
  context.stroke();
  context.lineWidth = 3;
  for (let i = 0; i < 8; i += 1) {
    const x = 195 + i * 21;
    const y = 72 + i * 18;
    const sign = i % 2 === 0 ? -1 : 1;
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x + sign * 53, y - 33, x + sign * 88, y - 43);
    context.stroke();
    for (let j = 0; j < 10; j += 1) {
      const dx = 24 + 69 * random();
      const dy = 15 + 41 * random();
      context.fillStyle = j % 3 === 0 ? '#30342c4c' : '#30342c31';
      context.beginPath();
      context.ellipse(x + dx * sign, y - dy, 3 + 9 * random(), 2.4 + 3 * random(), -1.1 + 2.3 * random(), 0, Math.PI * 2);
      context.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function segmentTube(curve: THREE.CatmullRomCurve3, root: number, tip: number, steps: number) {
  const frames = curve.computeFrenetFrames(steps, false);
  const sideCount = root > 0.055 ? 10 : 6;
  const positions: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const center = curve.getPointAt(t);
    const radius = THREE.MathUtils.lerp(root, tip, t);
    for (let side = 0; side <= sideCount; side += 1) {
      const a = side / sideCount * Math.PI * 2;
      const p = center.clone()
        .addScaledVector(frames.normals[step], Math.cos(a) * radius)
        .addScaledVector(frames.binormals[step], Math.sin(a) * radius);
      positions.push(p.x, p.y, p.z);
      uv.push(side / sideCount, t);
      if (step === 0 || side === 0) continue;
      const end = step * (sideCount + 1) + side;
      const prev = end - sideCount - 1;
      indices.push(prev - 1, prev, end - 1, prev, end, end - 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function bladeGeometry(petal: boolean) {
  const points: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const steps = 6;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const halfWidth = petal
      ? Math.pow(Math.sin(Math.PI * t), 0.68) * (0.30 + 0.31 * t)
      : Math.pow(Math.sin(Math.PI * t), 0.95) * (0.24 - 0.04 * t);
    points.push(-halfWidth, t, t * t * 0.26, 0, t, t * t * 0.14 + halfWidth * 0.19, halfWidth, t, t * t * 0.25);
    const tint = petal ? 0.71 + 0.25 * t : 0.78 + 0.12 * t;
    colors.push(tint, tint, tint, 1, 0.98, 0.93, tint, tint, tint);
    if (i === 0) continue;
    const a = (i - 1) * 3;
    indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function workshop(group: THREE.Group) {
  const oak = new THREE.MeshStandardMaterial({ map: textureSheet('oak'), roughness: 0.66 });
  const plaster = new THREE.MeshStandardMaterial({ map: textureSheet('plaster'), roughness: 0.91 });
  const slate = new THREE.MeshStandardMaterial({ map: textureSheet('stone'), roughness: 0.88 });
  const paper = new THREE.MeshStandardMaterial({ map: textureSheet('paper'), roughness: 0.89, emissive: '#746448', emissiveIntensity: 0.18 });
  const hardware = new THREE.MeshStandardMaterial({ color: '#756955', metalness: 0.45, roughness: 0.42 });
  const timber: Instance[] = [];
  const washi: Instance[] = [];
  const handles: Instance[] = [];
  const floor: Instance[] = [];
  const random = randomSource(702);
  const rear = -1.83;
  instances(group, box, new THREE.MeshStandardMaterial({ color: '#737266', roughness: 0.96 }), [
    { at: [0, -0.983, rear + 2.15], scale: [7.68, 0.06, 4.30] },
  ]);
  for (let ix = -6; ix <= 5; ix += 1) {
    for (let iz = 0; iz < 5; iz += 1) {
      const shade = 0.77 + random() * 0.18;
      floor.push({ at: [ix * 0.64 + 0.32, -0.932, rear + iz * 0.86 + 0.43], scale: [0.628, 0.064, 0.852], color: new THREE.Color(shade, shade, shade * 0.97) });
    }
  }
  instances(group, box, slate, floor);
  instances(group, box, plaster, [
    { at: [-4.45, 0.44, rear], scale: [3.0, 2.67, 0.19] },
    { at: [3.03, 0.44, rear], scale: [2.85, 2.67, 0.19] },
    { at: [-0.67, 1.72, rear], scale: [4.65, 0.44, 0.20] },
  ]);

  for (const x of [-3.0, 1.63]) {
    timber.push({ at: [x, 0.36, rear + 0.08], scale: [0.118, 2.54, 0.27], color: '#c7ad84' });
    timber.push({ at: [x + 0.083, 0.36, rear + 0.05], scale: [0.033, 2.52, 0.24] });
  }
  timber.push(
    { at: [-0.68, 1.53, rear + 0.05], scale: [4.72, 0.14, 0.31], color: '#e2cdb2' },
    { at: [-0.68, -0.878, rear + 0.028], scale: [4.7, 0.037, 0.31], color: '#b79b78' },
    { at: [-0.68, -0.857, rear + 0.101], scale: [4.6, 0.009, 0.016], color: '#836a54' },
    { at: [-0.68, -0.857, rear + 0.014], scale: [4.6, 0.009, 0.016], color: '#836a54' },
    { at: [-4.4, -0.826, rear + 0.117], scale: [2.85, 0.116, 0.043], color: '#bda281' },
    { at: [3.0, -0.826, rear + 0.117], scale: [2.78, 0.116, 0.043], color: '#bda281' },
    { at: [-4.4, 1.5, rear + 0.103], scale: [2.85, 0.074, 0.035], color: '#cbb195' },
    { at: [3.0, 1.5, rear + 0.103], scale: [2.78, 0.074, 0.035], color: '#cbb195' },
  );

  for (const [center, z, width] of [[1.14, rear + 0.033, 0.90], [-2.62, rear - 0.025, 0.70]]) {
    washi.push({ at: [center, 0.415, z - 0.010], scale: [width - 0.05, 1.97, 0.032] });
    timber.push({ at: [center, -0.744, z], scale: [width, 0.26, 0.058], color: '#c8ae8c' });
    for (const side of [-1, 1]) {
      timber.push({ at: [center + side * (width / 2 - 0.024), 0.304, z + 0.013], scale: [0.052, 2.38, 0.059], color: '#d9bf99' });
    }
    timber.push({ at: [center, 1.455, z + 0.011], scale: [width, 0.066, 0.063], color: '#d7ba93' });
    for (const fraction of [-0.25, 0.0, 0.25]) {
      timber.push({ at: [center + width * fraction, 0.406, z + 0.015], scale: [0.016, 2.01, 0.028], color: '#d4b690' });
    }
    for (let row = 0; row < 8; row += 1) {
      timber.push({ at: [center, -0.601 + row * 0.286, z + 0.015], scale: [width - 0.07, row === 0 ? 0.037 : 0.018, 0.033], color: '#d3b591' });
    }
    handles.push({ at: [center - width * 0.26, -0.15, z + 0.035], scale: [0.023, 0.081, 0.013] });
  }
  instances(group, box, paper, washi);
  instances(group, box, oak, timber).castShadow = true;
  instances(group, box, hardware, handles);

  const dapple = new THREE.MeshStandardMaterial({ map: shadowStamp(), transparent: true, depthWrite: false, roughness: 0.96, opacity: 0.85 });
  const floorDapple = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.1), dapple);
  floorDapple.rotation.x = -Math.PI / 2;
  floorDapple.position.set(-1.335, -0.898, -0.75);
  floorDapple.renderOrder = 2;
  group.add(floorDapple);
  const screenDapple = new THREE.Mesh(new THREE.PlaneGeometry(0.77, 1.62), dapple.clone());
  screenDapple.material.opacity = 0.56;
  screenDapple.position.set(1.14, 0.31, rear + 0.067);
  screenDapple.renderOrder = 2;
  group.add(screenDapple);
  return { floorDapple, screenDapple };
}

function garden(group: THREE.Group) {
  const random = randomSource(2751);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(19, 8), new THREE.MeshBasicMaterial({ map: paintedBackdrop() }));
  sky.position.set(0, 1.65, -5.7);
  group.add(sky);
  const soil = new THREE.MeshStandardMaterial({ map: textureSheet('stone'), color: '#a8a58b', roughness: 1 });
  const land = new THREE.Mesh(new THREE.BoxGeometry(12, 0.08, 4), soil);
  land.position.set(-1.35, -0.976, -3.85);
  land.receiveShadow = true;
  group.add(land);

  const limestone = new THREE.MeshStandardMaterial({ color: '#abac9e', roughness: 0.91 });
  const granite = new THREE.MeshStandardMaterial({ color: '#898b80', roughness: 0.94 });
  const grass = new THREE.MeshStandardMaterial({ color: '#a5a98a', roughness: 1 });
  const fences: Instance[] = [];
  const rocks: Instance[] = [];
  const pebbles: Instance[] = [];
  const moss: Instance[] = [];
  for (let i = 0; i < 60; i += 1) {
    const shade = 0.65 + random() * 0.25;
    fences.push({ at: [-5.9 + i * 0.137, -0.657, -4.82], scale: [0.131, 0.50 + random() * 0.045, 0.079], color: new THREE.Color(shade, shade * 0.95, shade * 0.83) });
  }
  fences.push({ at: [-1.84, -0.435, -4.79], scale: [8.27, 0.058, 0.11], color: '#c2b394' });
  instances(group, box, new THREE.MeshStandardMaterial({ map: textureSheet('oak'), roughness: 0.91 }), fences);

  for (let i = 0; i < 18; i += 1) {
    const radius = 0.11 + random() * 0.3;
    rocks.push({ at: [-5.96 + random() * 6.8, -0.925 + radius * 0.1, -2.75 - random() * 1.75], scale: [radius, radius * (0.34 + random() * 0.34), radius * 0.83], turn: rotation(random() * 0.7, random() * 6.3, random() * 0.5) });
  }
  for (let i = 0; i < 240; i += 1) {
    const radius = 0.008 + random() * 0.029;
    const x = -5.37 + random() * 7.6;
    const z = -1.98 - random() * 2.55;
    const shade = 0.6 + random() * 0.38;
    pebbles.push({ at: [x, -0.934, z], scale: [radius, radius * 0.36, radius * 0.75], turn: rotation(0, random() * 6.3, 0), color: new THREE.Color(shade, shade, shade * 0.94) });
  }
  for (const [centerX, centerZ, spread] of [[-4.2, -3.45, 0.7], [-2.68, -2.62, 0.49], [-0.43, -3.5, 0.85], [0.9, -4.05, 0.85]]) {
    for (let i = 0; i < 33; i += 1) {
      const radius = 0.04 + random() * 0.17;
      const x = centerX + spread * (random() * 2 - 1);
      const z = centerZ + spread * (random() * 2 - 1);
      const shade = 0.60 + random() * 0.35;
      moss.push({ at: [x, -0.936 + radius * 0.26, z], scale: [radius, radius * 0.42, radius * 0.78], color: new THREE.Color(shade, shade * 1.04, shade * 0.80) });
    }
  }
  const facets = new THREE.IcosahedronGeometry(1, 1);
  instances(group, facets, granite, rocks);
  const gravel = instances(group, new THREE.IcosahedronGeometry(1, 0), limestone, pebbles);
  instances(group, facets, grass, moss);
  return gravel;
}

function cherryCanopy(group: THREE.Group) {
  const canopy = new THREE.Group();
  group.add(canopy);
  const random = randomSource(4393);
  const boughs: Bough[] = [
    { points: [[-2.54, -0.96, -2.62], [-2.45, -0.55, -2.64], [-2.57, -0.12, -2.65], [-2.36, 0.35, -2.65], [-2.12, 0.72, -2.59], [-1.81, 1.18, -2.57], [-1.72, 1.49, -2.60]], start: 0.148, tip: 0.009, clusters: 4 },
    { points: [[-2.44, 0.18, -2.65], [-2.86, 0.47, -2.65], [-3.31, 0.63, -2.57], [-3.82, 0.79, -2.53], [-4.35, 1.12, -2.47]], start: 0.069, tip: 0.008, clusters: 6 },
    { points: [[-2.28, 0.49, -2.62], [-1.81, 0.67, -2.59], [-1.3, 0.86, -2.54], [-0.78, 1.06, -2.53], [-0.12, 1.06, -2.45], [0.57, 1.26, -2.39]], start: 0.062, tip: 0.006, clusters: 10 },
    { points: [[-2.13, 0.71, -2.57], [-2.47, 0.98, -2.48], [-2.88, 1.16, -2.39], [-3.44, 1.39, -2.16]], start: 0.046, tip: 0.006, clusters: 7 },
    { points: [[-0.81, 1.05, -2.53], [-0.22, 0.96, -2.7], [0.36, 0.89, -2.76], [0.89, 1.02, -2.84]], start: 0.025, tip: 0.0032, clusters: 5 },
    { points: [[-1.82, 1.18, -2.57], [-1.36, 1.32, -2.58], [-0.77, 1.48, -2.44], [-0.29, 1.59, -2.40]], start: 0.031, tip: 0.0038, clusters: 5 },
    { points: [[-2.44, -0.56, -2.64], [-2.65, -0.32, -2.81], [-3.14, -0.05, -2.90], [-3.50, 0.29, -2.99]], start: 0.031, tip: 0.0038, clusters: 2 },
  ];
  const tubes: THREE.BufferGeometry[] = [];
  const petals: Instance[] = [];
  const centers: Instance[] = [];
  const leaves: Instance[] = [];
  const blossoms = ['#f6d7d7', '#f9dfd7', '#edc1c9', '#f0cbcc', '#fbe7dd', '#f7d9cc', '#fbe2df', '#d99eaf'];
  const greens = ['#8d9f67', '#73865c', '#96a774', '#adad77', '#7e8a5c', '#a49f73'];
  const petalGeometry = bladeGeometry(true);
  const leafGeometry = bladeGeometry(false);
  const petalMaterial = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 0.82, emissive: '#c98d9e', emissiveIntensity: 0.13 });
  const leafMaterial = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 0.92 });
  const pick = (list: string[]) => list[Math.floor(random() * list.length)];

  function addFlower(base: THREE.Vector3, size: number) {
    const face = rotation(-0.63 + random() * 1.17, -0.45 + random() * 0.96, 2 * Math.PI * random());
    const tone = pick(blossoms);
    for (let k = 0; k < 5; k += 1) {
      const angle = (k + 0.10 * random()) * 2 * Math.PI / 5;
      const spin = face.clone().multiply(rotation(0, 0, angle));
      const offset = new THREE.Vector3(0, size * 0.17, 0).applyQuaternion(spin).add(base);
      const width = size * (0.94 + 0.24 * random());
      petals.push({ at: offset.toArray(), scale: [width, size, size], turn: spin, color: tone });
    }
    const dot = new THREE.Vector3(0, 0, size * 0.12).applyQuaternion(face).add(base);
    centers.push({ at: dot.toArray(), scale: [size * 0.235, size * 0.235, size * 0.11], turn: face, color: random() < 0.5 ? '#c67984' : '#ba8462' });
  }

  for (const bough of boughs) {
    const curve = new THREE.CatmullRomCurve3(bough.points.map(vector));
    tubes.push(segmentTube(curve, bough.start, bough.tip, bough.points.length * 3));
    for (let i = 0; i < bough.clusters; i += 1) {
      const t = 0.38 + 0.60 * ((i + 0.5) / bough.clusters - 0.08 * random());
      const origin = curve.getPointAt(t);
      const direction = i % 2 === 0 ? -1 : 1;
      const reach = 0.14 + 0.20 * random();
      const end = origin.clone().add(new THREE.Vector3(direction * reach, 0.11 + random() * 0.16, -0.12 + random() * 0.33));
      const middle = origin.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0.04, 0.013));
      const twig = new THREE.CatmullRomCurve3([origin, middle, end]);
      tubes.push(segmentTube(twig, 0.0075, 0.0016, 6));
      for (let j = 0; j < 12; j += 1) {
        const at = twig.getPoint(0.48 + 0.52 * random());
        at.add(new THREE.Vector3((random() - 0.5) * 0.19, (random() - 0.51) * 0.15, (random() - 0.5) * 0.18));
        addFlower(at, 0.019 + 0.019 * random());
      }
      for (let j = 0; j < 10; j += 1) {
        const at = twig.getPoint(0.21 + 0.78 * random());
        at.add(new THREE.Vector3((random() - 0.5) * 0.10, (random() - 0.5) * 0.12, (random() - 0.5) * 0.14));
        const size = 0.063 + 0.055 * random();
        leaves.push({ at: at.toArray(), scale: [size, size, size], turn: rotation((random() - 0.5) * 1.7, (random() - 0.5) * 2.6, (random() - 0.5) * 5.2), color: pick(greens) });
      }
    }
  }

  const trunk = new THREE.Mesh(mergeGeometries(tubes)!, new THREE.MeshStandardMaterial({ map: textureSheet('bark'), roughness: 0.96, color: '#aba193' }));
  tubes.forEach((geometry) => geometry.dispose());
  trunk.receiveShadow = true;
  canopy.add(trunk);
  const order = centers.map((_, index) => index);
  for (let index = order.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [order[index], order[swap]] = [order[swap], order[index]];
  }
  const leafMesh = instances(canopy, leafGeometry, leafMaterial, leaves);
  const bloomMesh = instances(canopy, petalGeometry, petalMaterial, order.flatMap((index) => petals.slice(index * 5, index * 5 + 5)), false);
  const centersMesh = instances(canopy, new THREE.SphereGeometry(1, 5, 3), new THREE.MeshStandardMaterial({ roughness: 0.89 }), order.map((index) => centers[index]), false);
  return { canopy, trunk, leafMesh, bloomMesh, centersMesh, flowerCount: centers.length, petalGeometry, leafGeometry, petalMaterial, leafMaterial };
}

/** Original procedural set. All dimensions are in metres and gust time is in seconds. */
export function makeCourtyard(scene: THREE.Scene) {
  const set = new THREE.Group();
  set.name = 'Sakura courtyard';
  scene.add(set);
  const { floorDapple, screenDapple } = workshop(set);
  const gravel = garden(set);
  const tree = cherryCanopy(set);
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const orientation = new THREE.Quaternion();
  const spin = new THREE.Euler();
  const scale = new THREE.Vector3();
  const random = randomSource(8922);
  const flecks = Array.from({ length: 24 }, (_, index) => ({
    x: index < 12 ? -3.81 + random() * 1.46 : -0.4 + random() * 1.29,
    z: -2.35 + random() * 1.15,
    phase: random(),
    rate: 0.071 + 0.043 * random(),
    sway: 0.11 + 0.16 * random(),
    size: 0.021 + 0.018 * random(),
  }));
  const drift = new THREE.InstancedMesh(tree.petalGeometry, tree.petalMaterial.clone(), flecks.length);
  const foliage = new THREE.InstancedMesh(tree.leafGeometry, tree.leafMaterial.clone(), 5);
  drift.frustumCulled = false;
  foliage.frustumCulled = false;
  drift.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  foliage.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const lit = new THREE.Color('#fff0dd');
  const pink = new THREE.Color('#efb9c5');
  const glint = new THREE.Color();
  for (let i = 0; i < flecks.length; i += 1) drift.setColorAt(i, i % 3 === 0 ? lit : pink);
  for (let i = 0; i < foliage.count; i += 1) foliage.setColorAt(i, new THREE.Color(i % 2 ? '#98a674' : '#a6a772'));
  set.add(drift, foliage);
  let tier: Tier | undefined;

  function update(time: number, mode: Tier, cinematic: boolean) {
    if (tier !== mode) {
      tier = mode;
      drift.count = mode === 'studio' ? 22 : mode === 'classroom' ? 10 : 0;
      foliage.count = mode === 'studio' ? 5 : mode === 'classroom' ? 2 : 0;
      gravel.visible = mode === 'studio';
      tree.trunk.castShadow = mode !== 'lite';
      tree.leafMesh.castShadow = mode === 'studio';
      const flowers = Math.round(tree.flowerCount * (mode === 'studio' ? 1 : mode === 'classroom' ? 0.74 : 0.48));
      tree.bloomMesh.count = flowers * 5;
      tree.centersMesh.count = mode === 'lite' ? 0 : flowers;
      floorDapple.visible = mode !== 'lite';
    }
    const wind = Math.sin(time * 0.54);
    tree.canopy.position.set(0.014 * wind, 0.002 * wind, 0);
    floorDapple.position.x = -1.335 + 0.041 * wind;
    screenDapple.position.y = 0.31 + 0.027 * wind;
    for (let i = 0; i < drift.count; i += 1) {
      const f = flecks[i];
      const phase = (f.phase + time * f.rate) % 1;
      const turn = time * 0.73 + i * 0.81;
      position.set(f.x + (phase - 0.5) * 0.49 + f.sway * Math.sin(turn), 1.51 - phase * 2.44, f.z + 0.15 * Math.cos(turn));
      spin.set(turn * 1.34, turn * 0.67, 0.53 * Math.sin(turn) + i * 1.2);
      scale.setScalar(f.size);
      if (i === 0 && cinematic) {
        position.set(-1.02 + time * 0.055, 0.91 - time * 0.044, -0.91 - 0.09 * Math.cos(time));
        scale.setScalar(0.041 + 0.009 * Math.sin(time * 0.88));
        drift.setColorAt(0, glint.copy(pink).lerp(lit, 0.3 + 0.7 * Math.pow(Math.sin(Math.PI * time / 4), 2)));
        drift.instanceColor!.needsUpdate = true;
      }
      matrix.compose(position, orientation.setFromEuler(spin), scale);
      drift.setMatrixAt(i, matrix);
    }
    for (let i = 0; i < foliage.count; i += 1) {
      const f = flecks[flecks.length - 1 - i];
      const phase = (f.phase + time * f.rate * 0.81) % 1;
      const turn = time * 0.6 + i * 1.3;
      position.set(f.x - 0.16 + (phase - 0.4) * 0.35 + f.sway * Math.sin(turn), 1.55 - phase * 2.48, f.z - 0.14 + 0.17 * Math.cos(turn));
      spin.set(turn * 0.73, turn * 1.01, i + 0.9 * Math.sin(turn));
      scale.setScalar(0.053 + f.size * 0.57);
      matrix.compose(position, orientation.setFromEuler(spin), scale);
      foliage.setMatrixAt(i, matrix);
    }
    if (drift.count > 0) drift.instanceMatrix.needsUpdate = true;
    if (foliage.count > 0) foliage.instanceMatrix.needsUpdate = true;
  }

  update(0, 'studio', false);
  return { update };
}
