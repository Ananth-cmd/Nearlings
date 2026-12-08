/**
 * IslandWorld owns the WebGL renderer, camera, sky, island and buddy.
 * React talks to it through a small imperative API; it reports the buddy's
 * screen position every frame so the speech bubble can follow it.
 */
import * as THREE from 'three';
import { Buddy } from './buddy';
import { Island, WALK_RADIUS } from './island';
import { fireflyMaterial, rainMaterial, shared, skyMaterial, toon } from './materials';

export interface WorldCallbacks {
  onBuddyTap?: () => void;
  onFrame?: (x: number, y: number, visible: boolean) => void;
}

type SkyKey = { h: number; top: string; bottom: string; glow: string; night: number };

// Hour-keyed sky palette, interpolated linearly between keys.
const SKY: SkyKey[] = [
  { h: 0, top: '#0b1030', bottom: '#2a2550', glow: '#3a3070', night: 1 },
  { h: 5, top: '#1b1f4a', bottom: '#4a3a6a', glow: '#ff9e7a', night: 0.85 },
  { h: 6.5, top: '#8ec5ff', bottom: '#ffd6a5', glow: '#ffb38a', night: 0.15 },
  { h: 9, top: '#6fc3ff', bottom: '#dff4ff', glow: '#fff0c0', night: 0 },
  { h: 16.5, top: '#6fb8ff', bottom: '#e8f4ff', glow: '#ffe0a0', night: 0 },
  { h: 18.3, top: '#6a5acd', bottom: '#ff9e7a', glow: '#ff7a59', night: 0.25 },
  { h: 19.5, top: '#2a2a6a', bottom: '#8a5a9a', glow: '#ff7a8a', night: 0.7 },
  { h: 21, top: '#0b1030', bottom: '#2a2550', glow: '#3a3070', night: 1 },
  { h: 24, top: '#0b1030', bottom: '#2a2550', glow: '#3a3070', night: 1 },
];

function skyAt(hour: number) {
  let i = 0;
  while (i < SKY.length - 2 && SKY[i + 1].h <= hour) i++;
  const a = SKY[i];
  const b = SKY[i + 1];
  const t = THREE.MathUtils.clamp((hour - a.h) / (b.h - a.h), 0, 1);
  const lerp = (x: string, y: string) => new THREE.Color(x).lerp(new THREE.Color(y), t);
  return { top: lerp(a.top, b.top), bottom: lerp(a.bottom, b.bottom), glow: lerp(a.glow, b.glow), night: THREE.MathUtils.lerp(a.night, b.night, t) };
}

function cloud(): THREE.Group {
  const g = new THREE.Group();
  const m = toon({ color: '#ffffff', shade: '#c9c2ef', rim: 0.15 });
  const puffs: [number, number, number, number][] = [
    [0, 0, 0, 0.55],
    [0.55, -0.08, 0.1, 0.42],
    [-0.55, -0.1, 0, 0.4],
    [0.2, 0.25, -0.1, 0.4],
  ];
  for (const [x, y, z, r] of puffs) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m);
    s.position.set(x, y, z);
    s.scale.y = 0.8;
    g.add(s);
  }
  return g;
}

export class IslandWorld {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  readonly buddy: Buddy;
  readonly island = new Island();
  private readonly sky: THREE.Mesh;
  private readonly clouds: { g: THREE.Group; r: number; a: number; s: number; y: number }[] = [];
  private readonly rain: THREE.Points;
  private readonly fireflies: THREE.Points;
  private readonly tapRing: THREE.Mesh;
  private readonly timer = new THREE.Timer();
  private readonly ray = new THREE.Raycaster();
  private readonly tmp = new THREE.Vector3();
  private cb: WorldCallbacks = {};
  private raf = 0;
  private paused = false;
  private disposed = false;

  // Orbit camera state.
  private yaw = -0.35;
  private yawV = 0;
  private pitch = 0.58;
  private dist = 12;
  private distTarget = 12;
  private focus = false;
  private focusBlend = 0;
  private insetTop = 0;
  private insetBottom = 0;
  private width = 1;
  private height = 1;

  // Idle behaviour.
  private idleTimer = 2;
  private lastInteraction = performance.now();
  private raining = false;
  private hourOverride: number | null = null;
  reducedMotion = false;

  // Pointer tracking for tap vs drag.
  private pointers = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>();
  private pinchStart = 0;

  constructor(private readonly canvas: HTMLCanvasElement, color: string) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.sky = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), skyMaterial());
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -1;
    this.scene.add(this.sky);

    this.scene.add(this.island.group);
    this.buddy = new Buddy(color);
    this.buddy.root.scale.setScalar(1.35);
    this.buddy.position.set(0.2, 0, 0.6);
    this.scene.add(this.buddy.root);

    for (let i = 0; i < 6; i++) {
      const g = cloud();
      const c = { g, r: 7 + Math.random() * 5, a: (i / 6) * Math.PI * 2, s: 0.02 + Math.random() * 0.03, y: -2.5 + Math.random() * 5 };
      g.scale.setScalar(0.8 + Math.random() * 0.8);
      this.clouds.push(c);
      this.scene.add(g);
    }

    // Rain volume: a cylinder of points around the island.
    const n = 900;
    const rp = new Float32Array(n * 3);
    const rs = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 6;
      rp.set([Math.cos(a) * r, Math.random() * 12, Math.sin(a) * r], i * 3);
      rs[i] = 6 + Math.random() * 3;
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    rg.setAttribute('aSpeed', new THREE.BufferAttribute(rs, 1));
    this.rain = new THREE.Points(rg, rainMaterial());
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.scene.add(this.rain);

    const fn = 40;
    const fp = new Float32Array(fn * 3);
    const fs = new Float32Array(fn);
    for (let i = 0; i < fn; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.8 + Math.random() * 2.8;
      fp.set([Math.cos(a) * r, 0.3 + Math.random() * 1.6, Math.sin(a) * r], i * 3);
      fs[i] = Math.random();
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    fg.setAttribute('aSeed', new THREE.BufferAttribute(fs, 1));
    const fm = fireflyMaterial();
    fm.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
    this.fireflies = new THREE.Points(fg, fm);
    this.fireflies.frustumCulled = false;
    this.scene.add(this.fireflies);

    this.tapRing = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.17, 28), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
    this.tapRing.rotation.x = -Math.PI / 2;
    this.tapRing.position.y = 0.02;
    this.scene.add(this.tapRing);

    this.bindInput();
    this.updateSky();
    this.raf = requestAnimationFrame(this.loop);
  }

  setCallbacks(cb: WorldCallbacks) {
    this.cb = cb;
  }

  /** Reserves screen space (px) used by overlaid UI so the island centres in the free area. */
  setInsets(top: number, bottom: number) {
    this.insetTop = top;
    this.insetBottom = bottom;
    this.applyView();
  }

  resize(w: number, h: number) {
    this.width = Math.max(1, w);
    this.height = Math.max(1, h);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    // Distance at which the island (plus margin) fits the narrower screen axis.
    const halfFov = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const halfW = Math.tan(halfFov) * Math.min(1, this.camera.aspect);
    this.distTarget = this.dist = THREE.MathUtils.clamp(3.75 / halfW, 10, 22);
    this.applyView();
  }

  private applyView() {
    const shift = (this.insetBottom - this.insetTop) / 2;
    this.camera.setViewOffset(this.width, this.height, 0, shift, this.width, this.height);
    this.camera.updateProjectionMatrix();
  }

  /** Close-up on the buddy (used while a bottom sheet covers most of the screen). */
  setFocus(on: boolean) {
    this.focus = on;
  }

  setPaused(p: boolean) {
    if (this.paused === p) return;
    this.paused = p;
    if (!p) {
      this.timer.reset();
      this.raf = requestAnimationFrame(this.loop);
    }
  }

  setBuddyColor(c: string) {
    this.buddy.setColor(c);
  }

  setStage(stage: number) {
    this.buddy.setStage(stage);
  }

  setGarden(questsDone: number, lanternColors: string[], unlocked: string[]) {
    this.island.setUnlocked(unlocked);
    this.island.setFlowers(questsDone);
    this.island.setLanterns(lanternColors);
  }

  popLantern() {
    this.island.popLatestLantern();
  }

  setRaining(r: boolean) {
    this.raining = r;
    this.rain.visible = r;
  }

  /** Forces a sky hour (0..24) for previews; null follows the device clock. */
  setHour(h: number | null) {
    this.hourOverride = h;
    this.updateSky();
  }

  celebrate() {
    this.poke();
    this.buddy.celebrate();
  }

  think(on: boolean) {
    this.poke();
    this.buddy.think(on);
  }

  wave() {
    this.poke();
    this.buddy.wave();
  }

  /** Walks the buddy to the quest board and waves at the camera. */
  goToBoard(done?: () => void) {
    this.poke();
    const p = this.island.boardPos;
    this.buddy.walkTo(p.x + 0.55, p.z + 0.5, () => {
      this.buddy.wave();
      done?.();
    });
  }

  hasActiveMarker(on: boolean) {
    this.island.setBoardMarker(on);
  }

  private poke() {
    this.lastInteraction = performance.now();
    this.buddy.wake();
  }

  private updateSky() {
    const d = new Date();
    const hour = this.hourOverride ?? d.getHours() + d.getMinutes() / 60;
    const s = skyAt(hour);
    const u = (this.sky.material as THREE.ShaderMaterial).uniforms;
    (u.uTop.value as THREE.Color).copy(s.top);
    (u.uBottom.value as THREE.Color).copy(s.bottom);
    (u.uGlow.value as THREE.Color).copy(s.glow);
    shared.uNight.value = s.night;
    // Sun travels east to west; at night the same vector acts as the moon.
    const a = ((hour - 6) / 12) * Math.PI;
    const sun = new THREE.Vector3(Math.cos(a) * 0.8, Math.max(0.25, Math.sin(a)), -0.6).normalize();
    (u.uSunDir.value as THREE.Vector3).copy(sun);
    shared.uLightDir.value.set(sun.x * 0.6 + 0.2, 0.85, 0.45).normalize();
  }

  private bindInput() {
    const c = this.canvas;
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', this.onDown);
    c.addEventListener('pointermove', this.onMove);
    c.addEventListener('pointerup', this.onUp);
    c.addEventListener('pointercancel', this.onUp);
    c.addEventListener('wheel', this.onWheel, { passive: true });
  }

  private onDown = (e: PointerEvent) => {
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinchStart = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };

  private onMove = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (this.pointers.size === 1) {
      this.yawV = -dx * 0.006;
      this.yaw += this.yawV;
      this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.003, 0.25, 0.85);
    } else if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.pinchStart > 0) this.distTarget = THREE.MathUtils.clamp(this.distTarget * (this.pinchStart / d), 7, 26);
      this.pinchStart = d;
    }
  };

  private onUp = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    if (!p) return;
    const moved = Math.hypot(e.clientX - p.sx, e.clientY - p.sy);
    if (moved < 10 && performance.now() - p.t < 400 && this.pointers.size === 0) this.tap(e.clientX, e.clientY);
  };

  private onWheel = (e: WheelEvent) => {
    this.distTarget = THREE.MathUtils.clamp(this.distTarget + e.deltaY * 0.01, 7, 26);
  };

  private tap(clientX: number, clientY: number) {
    this.poke();
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    // Buddy hit test against a bounding sphere around the body.
    const center = this.buddy.position.clone().add(new THREE.Vector3(0, 0.6, 0));
    if (this.ray.ray.distanceSqToPoint(center) < 0.75 * 0.75) {
      this.buddy.jump();
      this.cb.onBuddyTap?.();
      return;
    }
    const hit = this.ray.intersectObject(this.island.ground, false)[0];
    if (hit) {
      const { x, z } = hit.point;
      const len = Math.hypot(x, z);
      const k = len > WALK_RADIUS ? WALK_RADIUS / len : 1;
      if (this.island.isFree(x * k, z * k, 0.1)) {
        this.buddy.walkTo(x * k, z * k);
        this.tapRing.position.set(x * k, 0.02, z * k);
        this.tapRing.scale.setScalar(0.6);
        (this.tapRing.material as THREE.MeshBasicMaterial).opacity = 0.9;
      }
    }
  }

  /** Autonomous wandering: idle a few seconds, walk somewhere free, sometimes wave. Sleeps at night when ignored. */
  private think_(dt: number) {
    if (this.buddy.isBusy()) return;
    const idleFor = (performance.now() - this.lastInteraction) / 1000;
    if (shared.uNight.value > 0.8 && idleFor > 25) {
      if (this.buddy.action !== 'sleep') this.buddy.sleep();
      return;
    }
    this.idleTimer -= dt;
    if (this.idleTimer > 0) return;
    this.idleTimer = 2.5 + Math.random() * 4;
    const roll = Math.random();
    if (roll < 0.2) {
      this.buddy.wave();
      return;
    }
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * WALK_RADIUS * 0.9;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (this.island.isFree(x, z)) {
        this.buddy.walkTo(x, z);
        return;
      }
    }
  }

  private loop = (now?: number) => {
    if (this.paused || this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    this.timer.update(now);
    const dt = Math.min(0.05, this.timer.getDelta());
    shared.uTime.value += dt;
    if (Math.floor(shared.uTime.value) % 30 === 0 && dt > 0) this.updateSky();

    // Camera: inertia, idle drift, smooth zoom.
    if (!this.pointers.size) {
      this.yawV *= 0.93;
      this.yaw += this.yawV;
      if (!this.reducedMotion) this.yaw += dt * 0.02;
    }
    this.dist += (this.distTarget - this.dist) * Math.min(1, dt * 6);
    this.focusBlend += ((this.focus ? 1 : 0) - this.focusBlend) * Math.min(1, dt * 4);
    const bp = this.buddy.position;
    const target = new THREE.Vector3(0, 0.35, 0).lerp(new THREE.Vector3(bp.x, bp.y + 0.9, bp.z), this.focusBlend);
    const dist = THREE.MathUtils.lerp(this.dist, 13, this.focusBlend);
    this.camera.position.set(
      target.x + Math.sin(this.yaw) * Math.cos(this.pitch) * dist,
      target.y + Math.sin(this.pitch) * dist,
      target.z + Math.cos(this.yaw) * Math.cos(this.pitch) * dist,
    );
    this.camera.lookAt(target);

    this.think_(dt);
    this.buddy.update(dt, this.camera.position);
    this.island.update(dt);
    // Island bobs gently like it floats.
    this.island.group.position.y = this.reducedMotion ? 0 : Math.sin(shared.uTime.value * 0.8) * 0.05;
    this.buddy.root.position.y = this.island.group.position.y;

    for (const c of this.clouds) {
      c.a += c.s * dt;
      c.g.position.set(Math.cos(c.a) * c.r, c.y + Math.sin(c.a * 3) * 0.2, Math.sin(c.a) * c.r);
    }
    const rm = this.rain.material as THREE.ShaderMaterial;
    rm.uniforms.uOpacity.value += ((this.raining ? 0.8 : 0) - rm.uniforms.uOpacity.value) * Math.min(1, dt * 2);
    this.fireflies.visible = shared.uNight.value > 0.2;

    const ringMat = this.tapRing.material as THREE.MeshBasicMaterial;
    if (ringMat.opacity > 0) {
      ringMat.opacity = Math.max(0, ringMat.opacity - dt * 1.8);
      this.tapRing.scale.multiplyScalar(1 + dt * 2.2);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.cb.onFrame) {
      this.buddy.root.updateMatrixWorld();
      this.buddy.headPoint(this.tmp).project(this.camera);
      const x = (this.tmp.x * 0.5 + 0.5) * this.width;
      const y = (-this.tmp.y * 0.5 + 0.5) * this.height;
      this.cb.onFrame(x, y, this.tmp.z < 1);
    }
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    const c = this.canvas;
    c.removeEventListener('pointerdown', this.onDown);
    c.removeEventListener('pointermove', this.onMove);
    c.removeEventListener('pointerup', this.onUp);
    c.removeEventListener('pointercancel', this.onUp);
    c.removeEventListener('wheel', this.onWheel);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose?.();
    });
    this.timer.dispose();
    this.renderer.dispose();
  }
}
