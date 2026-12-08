/**
 * Floating island diorama: grass slab, faceted cliff, props unlocked by level,
 * instanced flower patch (one cluster per finished quest) and a lantern ring
 * (one lantern per person met).
 */
import * as THREE from 'three';
import { haloTex, shared, toon } from './materials';

export const ISLAND_RADIUS = 3.3;
/** Buddy may walk inside this radius. */
export const WALK_RADIUS = 2.55;

export interface Obstacle {
  x: number;
  z: number;
  r: number;
}

/** Cheap value noise for terrain jitter (deterministic). */
function noise2(x: number, z: number): number {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** Faceted look: unshared vertices so each face gets its own normal. */
function flat(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  return g;
}

function tree(scale = 1, foliage = '#4fc48a'): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.7, 7), toon({ color: '#a8714f', shade: '#8a6aa8' }));
  trunk.position.y = 0.35;
  g.add(trunk);
  const leafMat = toon({ color: foliage, shade: '#5d7fb0', rim: 0.3, sway: 0.6 });
  const blobs: [number, number, number, number][] = [
    [0, 0.95, 0, 0.42],
    [0.22, 0.78, 0.12, 0.3],
    [-0.2, 0.8, -0.1, 0.3],
    [0.02, 1.22, 0.02, 0.28],
  ];
  for (const [x, y, z, r] of blobs) {
    const m = new THREE.Mesh(flat(new THREE.IcosahedronGeometry(r, 1)), leafMat);
    m.position.set(x, y, z);
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

function rock(scale: number): THREE.Mesh {
  const m = new THREE.Mesh(flat(new THREE.DodecahedronGeometry(0.18, 0)), toon({ color: '#c9c2d9', shade: '#8f86b0', rim: 0.25 }));
  m.scale.set(scale * 1.3, scale * 0.8, scale);
  m.position.y = 0.06 * scale;
  return m;
}

function questBoard(): THREE.Group {
  const g = new THREE.Group();
  const wood = toon({ color: '#c98b5e', shade: '#8a6aa8' });
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.9, 6), wood);
    post.position.set(0.36 * s, 0.45, 0);
    g.add(post);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.5, 0.06), toon({ color: '#e7b07e', shade: '#9a7ab0' }));
  board.position.y = 0.62;
  g.add(board);
  // Gable roof: extruded triangle.
  const tri = new THREE.Shape([new THREE.Vector2(-0.52, 0), new THREE.Vector2(0.52, 0), new THREE.Vector2(0, 0.24)]);
  const roofGeo = new THREE.ExtrudeGeometry(tri, { depth: 0.2, bevelEnabled: false }).translate(0, 0, -0.1);
  const roof = new THREE.Mesh(roofGeo, toon({ color: '#ff6b57', shade: '#a05a9a' }));
  roof.position.y = 0.87;
  g.add(roof);
  const notes = ['#fff7ec', '#ffe28a', '#bdf0d6'];
  notes.forEach((c, i) => {
    const n = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.24), toon({ color: c, rim: 0 }));
    n.position.set(-0.26 + i * 0.26, 0.62 + (i % 2 ? 0.03 : -0.02), 0.035);
    n.rotation.z = (i - 1) * 0.12;
    g.add(n);
  });
  // Floating "!" marker above the board, animated in Island.update.
  const mark = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.16, 4, 8), toon({ color: '#ffc93c', emissive: '#4a3300', glowAtNight: 2, rim: 0.5 }));
  bar.position.y = 0.12;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), bar.material);
  dot.position.y = -0.08;
  mark.add(bar, dot);
  mark.position.y = 1.35;
  mark.name = 'mark';
  g.add(mark);
  return g;
}

function bench(): THREE.Group {
  const g = new THREE.Group();
  const wood = toon({ color: '#d99a6c', shade: '#8a6aa8' });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 0.26), wood);
  seat.position.y = 0.26;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.2, 0.05), wood);
  back.position.set(0, 0.42, -0.11);
  g.add(seat, back);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.22), toon({ color: '#6c5a8a' }));
    leg.position.set(0.32 * s, 0.13, 0);
    g.add(leg);
  }
  return g;
}

function mushrooms(): THREE.Group {
  const g = new THREE.Group();
  const cap = toon({ color: '#ff6b8b', shade: '#a05a9a', rim: 0.4, sway: 0.2 });
  const stem = toon({ color: '#fff3e0' });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const s = 0.7 + (i % 3) * 0.2;
    const m = new THREE.Group();
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.12, 8), stem);
    st.position.y = 0.06;
    const cp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), cap);
    cp.position.y = 0.11;
    m.add(st, cp);
    m.scale.setScalar(s);
    m.position.set(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3);
    g.add(m);
  }
  return g;
}

function pond(): THREE.Group {
  const g = new THREE.Group();
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(0.5, 32),
    new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uNight: shared.uNight },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform float uNight; varying vec2 vUv;
        void main(){
          vec2 c = vUv - 0.5;
          float r = length(c);
          float ring = smoothstep(0.02, 0.0, abs(fract(r * 6.0 - uTime * 0.35) - 0.5) - 0.44);
          vec3 col = mix(vec3(0.42, 0.78, 1.0), vec3(0.25, 0.55, 0.95), r * 2.0);
          col += ring * 0.18;
          col = mix(col, col * vec3(0.3, 0.35, 0.7), uNight);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.015;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 8, 32), toon({ color: '#c9c2d9', shade: '#8f86b0' }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.02;
  const pad = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12, 0.3, Math.PI * 1.8), toon({ color: '#5fd39a' }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0.18, 0.025, 0.1);
  g.add(water, rim, pad);
  return g;
}

function hut(): THREE.Group {
  const g = new THREE.Group();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.55), toon({ color: '#fff3e0', shade: '#a99ad0' }));
  walls.position.y = 0.25;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.4, 4), toon({ color: '#a98bff', shade: '#6a5aa0', rim: 0.4 }));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.7;
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.26), toon({ color: '#8a5a3c' }));
  door.position.set(0, 0.13, 0.276);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), toon({ color: '#ffe28a', emissive: '#553a00', glowAtNight: 3 }));
  win.position.set(0.18, 0.32, 0.276);
  g.add(walls, roof, door, win);
  return g;
}

function windmill(): THREE.Group {
  const g = new THREE.Group();
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.9, 8), toon({ color: '#fff3e0', shade: '#a99ad0' }));
  tower.position.y = 0.45;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.2, 8), toon({ color: '#ff6b57' }));
  cap.position.y = 1.0;
  const hub = new THREE.Group();
  hub.position.set(0, 0.86, 0.15);
  hub.name = 'blades';
  const bladeMat = toon({ color: '#ffc93c', shade: '#b08a5a' });
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.015), bladeMat);
    b.position.y = 0.2;
    const p = new THREE.Group();
    p.rotation.z = (i * Math.PI) / 2;
    p.add(b);
    hub.add(p);
  }
  g.add(tower, cap, hub);
  return g;
}

interface Placed {
  id: string;
  obj: THREE.Object3D;
  obstacle: Obstacle;
}

export class Island {
  readonly group = new THREE.Group();
  /** Top surface mesh used for tap raycasts. */
  readonly ground: THREE.Mesh;
  readonly boardPos = new THREE.Vector3(-1.35, 0, -1.05);
  private readonly props: Placed[] = [];
  private readonly board: THREE.Group;
  private flowerHeads: THREE.InstancedMesh;
  private flowerStems: THREE.InstancedMesh;
  private readonly lanternGroup = new THREE.Group();
  private bobT = 0;

  constructor() {
    // Grass slab: displaced top for gentle bumps.
    const topGeo = new THREE.CylinderGeometry(ISLAND_RADIUS, ISLAND_RADIUS - 0.12, 0.42, 64, 1);
    const pos = topGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      if (pos.getY(i) > 0) pos.setY(i, 0.21 + (noise2(x * 0.7, z * 0.7) - 0.5) * 0.03);
    }
    topGeo.computeVertexNormals();
    this.ground = new THREE.Mesh(topGeo, toon({ color: '#7fd98f', shade: '#5f8fb8', rim: 0.25 }));
    this.ground.position.y = -0.21;
    this.group.add(this.ground);

    // Grass drips over the cliff edge.
    const dripMat = this.ground.material as THREE.ShaderMaterial;
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + noise2(i, 3) * 0.2;
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.22 + noise2(i, 7) * 0.12, 12, 8), dripMat);
      d.scale.set(1, 0.9 + noise2(i, 1) * 0.6, 0.6);
      d.position.set(Math.cos(a) * (ISLAND_RADIUS - 0.1), -0.42, Math.sin(a) * (ISLAND_RADIUS - 0.1));
      d.rotation.y = -a;
      this.group.add(d);
    }

    // Cliff: tapered, faceted, jittered.
    const cliffGeo = new THREE.CylinderGeometry(ISLAND_RADIUS - 0.15, 0.9, 2.4, 16, 4);
    const cp = cliffGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i);
      const y = cp.getY(i);
      const z = cp.getZ(i);
      if (y < 1.19) {
        const k = 1 + (noise2(x * 3 + y, z * 3) - 0.5) * 0.22;
        cp.setXYZ(i, x * k, y + (noise2(z, x) - 0.5) * 0.15, z * k);
      }
    }
    const cliff = new THREE.Mesh(flat(cliffGeo), toon({ color: '#d79a6b', shade: '#8a6aa8', rim: 0.2 }));
    cliff.position.y = -1.62;
    this.group.add(cliff);
    const tip = new THREE.Mesh(flat(new THREE.ConeGeometry(0.9, 1.3, 9)), toon({ color: '#b97f5a', shade: '#7a5a98' }));
    tip.rotation.x = Math.PI;
    tip.position.y = -3.45;
    this.group.add(tip);

    // Always-present props.
    this.board = questBoard();
    this.board.position.copy(this.boardPos);
    this.board.rotation.y = 0.55;
    this.place('board', this.board, 0.55);

    const t1 = tree(1.1);
    t1.position.set(1.55, 0, -1.35);
    this.place('tree1', t1, 0.5);
    const r1 = rock(1.2);
    r1.position.set(2.2, 0, 0.3);
    this.place('rock1', r1, 0.25);
    const r2 = rock(0.8);
    r2.position.set(-0.6, 0, -2.2);
    this.place('rock2', r2, 0.2);

    // Level-gated props start hidden.
    const b = bench();
    b.position.set(1.6, 0, 1.25);
    b.rotation.y = -2.2;
    this.place('bench', b, 0.45, false);
    const t2 = tree(0.85, '#7ad36f');
    t2.position.set(-2.05, 0, 0.75);
    this.place('tree2', t2, 0.4, false);
    const ms = mushrooms();
    ms.position.set(-1.1, 0, 1.75);
    this.place('mushrooms', ms, 0.35, false);
    const p = pond();
    p.position.set(0.55, 0, 2.0);
    this.place('pond', p, 0.6, false);
    const h = hut();
    h.position.set(-0.2, 0, -2.0);
    h.rotation.y = 0.1;
    this.place('hut', h, 0.5, false);
    const w = windmill();
    w.position.set(2.15, 0, -0.6);
    w.rotation.y = -1.2;
    this.place('windmill', w, 0.3, false);

    this.addDecor();

    this.flowerStems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.02, 0.26, 5).translate(0, 0.13, 0), toon({ color: '#4fb97a', sway: 1 }), 1);
    this.flowerHeads = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.085, 0).translate(0, 0.28, 0), toon({ color: '#ffffff', rim: 0.3, sway: 1 }), 1);
    this.group.add(this.flowerStems, this.flowerHeads, this.lanternGroup);
  }


  /** Static decoration: instanced grass tufts, bushes and a stepping-stone path to the board. */
  private addDecor() {
    const tuftGeo = new THREE.ConeGeometry(0.035, 0.22, 4).translate(0, 0.11, 0);
    const tufts = new THREE.InstancedMesh(tuftGeo, toon({ color: '#58c27a', shade: '#5f8fb8', rim: 0.2, sway: 1.2 }), 210);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    let n = 0;
    for (let i = 0; i < 70; i++) {
      const a = noise2(i, 11) * Math.PI * 2;
      const r = 0.4 + Math.sqrt(noise2(i, 13)) * 2.75;
      const cx = Math.cos(a) * r;
      const cz = Math.sin(a) * r;
      // Avoid every prop, including ones still locked, so unlocks never overlap grass.
      if (!this.props.every(({ obstacle: o }) => (cx - o.x) ** 2 + (cz - o.z) ** 2 > (o.r + 0.05) ** 2)) continue;
      for (let k = 0; k < 3; k++) {
        e.set((k - 1) * 0.35, noise2(i, k) * 3, (k - 1) * 0.25);
        q.setFromEuler(e);
        const sc = 0.7 + noise2(i + k, 5) * 0.6;
        m.compose(new THREE.Vector3(cx + (k - 1) * 0.03, 0, cz), q, new THREE.Vector3(sc, sc, sc));
        tufts.setMatrixAt(n++, m);
      }
    }
    tufts.count = n;
    this.group.add(tufts);

    const bushMat = toon({ color: '#4fc48a', shade: '#5d7fb0', rim: 0.3, sway: 0.25 });
    const bushes: [number, number, number][] = [[-2.5, 0, -0.9], [0.9, 0, -2.6], [2.6, 0, 1.0], [-1.8, 0, 2.1]];
    for (const [x, , z] of bushes) {
      const b = new THREE.Group();
      for (let k = 0; k < 3; k++) {
        const s = new THREE.Mesh(flat(new THREE.IcosahedronGeometry(0.2 - k * 0.03, 1)), bushMat);
        s.position.set((k - 1) * 0.17, 0.14 - k * 0.02, (k % 2) * 0.08);
        b.add(s);
      }
      b.position.set(x, 0, z);
      b.rotation.y = noise2(x, z) * 3;
      this.place('bush', b, 0.3);
    }

    const stoneMat = toon({ color: '#efe6f7', shade: '#a99ad0', rim: 0.15 });
    const stoneGeo = new THREE.CylinderGeometry(0.13, 0.15, 0.04, 9);
    for (let i = 0; i < 5; i++) {
      const t = (i + 0.5) / 5;
      const st = new THREE.Mesh(stoneGeo, stoneMat);
      st.position.set(THREE.MathUtils.lerp(0.1, this.boardPos.x + 0.45, t) + Math.sin(i * 2.1) * 0.08, 0.01, THREE.MathUtils.lerp(0.2, this.boardPos.z + 0.45, t));
      st.scale.set(1 + noise2(i, 9) * 0.3, 1, 0.8 + noise2(i, 4) * 0.3);
      this.group.add(st);
    }
  }

  private place(id: string, obj: THREE.Object3D, r: number, visible = true) {
    obj.visible = visible;
    this.group.add(obj);
    this.props.push({ id, obj, obstacle: { x: obj.position.x, z: obj.position.z, r } });
  }

  /** Obstacles of currently visible props, for buddy path picking. */
  obstacles(): Obstacle[] {
    return this.props.filter((p) => p.obj.visible).map((p) => p.obstacle);
  }

  setUnlocked(ids: string[]) {
    for (const p of this.props) {
      if (['bench', 'tree2', 'mushrooms', 'pond', 'hut', 'windmill'].includes(p.id)) p.obj.visible = ids.includes(p.id);
    }
  }

  isFree(x: number, z: number, pad = 0.25): boolean {
    if (x * x + z * z > WALK_RADIUS * WALK_RADIUS) return false;
    return this.obstacles().every((o) => (x - o.x) ** 2 + (z - o.z) ** 2 > (o.r + pad) ** 2);
  }

  /** Rebuilds the flower patch: three flowers per finished quest, capped at 120. */
  setFlowers(questsDone: number) {
    const n = Math.min(120, questsDone * 3);
    const count = Math.max(1, n);
    this.group.remove(this.flowerStems, this.flowerHeads);
    this.flowerStems.dispose();
    this.flowerHeads.dispose();
    this.flowerStems = new THREE.InstancedMesh(this.flowerStems.geometry, this.flowerStems.material, count);
    this.flowerHeads = new THREE.InstancedMesh(this.flowerHeads.geometry, this.flowerHeads.material, count);
    const palette = ['#ff8fb8', '#ffc93c', '#ffffff', '#a98bff', '#ff8a5b', '#5db3ff'].map((c) => new THREE.Color(c));
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const golden = Math.PI * (3 - Math.sqrt(5));
    let placed = 0;
    for (let i = 0; placed < n && i < n * 6; i++) {
      const r = 0.7 + Math.sqrt(i / (n * 6)) * 2.2;
      const a = i * golden;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (x * x + z * z > 2.9 * 2.9) continue;
      if (!this.obstacles().every((o) => (x - o.x) ** 2 + (z - o.z) ** 2 > (o.r + 0.1) ** 2)) continue;
      const s = 0.8 + noise2(i, 2) * 0.6;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
      m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s));
      this.flowerStems.setMatrixAt(placed, m);
      this.flowerHeads.setMatrixAt(placed, m);
      this.flowerStems.setColorAt(placed, new THREE.Color('#ffffff'));
      this.flowerHeads.setColorAt(placed, palette[i % palette.length]);
      placed++;
    }
    this.flowerStems.count = placed;
    this.flowerHeads.count = placed;
    this.flowerStems.visible = this.flowerHeads.visible = placed > 0;
    this.group.add(this.flowerStems, this.flowerHeads);
  }

  /** Rebuilds the lantern ring, one lantern per person met (max 36 shown). */
  setLanterns(colors: string[]) {
    for (const c of [...this.lanternGroup.children]) this.lanternGroup.remove(c);
    const list = colors.slice(-36);
    const postMat = toon({ color: '#6c5a8a', rim: 0.2 });
    list.forEach((col, i) => {
      const ring = Math.floor(i / 18);
      const a = (i % 18) / 18 * Math.PI * 2 + ring * 0.17 + 0.3;
      const r = 2.98 - ring * 0.4;
      const g = new THREE.Group();
      g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.5, 6), postMat);
      post.position.y = 0.25;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.02), postMat);
      arm.position.set(0.06, 0.5, 0);
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), toon({ color: col, emissive: new THREE.Color(col).multiplyScalar(0.35), glowAtNight: 2.5, rim: 0.5, sway: 0.4 }));
      lantern.scale.set(1, 1.25, 1);
      lantern.position.set(0.12, 0.4, 0);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: col, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.setScalar(0.6);
      halo.position.copy(lantern.position);
      halo.name = 'halo';
      g.add(post, arm, lantern, halo);
      g.rotation.y = -a;
      g.scale.setScalar(1.7);
      g.userData.base = 1.7;
      this.lanternGroup.add(g);
    });
  }

  /** Spawns the newest lantern with a pop-in scale animation. */
  popLatestLantern() {
    const g = this.lanternGroup.children[this.lanternGroup.children.length - 1];
    if (g) g.scale.setScalar(0.01);
  }

  update(dt: number) {
    this.bobT += dt;
    const mark = this.board.getObjectByName('mark');
    if (mark) {
      mark.position.y = 1.35 + Math.sin(this.bobT * 3) * 0.06;
      mark.rotation.y += dt * 1.5;
    }
    const blades = this.group.getObjectByName('blades');
    if (blades) blades.rotation.z += dt * 1.2 * shared.uWind.value;
    const glow = 0.18 + shared.uNight.value * 0.55;
    for (const g of this.lanternGroup.children) {
      const base = (g.userData.base as number) ?? 1;
      if (g.scale.x < base) g.scale.setScalar(Math.min(base, g.scale.x + dt * 3.5));
      const h = g.getObjectByName('halo') as THREE.Sprite | undefined;
      if (h) (h.material as THREE.SpriteMaterial).opacity = glow;
    }
  }

  setBoardMarker(visible: boolean) {
    const mark = this.board.getObjectByName('mark');
    if (mark) mark.visible = visible;
  }
}
