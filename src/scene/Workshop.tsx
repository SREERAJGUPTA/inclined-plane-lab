import { useEffect, useRef, type PointerEvent as ReactPointer } from 'react';
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { makeBench } from './bench.ts';
import { makeCourtyard } from './courtyard.ts';
import { caseSetup, clamp, runBounds, type Setup } from '../physics.ts';
import type { Point3 } from '../rig.ts';

export type Quality = 'studio' | 'classroom' | 'lite';
export type Screen = 'workshop' | 'side' | 'forces' | 'diagram';
export type HandleType = 'foot' | 'pull';
type Props = {
  setup: Setup; progress: number; view: Screen; quality: Quality; reduced: boolean;
  showInstrument: boolean; engagement: number; footEnabled: boolean; pullEnabled: boolean;
  opening: boolean; tune: number;
  onRun: (run: number) => void; onPull: (progress: number) => void;
  onFilmEnd: () => void; onFailure: () => void;
};
type Drag = {
  id: number; kind: HandleType; startX: number; startY: number; start: number;
  dx: number; dy: number; pixels: number;
};

const clipTime = 7.4;
const ease = (v: number) => {
  const p = clamp(v, 0, 1);
  return p * p * (3 - 2 * p);
};

export default function Workshop(props: Props) {
  const current = useRef(props);
  current.current = props;
  const area = useRef<HTMLDivElement>(null);
  const footNode = useRef<HTMLButtonElement>(null);
  const pullNode = useRef<HTMLButtonElement>(null);
  const drag = useRef<Drag | null>(null);
  const projected = useRef({ foot: [100, 0], pull: [100, 0], run: 1, progress: 0 });
  const filmCaption = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = area.current!;
    const foot = footNode.current!;
    const pull = pullNode.current!;
    const canvas = document.createElement('canvas');
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    } catch {
      current.current.onFailure();
      return;
    }
    host.prepend(canvas);
    canvas.className = 'webgl-canvas';
    canvas.setAttribute('aria-label', 'Three dimensional workshop apparatus');
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;

    const scene = new T.Scene();
    scene.background = new T.Color('#eee5d7');
    scene.fog = new T.Fog('#f5efe7', 5.5, 16);
    const room = new RoomEnvironment();
    const pmrem = new T.PMREMGenerator(renderer);
    const environment = pmrem.fromScene(room, .022);
    scene.environment = environment.texture;
    scene.environmentIntensity = .37;
    room.dispose();
    pmrem.dispose();

    scene.add(new T.HemisphereLight('#fff8e5', '#858e86', 2.18));
    const sun = new T.DirectionalLight('#fff0cd', 3.05);
    sun.position.set(-3.6, 5.2, -2.65);
    sun.target.position.set(.05, 0, .02);
    sun.castShadow = true;
    sun.shadow.autoUpdate = false;
    sun.shadow.camera.left = -3.5;
    sun.shadow.camera.right = 3.5;
    sun.shadow.camera.top = 3.6;
    sun.shadow.camera.bottom = -2.6;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 12;
    sun.shadow.normalBias = .013;
    sun.shadow.bias = -.00024;
    scene.add(sun, sun.target);
    const bounce = new T.DirectionalLight('#e4f4ff', .76);
    bounce.position.set(3, 1.8, 3);
    scene.add(bounce);
    const rig = makeBench(scene);
    const courtyard = makeCourtyard(scene);
    const camera = new T.PerspectiveCamera(37, 1, .08, 35);
    const ortho = new T.OrthographicCamera(-2, 2, 1, -1, .08, 35);
    const focus = new T.Vector3();
    const nextPosition = new T.Vector3();
    const nearShot = new T.Vector3(.55, .54, 1.14);
    const point = new T.Vector3();
    const secondary = new T.Vector3();
    const screen = new T.Vector2();
    const screen2 = new T.Vector2();
    let width = 1, height = 1, aspect = 1;
    let quality: string | undefined;
    let first = true;
    let activeScene: T.Camera = camera;
    let composer: EffectComposer | undefined;
    let bokeh: BokehPass | undefined;
    let filmWasOn = false;
    let filmClock = 0;
    let ambient = 0;
    let previous = 0;
    let activeUntil = 0;
    let prev: Props | null = null;
    let lastRender = 0;
    let frameLog: number[] = [];
    let timingLogged = 0;
    let frame = 0;
    let lastShadow = 0;
    let placement: ReturnType<typeof rig.update> | null = null;

    const gpu = renderer.getContext().getExtension('WEBGL_debug_renderer_info');
    host.dataset.gpu = gpu ? String(renderer.getContext().getParameter(gpu.UNMASKED_RENDERER_WEBGL)) : 'WebGL';
    host.dataset.renderer = 'webgl';
    const softwareGpu = /swiftshader|llvmpipe|software rasterizer|basic render/i.test(host.dataset.gpu);

    function applySize() {
      const rect = host.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      aspect = width / height;
      camera.aspect = aspect;
      camera.fov = aspect < 1.28 ? 45 : 37;
      camera.updateProjectionMatrix();
      const half = Math.max(.95, 1.77 / aspect);
      ortho.left = -half * aspect;
      ortho.right = half * aspect;
      ortho.top = half;
      ortho.bottom = -half;
      ortho.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      composer?.setSize(width, height);
      activeUntil = performance.now() + 700;
    }

    function updateQuality(tier: Quality) {
      if (quality === tier) return;
      quality = tier;
      renderer.setPixelRatio(Math.min(devicePixelRatio, softwareGpu ? .93 : 2, tier === 'studio' ? 1.65 : tier === 'classroom' ? 1.13 : .85));
      renderer.shadowMap.enabled = tier !== 'lite';
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      const resolution = tier === 'studio' ? 1024 : 512;
      sun.shadow.mapSize.set(resolution, resolution);
      sun.shadow.needsUpdate = true;
      frameLog = [];
      scene.environmentIntensity = tier === 'lite' ? .22 : .37;
      composer?.setPixelRatio(renderer.getPixelRatio());
      applySize();
    }

    function toScreen(vector: T.Vector3, into: T.Vector2) {
      vector.project(activeScene);
      into.set((vector.x * .5 + .5) * width, (-vector.y * .5 + .5) * height);
    }

    function setButton(button: HTMLButtonElement, x: number, y: number) {
      button.style.left = `${clamp(x, 19, width - 19)}px`;
      button.style.top = `${clamp(y, 28, height - 26)}px`;
    }

    const resize = new ResizeObserver(applySize);
    resize.observe(host);
    function resetClock() { previous = 0; lastRender = 0; }
    document.addEventListener('visibilitychange', resetClock);
    function contextLost(event: Event) {
      event.preventDefault();
      current.current.onFailure();
    }
    canvas.addEventListener('webglcontextlost', contextLost);
    function animate(now: number) {
      frame = requestAnimationFrame(animate);
      if (document.hidden) return;
      const p = current.current;
      const elapsed = previous ? (now - previous) / 1000 : 1 / 60;
      const dt = Math.min(elapsed, .12);
      previous = now;
      updateQuality(p.quality);
      if (prev !== p || drag.current) activeUntil = now + 470;
      if (p.opening && !filmWasOn) {
        filmClock = 0;
        first = true;
      }
      filmWasOn = p.opening;
      if (p.opening) filmClock += elapsed;
      else filmClock = 0;
      const isFilm = p.opening;
      const fpsCap = p.quality === 'lite' ? 30 : 60;
      const moving = isFilm || now < activeUntil || Boolean(drag.current);
      if (!moving && (p.reduced || now - lastRender < (p.quality === 'lite' ? 120 : 40))) return;
      if (p.quality === 'lite' && now - lastRender < 1000 / fpsCap - 2) return;
      const transform = isFilm ? ease((filmClock - 1.75) / 3.1) : 0;
      const setup: Setup = isFilm
        ? { ...caseSetup(1), length: .60 + 1.20 * transform, payload: 'crate' }
        : p.setup;
      const fraction = isFilm ? .26 + .12 * ease(filmClock / 2.4) : p.progress;
      const engagement = isFilm ? ease((filmClock - .15) / 1.20) : p.engagement;
      if (!p.reduced) ambient += dt * (moving ? 1 : .8);
      const geometryDirty = !prev || p.setup !== prev.setup || p.progress !== prev.progress ||
        p.engagement !== prev.engagement || p.showInstrument !== prev.showInstrument || p.opening !== prev.opening;
      if (!placement || isFilm || geometryDirty) {
        placement = rig.update(setup, fraction, engagement, p.showInstrument || isFilm, isFilm && filmClock > 2.4);
      }
      if (isFilm || geometryDirty || (!p.reduced && !softwareGpu && p.quality === 'studio' && now - lastShadow > 360)) {
        sun.shadow.needsUpdate = true;
        lastShadow = now;
      }
      courtyard.update(p.reduced ? 0 : isFilm ? filmClock : ambient, p.quality, isFilm);
      const subjectX = Math.max(-.13, (placement.start[0] + placement.top[0]) / 2 - .14);
      const zoomOut = Math.max(0, 1.58 - aspect) * 1.32;
      nextPosition.set(.95 + subjectX, 1.35 + .16 * setup.height, 3.0 + zoomOut);
      focus.set(.04 + subjectX, .28 + setup.height * .28, .035);
      if (p.tune % 2) nextPosition.x -= .75;
      if (isFilm) {
        nearShot.set(placement.centre[0] - .17, placement.hitch[1] + .20, placement.centre[2] + .96 + zoomOut * .28);
        const pullback = ease((filmClock - .9) / 3.3);
        nextPosition.lerp(nearShot, 1 - pullback);
        focus.lerp(point.fromArray(placement.hitch).add(secondary.set(.13, -.042, 0)), 1 - pullback);
        const caption = filmCaption.current;
        if (caption) caption.dataset.beat = filmClock < 2 ? 'tension' : filmClock < 4.85 ? 'transform' : 'trade';
      }
      const snap = first || p.reduced || isFilm;
      camera.position.lerp(nextPosition, snap ? 1 : 1 - Math.exp(-dt * 10));
      camera.lookAt(focus);
      ortho.position.set(0, .42, 5.3);
      ortho.lookAt(0, .42, 0);
      activeScene = p.view === 'side' && !isFilm ? ortho : camera;
      activeScene.updateMatrixWorld();
      const footWorld = rig.footKnob.getWorldPosition(point);
      secondary.copy(footWorld).x += .20;
      toScreen(footWorld, screen);
      toScreen(secondary, screen2);
      setButton(foot, screen.x, screen.y);
      projected.current.foot = [(screen2.x - screen.x) / .20, (screen2.y - screen.y) / .20];
      const handleWorld = rig.handle.getWorldPosition(point);
      secondary.set(placement.g.cos, placement.g.sin, 0).multiplyScalar(Math.max(.26, placement.g.length)).add(handleWorld);
      toScreen(handleWorld, screen);
      toScreen(secondary, screen2);
      setButton(pull, screen.x, screen.y);
      projected.current.pull = [screen2.x - screen.x, screen2.y - screen.y];
      projected.current.run = placement.g.run;
      projected.current.progress = p.progress;
      if (isFilm && p.quality === 'studio' && !softwareGpu && !p.reduced && aspect > 1.65) {
        if (!composer) {
          composer = new EffectComposer(renderer);
          composer.addPass(new RenderPass(scene, camera));
          bokeh = new BokehPass(scene, camera, { focus: 1.05, aperture: .0009, maxblur: .005 });
          composer.addPass(bokeh);
          composer.addPass(new OutputPass());
        }
        if (bokeh) {
          const uniforms = bokeh.uniforms as { focus: { value: number }; maxblur: { value: number } };
          uniforms.focus.value = camera.position.distanceTo(focus);
          uniforms.maxblur.value = .0045 * (1 - transform);
        }
        composer.render();
      } else {
        renderer.render(scene, activeScene);
      }
      if (moving && lastRender > 0 && now - lastRender < 1000) {
        frameLog.push(now - lastRender);
        if (frameLog.length > 180) frameLog.shift();
        if (now - timingLogged > 500) {
          const sorted = [...frameLog].sort((a, b) => a - b);
          host.dataset.activeFrames = String(sorted.length);
          host.dataset.frameMedian = sorted[Math.floor(sorted.length * .5)].toFixed(2);
          host.dataset.frameP95 = sorted[Math.floor(sorted.length * .95)].toFixed(2);
          host.dataset.drawCalls = String(renderer.info.render.calls);
          timingLogged = now;
        }
      }
      if (now - timingLogged < 80 || prev !== p) {
        const fromMesh = (mesh: T.Object3D) => mesh.getWorldPosition(point).toArray().map(v => v.toFixed(4)).join(',');
        host.dataset.top = fromMesh(setup.route === 'lift' ? rig.liftDatum : rig.topDatum);
        host.dataset.contact = fromMesh(rig.payload);
        host.dataset.centre = fromMesh(rig.loadCentre);
        host.dataset.hitch = fromMesh(rig.hitch);
        host.dataset.handle = fromMesh(rig.handle);
        host.dataset.wheelSpin = rig.wheels[0].rotation.z.toFixed(4);
      }
      prev = p;
      first = false;
      lastRender = now;
      if (isFilm && filmClock > clipTime) current.current.onFilmEnd();
    }
    frame = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      document.removeEventListener('visibilitychange', resetClock);
      canvas.removeEventListener('webglcontextlost', contextLost);
      composer?.passes.forEach(pass => pass.dispose());
      composer?.dispose();
      const geometries = new Set<T.BufferGeometry>();
      const materials = new Set<T.Material>();
      const textures = new Set<T.Texture>();
      scene.traverse(object => {
        if (object instanceof T.Mesh || object instanceof T.Line) {
          geometries.add(object.geometry);
          for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
        }
      });
      for (const material of materials) {
        for (const value of Object.values(material)) if (value instanceof T.Texture) textures.add(value);
        material.dispose();
      }
      for (const geo of geometries) geo.dispose();
      for (const texture of textures) texture.dispose();
      environment.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  function start(event: ReactPointer<HTMLButtonElement>, kind: HandleType) {
    if (event.button > 0 || drag.current) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    const projectedAxis = projected.current[kind];
    const pixels = Math.max(6, Math.hypot(...projectedAxis));
    drag.current = {
      id: event.pointerId, kind, pixels, dx: projectedAxis[0] / pixels, dy: projectedAxis[1] / pixels,
      startX: event.clientX, startY: event.clientY,
      start: kind === 'foot' ? projected.current.run : props.progress
    };
  }

  function move(event: ReactPointer<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const along = ((event.clientX - d.startX) * d.dx + (event.clientY - d.startY) * d.dy) / d.pixels;
    if (d.kind === 'foot') props.onRun(clamp(d.start - along, ...runBounds(props.setup.height)));
    else props.onPull(clamp(d.start + along, 0, 1));
  }

  function stop(event: ReactPointer<HTMLButtonElement>) {
    if (drag.current?.id === event.pointerId) drag.current = null;
  }

  return <div ref={area} className="three-area">
    <button ref={footNode} className="scene-handle foot-handle" hidden={!props.footEnabled || props.opening}
      onPointerDown={event => start(event, 'foot')} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
      onClick={event => { if (event.detail === 0) props.onRun(clamp(projected.current.run + .04, ...runBounds(props.setup.height))); }}
      onKeyDown={event => { if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault();
        props.onRun(clamp(projected.current.run + .04 * (event.key === 'ArrowLeft' ? 1 : -1), ...runBounds(props.setup.height)));
      } }}
      aria-label="Drag ramp foot to change horizontal run"  title="Drag the sliding foot">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M8 8l-4 4 4 4m8-8 4 4-4 4"/></svg>
    </button>
    <button ref={pullNode} className="scene-handle pull-handle" hidden={!props.pullEnabled || props.opening}
      onPointerDown={event => start(event, 'pull')} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
      onClick={event => { if (event.detail === 0) props.onPull(clamp(props.progress + .1, 0, 1)); }}
      onKeyDown={event => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
        event.preventDefault();
        props.onPull(clamp(props.progress + .10 * (['ArrowRight', 'ArrowUp'].includes(event.key) ? 1 : -1), 0, 1));
      } }}
      aria-label="Pull the spring balance handle"  title="Drag the spring balance handle">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>
    </button>
    {props.opening && <div className="film-caption" data-beat="tension" ref={filmCaption}>
      <span className="film-tension">Take up the tension.</span>
      <span className="film-transform">Hold the height. Extend the ramp.</span>
      <span className="film-trade">30 N over 0.60 m becomes 10 N over 1.80 m.</span>
    </div>}
  </div>;
}
