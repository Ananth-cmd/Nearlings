/**
 * The Nearling buddy: a mochi-shaped creature built from primitives with
 * procedural animation (walk cycle, squash and stretch, blinking, a spring-
 * driven sprout on its head that grows with the player's level).
 */
import * as THREE from 'three';
import { blobShadowMaterial, haloTex, outline, setToonColor, shared, toon } from './materials';

export type BuddyAction = 'idle' | 'walk' | 'jump' | 'celebrate' | 'wave' | 'think' | 'sleep';

const UP = new THREE.Vector3(0, 1, 0);

function lighten(hex: string, amt: number): THREE.Color {
  return new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), amt);
}
function darken(hex: string, amt: number): THREE.Color {
  return new THREE.Color(hex).lerp(new THREE.Color('#2a2140'), amt);
}

/** Critically damped spring step, used for secondary motion. */
function spring(x: number, v: number, target: number, k: number, d: number, dt: number): [number, number] {
  const a = -k * (x - target) - d * v;
  v += a * dt;
  x += v * dt;
  return [x, v];
}

export class Buddy {
  readonly root = new THREE.Group();
  private readonly hop = new THREE.Group();
  private readonly squash = new THREE.Group();
  private readonly bodyMat: THREE.ShaderMaterial;
  private readonly bellyMat: THREE.ShaderMaterial;
  private readonly footMat: THREE.ShaderMaterial;
  private readonly leafMat: THREE.ShaderMaterial;
  private readonly petalMat: THREE.ShaderMaterial;
  private readonly eyes: THREE.Group[] = [];
  private readonly arms: THREE.Group[] = [];
  private readonly feet: THREE.Mesh[] = [];
  private readonly mouth: THREE.Mesh;
  private readonly sprout = new THREE.Group();
  private readonly stageParts: THREE.Object3D[][] = [[], [], [], [], []];
  private readonly halo: THREE.Sprite;
  readonly shadow: THREE.Mesh;

  action: BuddyAction = 'idle';
  private actionT = 0;
  private target = new THREE.Vector3();
  private yaw = 0;
  private walkPhase = 0;
  private vy = 0;
  private y = 0;
  private sq = 0;
  private sqV = 0;
  private sproutAng = 0;
  private sproutV = 0;
  private blinkIn = 2;
  private blinkT = 0;
  private lookYaw = 0;
  private speed = 0;
  private faceCamera = false;
  private onArrive: (() => void) | null = null;
  private jumpsLeft = 0;

  constructor(color: string) {
    this.bodyMat = toon({ color, gloss: 0.35, rim: 0.45, shade: '#a08fd0' });
    this.bellyMat = toon({ color: lighten(color, 0.6), rim: 0.2, shade: '#c4b5e8' });
    this.footMat = toon({ color: darken(color, 0.25), rim: 0.2 });
    this.leafMat = toon({ color: '#5fd39a', shade: '#6a8fa0', rim: 0.3 });
    this.petalMat = toon({ color: '#ffb3d1', shade: '#c08ab8', rim: 0.4, emissive: '#000000' });

    this.root.add(this.hop);
    this.hop.add(this.squash);

    // Body: squashed sphere, pivot at the feet so squash keeps contact with ground.
    const bodyGeo = new THREE.SphereGeometry(0.42, 40, 28);
    const body = new THREE.Mesh(bodyGeo, this.bodyMat);
    body.scale.set(1, 0.9, 0.95);
    body.position.y = 0.4;
    const bodyLine = new THREE.Mesh(bodyGeo, outline('#2a2140', 0.022));
    bodyLine.scale.copy(body.scale);
    bodyLine.position.copy(body.position);
    this.squash.add(body, bodyLine);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 28, 18), this.bellyMat);
    belly.scale.set(1, 0.82, 0.5);
    belly.position.set(0, 0.33, 0.25);
    this.squash.add(belly);

    // Eyes with two specular dots each.
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#1d1630' });
    const hiMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    for (const s of [-1, 1]) {
      const g = new THREE.Group();
      g.position.set(0.14 * s, 0.48, 0.355);
      g.rotation.y = 0.32 * s;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), eyeMat);
      eye.scale.set(0.9, 1.1, 0.55);
      const hi = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), hiMat);
      hi.position.set(0.022, 0.03, 0.035);
      const hi2 = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), hiMat);
      hi2.position.set(-0.02, -0.022, 0.035);
      g.add(eye, hi, hi2);
      this.eyes.push(g);
      this.squash.add(g);

      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), new THREE.MeshBasicMaterial({ color: '#ff8fa3', transparent: true, opacity: 0.75 }));
      blush.scale.set(1, 0.55, 0.25);
      blush.position.set(0.25 * s, 0.39, 0.305);
      blush.rotation.y = 0.65 * s;
      this.squash.add(blush);

      const armPivot = new THREE.Group();
      armPivot.position.set(0.37 * s, 0.4, 0.02);
      const arm = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), this.bodyMat);
      arm.scale.set(0.75, 1.15, 0.75);
      arm.position.set(0.05 * s, -0.07, 0);
      armPivot.add(arm);
      armPivot.rotation.z = 0.35 * s;
      this.arms.push(armPivot);
      this.squash.add(armPivot);

      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 10), this.footMat);
      foot.scale.set(1, 0.55, 1.35);
      foot.position.set(0.16 * s, 0.05, 0.05);
      this.feet.push(foot);
      this.root.add(foot);
    }

    this.mouth = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.011, 8, 18, Math.PI), new THREE.MeshBasicMaterial({ color: '#1d1630' }));
    this.mouth.rotation.z = Math.PI;
    this.mouth.position.set(0, 0.405, 0.392);
    this.squash.add(this.mouth);

    this.buildSprout();

    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: '#fff3b0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.halo.scale.setScalar(1.8);
    this.halo.position.y = 0.45;
    this.squash.add(this.halo);

    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), blobShadowMaterial());
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.012;
    this.root.add(this.shadow);

    this.setStage(0);
  }

  private buildSprout() {
    this.sprout.position.set(0, 0.76, 0);
    this.squash.add(this.sprout);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.16, 8), this.leafMat);
    stem.position.y = 0.07;
    this.sprout.add(stem);

    const leafGeo = new THREE.SphereGeometry(0.1, 16, 10);
    const leaf = (angle: number, tilt: number, size: number) => {
      const pivot = new THREE.Group();
      pivot.position.y = 0.14;
      pivot.rotation.y = angle;
      const m = new THREE.Mesh(leafGeo, this.leafMat);
      m.scale.set(size, size * 0.2, size * 0.5);
      m.position.x = 0.09 * size;
      m.rotation.z = tilt;
      pivot.add(m);
      this.sprout.add(pivot);
      return pivot;
    };
    // Stage 0: two leaves. Stage 1: four leaves.
    this.stageParts[0].push(leaf(0, 0.45, 1), leaf(Math.PI, 0.45, 1));
    this.stageParts[1].push(leaf(Math.PI / 2, 0.5, 0.85), leaf(-Math.PI / 2, 0.5, 0.85));

    // Stage 2: bud. Stage 3: open flower.
    const bud = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), this.petalMat);
    bud.scale.set(1, 1.3, 1);
    bud.position.y = 0.2;
    this.sprout.add(bud);
    this.stageParts[2].push(bud);

    const flower = new THREE.Group();
    flower.position.y = 0.21;
    const petalGeo = new THREE.SphereGeometry(0.055, 12, 8);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const p = new THREE.Mesh(petalGeo, this.petalMat);
      p.scale.set(1, 0.35, 0.7);
      p.position.set(Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06);
      p.rotation.y = -a;
      flower.add(p);
    }
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), toon({ color: '#ffd25e', emissive: '#3a2a00', glowAtNight: 2 }));
    center.position.y = 0.015;
    flower.add(center);
    this.sprout.add(flower);
    this.stageParts[3].push(flower);
  }

  /** Shows the sprout parts for growth stage 0..4. Stage 4 adds a glow halo. */
  setStage(stage: number) {
    this.stageParts[0].forEach((o) => (o.visible = true));
    this.stageParts[1].forEach((o) => (o.visible = stage >= 1));
    this.stageParts[2].forEach((o) => (o.visible = stage === 2));
    this.stageParts[3].forEach((o) => (o.visible = stage >= 3));
    (this.halo.material as THREE.SpriteMaterial).opacity = stage >= 4 ? 0.35 : 0;
    (this.petalMat.uniforms.uEmissive.value as THREE.Color).set(stage >= 4 ? '#5a2040' : '#000000');
  }

  setColor(hex: string) {
    setToonColor(this.bodyMat, hex);
    setToonColor(this.bellyMat, lighten(hex, 0.6));
    setToonColor(this.footMat, darken(hex, 0.25));
  }

  get position() {
    return this.root.position;
  }

  /** World-space point just above the head, for UI anchoring. */
  headPoint(out: THREE.Vector3): THREE.Vector3 {
    return out.set(0, 1.12 + this.y, 0).applyMatrix4(this.root.matrixWorld);
  }

  walkTo(x: number, z: number, onArrive?: () => void) {
    if (this.action === 'sleep') this.wake();
    this.target.set(x, 0, z);
    this.action = 'walk';
    this.actionT = 0;
    this.onArrive = onArrive ?? null;
  }

  jump(times = 1) {
    if (this.y > 0.01) return;
    this.action = 'jump';
    this.actionT = 0;
    this.jumpsLeft = times - 1;
    this.vy = 3.4;
    this.sq = -0.18;
  }

  celebrate() {
    this.action = 'celebrate';
    this.actionT = 0;
    this.jumpsLeft = 2;
    this.vy = 3.8;
  }

  wave() {
    if (this.action === 'walk') return;
    this.action = 'wave';
    this.actionT = 0;
  }

  think(on: boolean) {
    if (on) {
      this.action = 'think';
      this.actionT = 0;
    } else if (this.action === 'think') this.action = 'idle';
  }

  sleep() {
    this.action = 'sleep';
    this.actionT = 0;
  }

  wake() {
    if (this.action === 'sleep') this.action = 'idle';
  }

  lookAtCamera(on: boolean) {
    this.faceCamera = on;
  }

  isBusy() {
    return this.action !== 'idle' && this.action !== 'sleep';
  }

  update(dt: number, cameraPos: THREE.Vector3) {
    const t = shared.uTime.value;
    this.actionT += dt;
    let targetYaw = this.yaw;
    let accel = 0;

    if (this.action === 'walk') {
      const d = this.target.clone().sub(this.root.position);
      d.y = 0;
      const dist = d.length();
      if (dist < 0.06) {
        this.action = 'idle';
        this.speed = 0;
        const cb = this.onArrive;
        this.onArrive = null;
        cb?.();
      } else {
        const prev = this.speed;
        this.speed = Math.min(1.05, this.speed + dt * 3);
        accel = this.speed - prev;
        targetYaw = Math.atan2(d.x, d.z);
        const step = Math.min(dist, this.speed * dt);
        this.root.position.addScaledVector(d.normalize(), step);
        this.walkPhase += dt * 11;
      }
    } else {
      accel = -this.speed;
      this.speed = Math.max(0, this.speed - dt * 4);
    }

    if (this.faceCamera || this.action === 'wave' || this.action === 'celebrate') {
      const c = cameraPos.clone().sub(this.root.position);
      targetYaw = Math.atan2(c.x, c.z);
    }

    // Shortest-arc yaw interpolation.
    let dy = targetYaw - this.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.yaw += dy * Math.min(1, dt * 8);
    this.root.quaternion.setFromAxisAngle(UP, this.yaw);

    // Vertical motion for jumps.
    if (this.vy !== 0 || this.y > 0) {
      this.vy -= 14 * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
        this.sqV -= 3.5;
        if (this.jumpsLeft > 0) {
          this.jumpsLeft--;
          this.vy = 3.4;
        } else if (this.action === 'jump' || this.action === 'celebrate') {
          this.action = 'idle';
        }
      }
    }

    // Squash spring; breathing as the rest target.
    const breath = this.action === 'sleep' ? Math.sin(t * 1.4) * 0.04 : Math.sin(t * 2.4) * 0.022;
    const airStretch = this.vy > 0 ? 0.12 : 0;
    [this.sq, this.sqV] = spring(this.sq, this.sqV, breath + airStretch, 180, 11, dt);
    this.squash.scale.set(1 - this.sq * 0.6, 1 + this.sq, 1 - this.sq * 0.6);

    // Walk cycle: hop bob, waddle roll, alternating feet.
    const walking = this.speed > 0.05;
    const bob = walking ? Math.abs(Math.sin(this.walkPhase)) * 0.07 * this.speed : 0;
    this.hop.position.y = this.y + bob;
    this.squash.rotation.z = walking ? Math.sin(this.walkPhase) * 0.1 * this.speed : this.squash.rotation.z * 0.9;
    this.feet.forEach((f, i) => {
      const s = i === 0 ? 1 : -1;
      f.position.z = 0.05 + (walking ? Math.sin(this.walkPhase + (i ? Math.PI : 0)) * 0.08 : 0);
      f.position.y = 0.05 + this.y + (walking ? Math.max(0, Math.sin(this.walkPhase + (i ? Math.PI : 0))) * 0.05 : 0);
      f.position.x = 0.16 * s;
    });

    // Arms.
    const [la, ra] = this.arms;
    if (this.action === 'wave') {
      ra.rotation.z = -2.3 + Math.sin(this.actionT * 14) * 0.45;
      la.rotation.z = 0.35;
      if (this.actionT > 1.4) this.action = 'idle';
    } else if (this.action === 'celebrate' || (this.action === 'jump' && this.y > 0.05)) {
      la.rotation.z = 2.4;
      ra.rotation.z = -2.4;
    } else if (this.action === 'think') {
      ra.rotation.z = -1.9;
      ra.rotation.x = -0.6;
      la.rotation.z = 0.35;
    } else {
      const swing = walking ? Math.sin(this.walkPhase) * 0.5 : Math.sin(t * 2.4) * 0.05;
      la.rotation.z = THREE.MathUtils.lerp(la.rotation.z, 0.35 + swing * 0.3, 0.2);
      ra.rotation.z = THREE.MathUtils.lerp(ra.rotation.z, -0.35 + swing * 0.3, 0.2);
      ra.rotation.x *= 0.85;
    }

    // Head tilt while thinking, spin while celebrating.
    if (this.action === 'think') {
      this.lookYaw = Math.sin(this.actionT * 2.2) * 0.2;
      this.squash.rotation.z = this.lookYaw;
    }
    if (this.action === 'celebrate') this.squash.rotation.y = Math.min(1, this.actionT / 0.9) * Math.PI * 2;
    else this.squash.rotation.y *= 0.8;
    if (this.action === 'sleep') this.squash.rotation.z = THREE.MathUtils.lerp(this.squash.rotation.z, 0.18, 0.05);

    // Blinking; eyes stay shut while asleep.
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) {
      this.blinkT = 0.14;
      this.blinkIn = 1.8 + Math.random() * 3.5;
    }
    this.blinkT = Math.max(0, this.blinkT - dt);
    const eyeY = this.action === 'sleep' ? 0.12 : this.blinkT > 0 ? 0.12 : this.action === 'celebrate' ? 0.55 : 1;
    this.eyes.forEach((e) => (e.scale.y = THREE.MathUtils.lerp(e.scale.y, eyeY, 0.5)));

    // Mouth opens on celebrate/jump.
    const open = this.action === 'celebrate' || this.action === 'jump' || this.action === 'wave' ? 2.2 : 1;
    this.mouth.scale.y = THREE.MathUtils.lerp(this.mouth.scale.y, open, 0.25);

    // Sprout follows body acceleration with a spring for secondary motion.
    [this.sproutAng, this.sproutV] = spring(this.sproutAng, this.sproutV, -accel * 6 - this.vy * 0.03, 90, 4, dt);
    this.sprout.rotation.x = this.sproutAng + Math.sin(t * 1.7) * 0.05;
    this.sprout.rotation.z = Math.sin(t * 1.3) * 0.06;

    // Shadow shrinks while airborne.
    const s = 1 - Math.min(0.5, this.y * 0.6);
    this.shadow.scale.setScalar(s);
  }
}
