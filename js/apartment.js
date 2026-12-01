// Procedural apartment cutaways. One builder + a furniture library, and a layout per residence type.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const WALL_H = 2.8; // exterior
const IN_H = 2.5; // interior partitions
const CUT_H = 1.05; // front wall, cut low so the model reads like a cutaway
const X0 = -13, X1 = 15, Z0 = -5.5, Z1 = 5.5;

// ---------- Materials (shared by every layout so shaders compile once) ----------
function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  return t;
}

function planks(base, hue, light) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const rows = 8;
    for (let r = 0; r < rows; r++) {
      let x = -Math.random() * 200;
      while (x < w) {
        const len = 160 + Math.random() * 180;
        g.fillStyle = `hsl(${hue + Math.random() * 6}, ${38 + Math.random() * 10}%, ${light + Math.random() * 10}%)`;
        g.fillRect(x, (r * h) / rows, len, h / rows);
        g.strokeStyle = 'rgba(90,60,35,0.25)'; g.lineWidth = 1.5;
        g.strokeRect(x, (r * h) / rows, len, h / rows);
        for (let k = 0; k < 6; k++) {
          g.strokeStyle = `rgba(120,85,50,${0.05 + Math.random() * 0.06})`;
          g.beginPath();
          const yy = (r * h) / rows + Math.random() * (h / rows);
          g.moveTo(x, yy); g.lineTo(x + len, yy + (Math.random() - 0.5) * 4); g.stroke();
        }
        x += len;
      }
    }
  }, [3, 3]);
}

let SHARED = null;
function materials() {
  if (SHARED) return SHARED;
  const stone = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#ece7df'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      g.strokeStyle = `rgba(150,140,130,${0.08 + Math.random() * 0.12})`;
      g.lineWidth = 0.6 + Math.random();
      g.beginPath();
      let x = Math.random() * w, y = Math.random() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (Math.random() - 0.3) * 50; y += (Math.random() - 0.5) * 40; g.lineTo(x, y); }
      g.stroke();
    }
    g.strokeStyle = 'rgba(160,150,140,0.35)'; g.lineWidth = 1;
    g.strokeRect(0, 0, w, h);
  }, [2, 2]);
  const std = (color, rough = 0.8, metal = 0, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

  SHARED = {
    wall: std(0xf6f2ec, 0.92),
    wallCap: std(0xffffff, 0.9),
    base: std(0xf3efe9, 0.9),
    floorWood: std(0xffffff, 0.7, 0, { map: planks('#d8bc96', 30, 70) }),
    floorTeak: std(0xffffff, 0.85, 0, { map: planks('#a97b52', 24, 46) }),
    floorStone: std(0xffffff, 0.45, 0, { map: stone }),
    oak: std(0xd2b08a, 0.65),
    oakDark: std(0xb58c62, 0.6),
    walnut: std(0x6e4a32, 0.5),
    linen: std(0xf1ebe2, 0.95),
    cream: std(0xe9dfd1, 0.95),
    sand: std(0xd9c6ad, 0.95),
    sage: std(0xa9b59a, 0.95),
    cognac: std(0xa8673f, 0.55),
    navy: std(0x2e3d57, 0.9),
    rug: std(0xd8c7b0, 1),
    rugDark: std(0x8f8476, 1),
    white: std(0xfbfaf8, 0.35),
    marble: std(0xffffff, 0.25, 0, { map: stone }),
    stoneDark: std(0x4a4643, 0.6),
    dark: std(0x232326, 0.4, 0.2),
    black: std(0x111114, 0.25, 0.4),
    lacquer: std(0x0c0c0e, 0.12, 0.3),
    screen: std(0x0b0d12, 0.15, 0.6),
    brass: std(0xc9a25e, 0.3, 0.9),
    green: std(0x5f7d4e, 0.8),
    greenLight: std(0x8fae6a, 0.6),
    water: new THREE.MeshStandardMaterial({ color: 0x5fc8ec, emissive: 0x1f86c0, emissiveIntensity: 0.35, roughness: 0.05, metalness: 0.1 }),
    fire: new THREE.MeshStandardMaterial({ color: 0xffb060, emissive: 0xff8a30, emissiveIntensity: 2.2 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xbfd6ee, roughness: 0.05, metalness: 0, transmission: 0.6, transparent: true,
      opacity: 0.35, thickness: 0.05, depthWrite: false,
    }),
    frame: std(0x2b2f36, 0.5, 0.6),
    curtain: std(0xf7f3ee, 1, 0, { transparent: true, opacity: 0.92 }),
    lampShade: new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffc977, emissiveIntensity: 1.4, roughness: 0.9 }),
    clothes: [0xe8e2da, 0xcfd6dd, 0x9aa7b4, 0x2f3540, 0xd9c2a3, 0xf2efe9, 0x7d8a7a].map((c) => std(c, 1)),
    books: [0xb59a76, 0x6d7a86, 0xe2d6c3, 0x3b4450, 0xa8604a, 0x2f4a3a].map((c) => std(c, 0.9)),
    art: [0xc9785a, 0x34506e, 0xd8b56a, 0x8fa39a].map((c) => std(c, 0.9)),
  };
  return SHARED;
}

// ---------- Builder: primitives, walls and the furniture library ----------
class Builder {
  constructor() {
    this.M = materials();
    this.root = new THREE.Group();
    this.walls = [];
    this.items = [];
    this.rooms = [];
    this.zMax = Z1;
  }

  // primitives
  box(w, h, d, mat, x, y, z, p = this.root) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); p.add(m); return m;
  }
  rbox(w, h, d, r, mat, x, y, z, p = this.root) {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)), mat);
    m.position.set(x, y, z); p.add(m); return m;
  }
  cyl(rt, rb, h, mat, x, y, z, p = this.root, seg = 32) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z); p.add(m); return m;
  }
  item(x, z, rot = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z); g.rotation.y = rot;
    this.root.add(g); this.items.push(g);
    return g;
  }
  room(name, dims, x, z, area) { this.rooms.push({ name, dims, pos: [x, 2.2, z], area }); }

  // structure
  base(zMax = Z1) {
    this.zMax = zMax;
    this.box(X1 - X0 + 0.5, 0.45, zMax - Z0 + 0.5, this.M.base, (X0 + X1) / 2, -0.225, (Z0 + zMax) / 2).receiveShadow = true;
  }
  floor(x1, z1, x2, z2, mat = this.M.floorWood, y = 0.005) {
    const g = new THREE.PlaneGeometry(x2 - x1, z2 - z1);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (x2 - x1)) / 6, (uv.getY(i) * (z2 - z1)) / 6);
    const m = new THREE.Mesh(g, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    this.root.add(m);
  }
  wall(x1, z1, x2, z2, h = IN_H, t = 0.18, mat = this.M.wall) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const geo = new THREE.BoxGeometry(len + t, h, t);
    geo.translate(0, h / 2, 0);
    const m = new THREE.Mesh(geo, [mat, mat, this.M.wallCap, mat, mat, mat]);
    m.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    m.userData.h = h;
    this.root.add(m); this.walls.push(m);
    return m;
  }
  // wall along x at z with gaps [[a,b],...]
  wallX(z, x1, x2, gaps = [], h = IN_H, t = 0.18) {
    let c = x1;
    for (const [a, b] of gaps) { if (a > c) this.wall(c, z, a, z, h, t); c = b; }
    if (c < x2) this.wall(c, z, x2, z, h, t);
  }
  wallZ(x, z1, z2, gaps = [], h = IN_H, t = 0.18) {
    let c = z1;
    for (const [a, b] of gaps) { if (a > c) this.wall(x, c, x, a, h, t); c = b; }
    if (c < z2) this.wall(x, c, x, z2, h, t);
  }
  // floor-to-ceiling glass along x at z; curtains optional
  glazing(a, b, z, { curtains = true, h = WALL_H } = {}) {
    const len = b - a;
    const g = new THREE.Group();
    g.position.set((a + b) / 2, 0, z);
    this.root.add(g);
    this.box(len, 0.08, 0.2, this.M.frame, 0, 0.04, 0, g);
    this.box(len, 0.08, 0.2, this.M.frame, 0, h - 0.04, 0, g);
    this.box(len, h - 0.16, 0.04, this.M.glass, 0, h / 2, 0, g).userData.noShadow = true;
    const n = Math.max(2, Math.round(len / 1.3));
    for (let i = 0; i <= n; i++) this.box(0.06, h, 0.14, this.M.frame, -len / 2 + (i * len) / n, h / 2, 0, g);
    if (curtains) {
      const side = z < 0 ? 1 : -1;
      this.box(0.35, h - 0.2, 0.18, this.M.curtain, -len / 2 + 0.3, h / 2, 0.25 * side, g);
      this.box(0.35, h - 0.2, 0.18, this.M.curtain, len / 2 - 0.3, h / 2, 0.25 * side, g);
    }
    this.walls.push(g);
  }
  // exterior shell: back wall with windows, sides, low front wall with door gap(s)
  shell(backWindows, frontGaps) {
    let c = X0;
    for (const [a, b] of backWindows) { if (a > c) this.wall(c, Z0, a, Z0, WALL_H, 0.32); c = b; }
    if (c < X1) this.wall(c, Z0, X1, Z0, WALL_H, 0.32);
    for (const w of backWindows) this.glazing(w[0], w[1], Z0);
    this.wall(X0, Z0, X0, Z1, WALL_H, 0.32);
    this.wall(X1, Z0, X1, Z1, WALL_H, 0.32);
    this.wallX(Z1, X0, X1, frontGaps, CUT_H, 0.32);
    // walk mode starts just inside the front door, looking toward the bay
    if (frontGaps.length) this.start = { x: (frontGaps[0][0] + frontGaps[0][1]) / 2, z: Z1 - 1.0, yaw: 0 };
  }

  // ---------- furniture (each faces +z in its own frame) ----------
  bed(x, z, rot, { w = 2.1, l = 2.25, lamps = true, bench = true, throwMat } = {}) {
    const { M } = this;
    const g = this.item(x, z, rot);
    this.rbox(w, 0.32, l, 0.06, M.oak, 0, 0.16, 0, g);
    this.rbox(w - 0.1, 0.28, l - 0.15, 0.1, M.linen, 0, 0.46, 0.05, g);
    this.rbox(w, 0.06, l * 0.52, 0.03, throwMat || M.sand, 0, 0.62, l * 0.2, g);
    this.rbox(w + 0.4, 1.1, 0.14, 0.06, M.cream, 0, 0.55, -l / 2, g);
    this.rbox(w * 0.36, 0.22, 0.4, 0.1, M.white, -w * 0.24, 0.72, -l / 2 + 0.35, g);
    this.rbox(w * 0.36, 0.22, 0.4, 0.1, M.white, w * 0.24, 0.72, -l / 2 + 0.35, g);
    if (lamps) {
      for (const s of [-1, 1]) {
        this.rbox(0.55, 0.5, 0.45, 0.04, M.oak, s * (w / 2 + 0.5), 0.25, -l / 2 + 0.25, g);
        this.cyl(0.08, 0.1, 0.25, M.brass, s * (w / 2 + 0.5), 0.62, -l / 2 + 0.25, g, 16);
        this.cyl(0.14, 0.18, 0.2, M.lampShade, s * (w / 2 + 0.5), 0.83, -l / 2 + 0.25, g, 20);
      }
    }
    if (bench) this.rbox(w * 0.75, 0.42, 0.5, 0.08, M.sand, 0, 0.21, l / 2 + 0.55, g);
    return g;
  }
  sofa(x, z, rot, { len = 2.6, mat } = {}) {
    const m = mat || this.M.linen;
    const g = this.item(x, z, rot);
    this.rbox(len, 0.42, 0.95, 0.12, m, 0, 0.3, 0, g);
    this.rbox(len, 0.5, 0.25, 0.1, m, 0, 0.62, -0.38, g);
    for (const s of [-1, 1]) this.rbox(0.22, 0.55, 0.95, 0.08, m, s * (len / 2 - 0.08), 0.38, 0, g);
    for (let i = 0; i < Math.round(len / 0.9); i++) this.rbox(0.45, 0.4, 0.16, 0.08, this.M.sand, -len / 2 + 0.55 + i * 0.85, 0.72, -0.22, g);
    return g;
  }
  sofaL(x, z, rot, { a = 3.2, b = 2.2, mat } = {}) {
    const m = mat || this.M.linen;
    const g = this.item(x, z, rot);
    this.rbox(a, 0.42, 0.95, 0.12, m, 0, 0.3, 0, g);
    this.rbox(a, 0.5, 0.25, 0.1, m, 0, 0.62, -0.38, g);
    this.rbox(0.95, 0.42, b, 0.12, m, a / 2 - 0.475, 0.3, b / 2 - 0.475, g);
    this.rbox(0.25, 0.5, b, 0.1, m, a / 2 - 0.1, 0.62, b / 2 - 0.475, g);
    for (let i = 0; i < 3; i++) this.rbox(0.45, 0.4, 0.16, 0.08, this.M.sage, -a / 2 + 0.6 + i * 0.85, 0.72, -0.22, g);
    return g;
  }
  sofaCurved(cx, cz, rot) { // (cx, cz) is the focal point the curve wraps around
    const { M } = this;
    const g = this.item(cx, cz, rot);
    const inner = new THREE.Group();
    inner.rotation.y = Math.PI / 2;
    g.add(inner);
    const sector = (rIn, rOut, a0, a1, h, y) => {
      const s = new THREE.Shape();
      s.absarc(0, 0, rOut, a0, a1, false);
      s.absarc(0, 0, rIn, a1, a0, true);
      const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 4, curveSegments: 40 });
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, M.linen);
      m.position.y = y;
      inner.add(m);
    };
    sector(1.75, 2.65, -0.95, 0.95, 0.3, 0.1);
    sector(2.4, 2.7, -1.0, 1.0, 0.55, 0.1);
    for (const a of [-0.5, 0, 0.5]) {
      const p = this.rbox(0.18, 0.4, 0.5, 0.08, M.sand, Math.cos(a) * 2.3, 0.72, -Math.sin(a) * 2.3, inner);
      p.rotation.y = a;
    }
    return g;
  }
  armchair(x, z, rot, mat) {
    const m = mat || this.M.cream;
    const g = this.item(x, z, rot);
    this.rbox(0.85, 0.38, 0.8, 0.14, m, 0, 0.3, 0, g);
    this.rbox(0.85, 0.5, 0.2, 0.1, m, 0, 0.6, -0.33, g);
    return g;
  }
  coffeeTable(x, z, { w = 0, d = 0, r = 0.62 } = {}) {
    const g = this.item(x, z);
    if (w) {
      this.rbox(w, 0.08, d, 0.03, this.M.marble, 0, 0.4, 0, g);
      this.rbox(w * 0.7, 0.34, d * 0.6, 0.03, this.M.walnut, 0, 0.18, 0, g);
    } else {
      this.cyl(r, r, 0.08, this.M.marble, 0, 0.38, 0, g, 48);
      this.cyl(r * 0.56, r * 0.65, 0.34, this.M.oak, 0, 0.17, 0, g, 32);
    }
    this.cyl(0.1, 0.08, 0.12, this.M.greenLight, 0.15, 0.48, 0.1, g, 16);
    return g;
  }
  rug(x, z, w, d, mat, round = false) {
    const g = this.item(x, z);
    if (round) this.cyl(w / 2, w / 2, 0.02, mat || this.M.rug, 0, 0.012, 0, g, 48);
    else this.rbox(w, 0.02, d, 0.01, mat || this.M.rug, 0, 0.012, 0, g);
    return g;
  }
  plant(x, z, s = 1) {
    const g = this.item(x, z);
    this.cyl(0.25 * s, 0.2 * s, 0.45 * s, this.M.cream, 0, 0.22 * s, 0, g, 20);
    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry((0.28 + (i % 3) * 0.05) * s, 1), this.M.green);
      leaf.position.set(Math.sin(i * 2.1) * 0.18 * s, (0.75 + i * 0.12) * s, Math.cos(i * 2.1) * 0.18 * s);
      leaf.scale.set(1, 1.3, 1);
      g.add(leaf);
    }
    return g;
  }
  tree(x, z, s = 1) { // terrace tree in a planter
    const g = this.item(x, z);
    this.rbox(1.1 * s, 0.7 * s, 1.1 * s, 0.05, this.M.stoneDark, 0, 0.35 * s, 0, g);
    this.cyl(0.08 * s, 0.12 * s, 1.6 * s, this.M.walnut, 0, 1.4 * s, 0, g, 8);
    for (let i = 0; i < 5; i++) {
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55 * s, 1), this.M.green);
      c.position.set(Math.sin(i * 1.3) * 0.35 * s, (2.3 + (i % 2) * 0.35) * s, Math.cos(i * 1.3) * 0.35 * s);
      g.add(c);
    }
    return g;
  }
  floorLamp(x, z) {
    const g = this.item(x, z);
    this.cyl(0.22, 0.22, 0.05, this.M.dark, 0, 0.03, 0, g, 20);
    this.cyl(0.02, 0.02, 2.0, this.M.brass, 0, 1.0, 0, g, 8);
    this.cyl(0.08, 0.22, 0.2, this.M.lampShade, 0, 2.0, 0, g, 20);
    return g;
  }
  chair(p, x, z, ry, mat) {
    const c = new THREE.Group();
    c.position.set(x, 0, z); c.rotation.y = ry; p.add(c);
    this.rbox(0.5, 0.08, 0.5, 0.04, mat || this.M.sand, 0, 0.46, 0, c);
    this.rbox(0.48, 0.42, 0.07, 0.03, mat || this.M.sand, 0, 0.72, -0.24, c);
    for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) this.box(0.04, 0.44, 0.04, this.M.oakDark, lx, 0.22, lz, c);
  }
  diningTable(x, z, rot, { len = 2.9, seats = 8, mat, chairMat, pendant = true } = {}) {
    const { M } = this;
    const g = this.item(x, z, rot);
    this.rbox(len, 0.07, 1.15, 0.03, mat || M.oak, 0, 0.76, 0, g);
    this.rbox(0.12, 0.72, 0.9, 0.03, M.oakDark, -len / 2 + 0.5, 0.36, 0, g);
    this.rbox(0.12, 0.72, 0.9, 0.03, M.oakDark, len / 2 - 0.5, 0.36, 0, g);
    this.rbox(0.7, 0.08, 0.18, 0.04, M.greenLight, 0, 0.83, 0, g);
    const perSide = Math.floor((seats - 2) / 2);
    for (let i = 0; i < perSide; i++) {
      const cx = -len / 2 + ((i + 0.5) * len) / perSide;
      this.chair(g, cx, -0.85, 0, chairMat);
      this.chair(g, cx, 0.85, Math.PI, chairMat);
    }
    this.chair(g, -len / 2 - 0.35, 0, Math.PI / 2, chairMat);
    this.chair(g, len / 2 + 0.35, 0, -Math.PI / 2, chairMat);
    if (pendant) {
      this.cyl(0.008, 0.008, 1.0, M.dark, 0, 2.3, 0, g, 6);
      this.rbox(len * 0.55, 0.08, 0.12, 0.04, M.lampShade, 0, 1.8, 0, g);
    }
    return g;
  }
  roundDining(x, z, seats = 6) {
    const { M } = this;
    const g = this.item(x, z);
    this.cyl(0.85, 0.85, 0.07, M.walnut, 0, 0.76, 0, g, 48);
    this.cyl(0.18, 0.4, 0.72, M.walnut, 0, 0.36, 0, g, 24);
    for (let i = 0; i < seats; i++) {
      const a = (i / seats) * Math.PI * 2;
      this.chair(g, Math.sin(a) * 1.25, Math.cos(a) * 1.25, a + Math.PI, M.cognac);
    }
    // chandelier
    this.cyl(0.008, 0.008, 0.8, M.dark, 0, 2.4, 0, g, 6);
    this.cyl(0.5, 0.5, 0.04, M.brass, 0, 2.0, 0, g, 32);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.cyl(0.05, 0.05, 0.12, M.lampShade, Math.sin(a) * 0.5, 1.94, Math.cos(a) * 0.5, g, 8);
    }
    return g;
  }
  kitchenRun(x, z, rot, { len = 4.6, tall = true, sink = false, cooktop = true } = {}) {
    const { M } = this;
    const g = this.item(x, z, rot);
    const baseLen = tall ? len - 1.7 : len;
    const bx = tall ? -0.85 : 0;
    this.rbox(baseLen, 0.88, 0.65, 0.02, M.oak, bx, 0.44, 0, g);
    this.rbox(baseLen + 0.02, 0.05, 0.68, 0.01, M.marble, bx, 0.9, 0, g);
    if (tall) {
      this.rbox(1.7, 2.6, 0.68, 0.02, M.oak, len / 2 - 0.85, 1.3, 0, g);
      this.box(0.62, 0.55, 0.02, M.black, len / 2 - 0.85, 1.25, 0.35, g);
      this.box(0.62, 0.55, 0.02, M.black, len / 2 - 0.85, 1.85, 0.35, g);
      this.rbox(baseLen, 0.8, 0.4, 0.02, M.oak, bx, 2.0, -0.12, g);
      this.box(baseLen - 0.2, 0.04, 0.3, M.lampShade, bx, 1.58, 0.05, g);
    }
    if (cooktop) this.box(0.8, 0.02, 0.5, M.black, bx - baseLen * 0.15, 0.94, 0.05, g);
    if (sink) {
      this.box(0.6, 0.02, 0.4, M.dark, bx + baseLen * 0.2, 0.93, 0.05, g);
      this.cyl(0.025, 0.025, 0.35, M.brass, bx + baseLen * 0.2, 1.1, -0.2, g, 8);
    }
    return g;
  }
  island(x, z, rot, { len = 3.2, stools = 3 } = {}) {
    const { M } = this;
    const g = this.item(x, z, rot);
    this.rbox(len, 0.9, 1.1, 0.02, M.oak, 0, 0.45, 0, g);
    this.rbox(len + 0.2, 0.07, 1.25, 0.02, M.marble, 0, 0.93, 0, g);
    this.cyl(0.18, 0.12, 0.08, M.greenLight, len * 0.2, 1.0, 0, g, 24);
    for (let i = 0; i < stools; i++) {
      const sx = -len / 2 + ((i + 0.5) * len) / stools;
      this.cyl(0.2, 0.2, 0.08, M.sand, sx, 0.7, 0.95, g, 20);
      this.cyl(0.03, 0.03, 0.68, M.brass, sx, 0.34, 0.95, g, 8);
    }
    return g;
  }
  wardrobe(x, z, rot, len = 4.9) {
    const { M } = this;
    const g = this.item(x, z, rot);
    this.rbox(len, 2.4, 0.6, 0.02, M.oak, 0, 1.2, -0.06, g);
    this.box(len - 0.2, 2.2, 0.5, M.oakDark, 0, 1.2, 0, g);
    this.box(len - 0.2, 0.04, 0.52, M.oak, 0, 1.95, 0, g);
    this.box(len - 0.2, 0.04, 0.52, M.oak, 0, 0.55, 0, g);
    const n = Math.floor((len - 0.4) / 0.2);
    for (let i = 0; i < n; i++) {
      const hgt = 0.7 + ((i * 37) % 5) * 0.08;
      this.box(0.05, hgt, 0.42, M.clothes[(i * 7 + (i % 3)) % M.clothes.length], -len / 2 + 0.3 + i * 0.2, 1.9 - hgt / 2, 0.06, g);
    }
    for (let i = 0; i < Math.floor(len / 0.6); i++) this.box(0.22, 0.12, 0.3, M.clothes[i % 6], -len / 2 + 0.4 + i * 0.6, 0.65, 0.08, g);
    return g;
  }
  closetIsland(x, z, rot, len = 1.8) {
    const g = this.item(x, z, rot);
    this.rbox(len, 0.9, 1.0, 0.03, this.M.oak, 0, 0.45, 0, g);
    this.rbox(len + 0.04, 0.04, 1.04, 0.01, this.M.marble, 0, 0.92, 0, g);
    return g;
  }
  tub(x, z, rot, freestanding = false) {
    const { M } = this;
    const g = this.item(x, z, rot);
    if (freestanding) {
      this.rbox(1.8, 0.6, 0.9, 0.42, M.white, 0, 0.3, 0, g);
      this.rbox(1.5, 0.1, 0.6, 0.28, M.marble, 0, 0.58, 0, g);
      this.cyl(0.03, 0.03, 0.95, M.brass, -1.05, 0.48, 0, g, 8);
    } else {
      this.rbox(1.9, 0.6, 0.95, 0.25, M.white, 0, 0.3, 0, g);
      this.rbox(1.6, 0.1, 0.65, 0.2, M.marble, 0, 0.58, 0, g);
      this.cyl(0.03, 0.03, 0.5, M.brass, -0.8, 0.85, -0.35, g, 8);
    }
    return g;
  }
  vanity(x, z, rot, len = 2.4, sinks = 2, mirror = true) {
    const { M } = this;
    const g = this.item(x, z, rot);
    this.rbox(len, 0.55, 0.55, 0.03, M.oak, 0, 0.55, 0, g);
    this.rbox(len + 0.05, 0.06, 0.6, 0.02, M.marble, 0, 0.85, 0, g);
    for (let i = 0; i < sinks; i++) {
      const sx = sinks === 1 ? 0 : -len / 4 + (i * len) / 2;
      this.rbox(0.45, 0.08, 0.32, 0.04, M.white, sx, 0.9, 0, g);
      if (mirror) this.cyl(0.32, 0.32, 0.03, M.brass, sx, 1.55, -0.24, g, 32).rotation.x = Math.PI / 2;
    }
    return g;
  }
  shower(x, z, rot, w = 1.6, d = 1.6) {
    const { M } = this;
    const g = this.item(x, z, rot);
    this.box(w, 0.05, d, M.marble, 0, 0.03, 0, g);
    this.box(0.03, 2.0, d, M.glass, -w / 2, 1.0, 0, g).userData.noShadow = true;
    this.box(w * 0.6, 2.0, 0.03, M.glass, -w * 0.2, 1.0, d / 2, g).userData.noShadow = true;
    this.cyl(0.12, 0.12, 0.02, M.brass, w * 0.25, 2.1, -d * 0.25, g, 16);
    return g;
  }
  wc(x, z, rot) {
    const g = this.item(x, z, rot);
    this.rbox(0.38, 0.4, 0.55, 0.15, this.M.white, 0, 0.2, 0.05, g);
    this.rbox(0.4, 0.4, 0.16, 0.05, this.M.white, 0, 0.6, -0.2, g);
    return g;
  }
  mediaWall(x, z, rot, len = 3.4) {
    const { M } = this;
    const g = this.item(x, z, rot);
    this.rbox(len, 2.4, 0.28, 0.02, M.oak, 0, 1.2, -0.05, g);
    this.box(1.7, 0.95, 0.06, M.screen, 0, 1.45, 0.12, g);
    this.rbox(len - 0.2, 0.35, 0.5, 0.03, M.oakDark, 0, 0.18, 0.18, g);
    for (let i = 0; i < 4; i++) {
      for (const s of [-1, 1]) {
        this.box(0.5, 0.03, 0.25, M.oakDark, s * (len / 2 - 0.4), 0.7 + i * 0.5, 0.1, g);
        this.box(0.06, 0.22, 0.2, M.books[(i + (s > 0 ? 2 : 0)) % 6], s * (len / 2 - 0.4) + 0.1, 0.82 + i * 0.5, 0.1, g);
      }
    }
    return g;
  }
  fireplace(x, z, rot, len = 2.6) {
    const { M } = this;
    const g = this.item(x, z, rot);
    this.rbox(len, 2.4, 0.4, 0.02, M.stoneDark, 0, 1.2, -0.05, g);
    this.box(len * 0.6, 0.45, 0.06, M.black, 0, 0.75, 0.16, g);
    this.box(len * 0.5, 0.12, 0.05, M.fire, 0, 0.62, 0.17, g);
    this.rbox(len + 0.2, 0.08, 0.5, 0.02, M.marble, 0, 0.45, 0.1, g);
    this.box(0.9, 0.7, 0.04, M.art[0], 0, 1.75, 0.17, g);
    return g;
  }
  bookshelf(x, z, rot, len = 3, h = 2.4) {
    const { M } = this;
    const g = this.item(x, z, rot);
    this.rbox(len, h, 0.38, 0.01, M.walnut, 0, h / 2, 0, g);
    const rows = Math.floor(h / 0.42);
    for (let r = 0; r < rows; r++) {
      let bx = -len / 2 + 0.1;
      let k = r * 7;
      while (bx < len / 2 - 0.2) {
        const bw = 0.05 + ((k * 13) % 5) * 0.02;
        const bh = 0.24 + ((k * 7) % 4) * 0.03;
        if ((k % 9) !== 4) this.box(bw, bh, 0.26, M.books[k % 6], bx + bw / 2, 0.12 + r * 0.42 + bh / 2, 0.1, g);
        bx += bw + 0.01; k++;
      }
    }
    return g;
  }
  desk(x, z, rot, len = 1.4) {
    const { M } = this;
    const g = this.item(x, z, rot);
    this.rbox(len, 0.05, 0.65, 0.02, M.walnut, 0, 0.75, 0, g);
    this.box(0.04, 0.72, 0.6, M.dark, -len / 2 + 0.05, 0.36, 0, g);
    this.box(0.04, 0.72, 0.6, M.dark, len / 2 - 0.05, 0.36, 0, g);
    this.box(0.5, 0.32, 0.03, M.screen, 0, 1.0, -0.2, g);
    this.chair(g, 0, 0.6, Math.PI, M.cognac);
    return g;
  }
  console(x, z, rot, len = 1.8, art = true) {
    const { M } = this;
    const g = this.item(x, z, rot);
    this.rbox(len, 0.75, 0.38, 0.02, M.oakDark, 0, 0.38, 0, g);
    this.cyl(0.14, 0.12, 0.35, M.cream, len * 0.3, 0.92, 0, g, 16);
    if (art) this.box(len * 0.6, 0.8, 0.03, M.art[1], 0, 1.65, -0.17, g);
    return g;
  }
  art(x, z, rot, w = 1.4, h = 1.0, k = 0) {
    const g = this.item(x, z, rot);
    this.box(w + 0.08, h + 0.08, 0.04, this.M.brass, 0, 1.55, 0, g);
    this.box(w, h, 0.05, this.M.art[k % 4], 0, 1.55, 0.01, g);
    return g;
  }
  sculpture(x, z) {
    const g = this.item(x, z);
    this.rbox(0.5, 1.0, 0.5, 0.02, this.M.white, 0, 0.5, 0, g);
    const t = new THREE.Mesh(new THREE.TorusKnotGeometry(0.18, 0.06, 80, 10), this.M.brass);
    t.position.y = 1.3; g.add(t);
    return g;
  }
  door(x, z, rot) {
    const g = this.item(x, z, rot);
    this.rbox(1.1, 2.4, 0.08, 0.02, this.M.walnut, 0.55, 1.2, 0, g);
    this.box(0.03, 0.5, 0.05, this.M.brass, 0.95, 1.1, -0.07, g);
    return g;
  }
  laundry(x, z, rot) {
    const { M } = this;
    const g = this.item(x, z, rot);
    for (const s of [-0.38, 0.38]) {
      this.rbox(0.65, 0.85, 0.6, 0.04, M.white, s, 0.43, 0, g);
      this.cyl(0.21, 0.21, 0.03, M.dark, s, 0.45, 0.31, g, 24).rotation.x = Math.PI / 2;
    }
    this.box(1.6, 0.04, 0.4, M.oak, 0, 1.4, -0.05, g);
    return g;
  }
  piano(x, z, rot) {
    const { M } = this;
    const g = this.item(x, z, rot);
    const s = new THREE.Shape();
    s.moveTo(-0.75, 0); s.lineTo(0.75, 0); s.lineTo(0.75, 0.8);
    s.bezierCurveTo(0.75, 1.6, 0.2, 1.3, 0.0, 1.9);
    s.bezierCurveTo(-0.3, 2.1, -0.75, 1.7, -0.75, 1.2); s.lineTo(-0.75, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.32, bevelEnabled: false });
    geo.rotateX(Math.PI / 2);
    const body = new THREE.Mesh(geo, M.lacquer);
    body.position.set(0, 1.0, -0.2); g.add(body);
    this.box(1.5, 0.08, 0.2, M.white, 0, 0.72, -0.25, g);
    for (const [lx, lz] of [[-0.65, -0.1], [0.65, -0.1], [-0.2, 1.4]]) this.cyl(0.05, 0.05, 0.7, M.lacquer, lx, 0.35, lz, g, 8);
    this.rbox(0.8, 0.45, 0.35, 0.04, M.lacquer, 0, 0.23, -0.75, g);
    return g;
  }
  // outdoor
  pool(x, z, w, d) {
    const { M } = this;
    const g = this.item(x, z);
    this.rbox(w + 0.5, 0.3, d + 0.5, 0.05, M.marble, 0, 0.15, 0, g);
    this.box(w, 0.04, d, M.water, 0, 0.31, 0, g);
    return g;
  }
  lounger(x, z, rot) {
    const g = this.item(x, z, rot);
    this.rbox(0.75, 0.25, 1.9, 0.06, this.M.walnut, 0, 0.25, 0, g);
    this.rbox(0.7, 0.1, 1.3, 0.05, this.M.white, 0, 0.42, 0.25, g);
    const back = this.rbox(0.7, 0.1, 0.7, 0.05, this.M.white, 0, 0.62, -0.6, g);
    back.rotation.x = 0.7;
    return g;
  }
  umbrella(x, z) {
    const g = this.item(x, z);
    this.cyl(0.03, 0.03, 2.4, this.M.walnut, 0, 1.2, 0, g, 8);
    this.cyl(0.02, 1.3, 0.35, this.M.linen, 0, 2.4, 0, g, 16);
    return g;
  }
  hotTub(x, z) {
    const g = this.item(x, z);
    this.cyl(1.1, 1.1, 0.7, this.M.walnut, 0, 0.35, 0, g, 40);
    this.cyl(0.95, 0.95, 0.04, this.M.water, 0, 0.66, 0, g, 40);
    return g;
  }
  railing(x1, x2, z) { // glass balustrade along x
    const g = new THREE.Group();
    g.position.set((x1 + x2) / 2, 0, z);
    this.root.add(g);
    this.box(x2 - x1, 1.05, 0.04, this.M.glass, 0, 0.55, 0, g).userData.noShadow = true;
    this.box(x2 - x1, 0.05, 0.08, this.M.frame, 0, 1.1, 0, g);
    this.walls.push(g);
  }
  railingZ(x, z1, z2) {
    const g = new THREE.Group();
    g.position.set(x, 0, (z1 + z2) / 2);
    this.root.add(g);
    this.box(0.04, 1.05, z2 - z1, this.M.glass, 0, 0.55, 0, g).userData.noShadow = true;
    this.box(0.08, 0.05, z2 - z1, this.M.frame, 0, 1.1, 0, g);
    this.walls.push(g);
  }

  finish() {
    this.root.traverse((o) => {
      if (o.isMesh) {
        const glassy = o.material === this.M.glass || o.userData.noShadow;
        o.castShadow = !glassy;
        o.receiveShadow = true;
      }
    });
    // ceiling, only shown in walk mode
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(X1 - X0, Z1 - Z0),
      new THREE.MeshStandardMaterial({ color: 0xf4f1ea, emissive: 0x5e5a54, roughness: 0.95 }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set((X0 + X1) / 2, WALL_H, (Z0 + Z1) / 2);
    ceiling.visible = false;
    ceiling.receiveShadow = true;
    this.root.add(ceiling);
    this.root.userData = {
      walls: this.walls, items: this.items, rooms: this.rooms, ceiling,
      center: new THREE.Vector3((X0 + X1) / 2, 0, (Z0 + this.zMax) / 2),
      bounds: { x0: X0, x1: X1, z0: Z0, z1: this.zMax },
      start: this.start || { x: (X0 + X1) / 2, z: 0, yaw: 0 },
      wallH: WALL_H,
    };
    return this.root;
  }
}

// ---------- Layouts ----------
const H = Math.PI / 2;

// Residence A — primary suite west, open salon centre, guest suite east.
function layoutA(b) {
  const { M } = b;
  b.base();
  b.floor(X0, Z0, X1, Z1);
  b.floor(-9.5, 0.6, -4, Z1, M.floorStone);
  b.floor(10.8, 0.8, X1, Z1, M.floorStone);
  b.floor(0, 3.2, 2.5, Z1, M.floorStone);
  b.floor(6, 3.4, 8.2, Z1, M.floorStone);
  b.shell([[-12.4, -9.8], [-3.6, 5.8], [11.4, 14.4]], [[-2.7, -1.5]]);
  b.wallZ(-4, Z0, Z1, [[-1.6, -0.6]]);
  b.wall(X0, 0, -11.4, 0);
  b.wallX(0.6, -9.5, -4, [[-6.1, -5.2]]);
  b.wall(-9.5, 0.6, -9.5, Z1);
  b.wall(-4, 2.6, -2.9, 2.6, 2.2);
  b.wallZ(0, 3.2, Z1); b.wallX(3.2, 0, 2.5, [[0.7, 1.7]]); b.wallZ(2.5, 3.2, Z1);
  b.wallZ(6, 3.4, Z1); b.wallX(3.4, 6, 8.2, [[6.4, 7.3]]); b.wallZ(8.2, 3.4, Z1);
  b.wallZ(10.8, Z0, Z1, [[-0.7, 0.3], [2.2, 3.0]]);
  b.wallX(0.8, 10.8, X1, [[12.2, 13.1]]);

  b.bed(-7, -4.15, 0);
  b.armchair(-11.3, -3.8, 0.5);
  b.wardrobe(-12.55, 2.8, H, 4.9);
  b.closetIsland(-10.7, 2.9, H, 1.8);
  b.tub(-7.4, 4.65, 0);
  b.vanity(-7.4, 1.0, 0, 2.4, 2);
  b.shower(-5.0, 4.4, 0, 1.6, 1.7);
  b.wc(-4.45, 2.3, -H);
  b.mediaWall(-3.78, -3.4, H, 3.4);
  b.rug(-1.5, -2.9, 4.4, 3.6);
  b.sofaCurved(-2.6, -2.9, -H);
  b.coffeeTable(-1.75, -2.9);
  b.armchair(-1.4, -0.6, Math.PI * 0.85);
  b.plant(-3.3, -5.0);
  b.floorLamp(-0.2, -4.6);
  b.diningTable(3.1, -2.6, 0, { len: 2.9, seats: 8 });
  b.kitchenRun(8.4, -5.0, 0, { len: 4.6, tall: true });
  b.island(8.0, -2.2, 0, { len: 3.2, stools: 3 });
  b.kitchenRun(10.35, -2.6, -H, { len: 3.2, tall: false, sink: true, cooktop: false });
  b.bed(13.75, -3.0, -H, { w: 1.7, l: 2.1, bench: false });
  b.desk(11.4, -0.2, H, 1.3);
  b.wardrobe(14.6, 0.0, -H, 1.4);
  b.vanity(14.6, 2.0, -H, 1.4, 1);
  b.shower(13.9, 4.6, 0, 1.9, 1.5);
  b.wc(11.4, 4.95, Math.PI);
  b.console(-3.6, 4.6, H, 1.4, false);
  b.door(-2.7, 5.5, -0.5);
  b.laundry(1.25, 5.0, Math.PI);
  b.vanity(7.1, 5.05, Math.PI, 1.0, 1, false);
  b.console(4.2, 5.15, Math.PI, 1.8, false);

  b.room('Primary Suite', '19′4″ × 18′0″', -8.6, -2.6);
  b.room('Dressing Room', '11′6″ × 15′9″', -11.2, 3.0);
  b.room('Primary Bath', '18′0″ × 15′9″', -6.8, 3.2);
  b.room('Living Salon', '24′8″ × 21′2″', -1.2, -2.4);
  b.room('Dining', '14′2″ × 12′6″', 3.0, -2.6);
  b.room('Kitchen', '16′0″ × 13′4″', 8.2, -2.8);
  b.room('Guest Suite', '13′8″ × 20′6″', 12.9, -2.4);
  b.room('Foyer', '12′10″ × 9′10″', -2.0, 3.8);
}

// Residence B — 2 bed + den. Kitchen west, living faces the bay, primary suite east.
function layoutB(b) {
  const { M } = b;
  b.base();
  b.floor(X0, Z0, X1, Z1);
  b.floor(X0, 0.6, -9.6, Z1, M.floorStone);
  b.floor(10.8, 0.8, X1, Z1, M.floorStone);
  b.floor(2.8, 3.4, 6.4, Z1, M.floorStone);
  b.shell([[-12.2, -8.6], [-3.4, 10.0], [11.2, 14.4]], [[1.0, 2.1]]);
  // guest suite + bath
  b.wallZ(-7.5, Z0, 0.6);
  b.wallX(0.6, X0, -7.5, [[-9.0, -8.2]]);
  b.wallZ(-9.6, 0.6, Z1, [[2.8, 3.6]]);
  // den (opens to living)
  b.wallZ(-4.2, 2.6, Z1);
  // primary suite
  b.wallZ(10.8, Z0, Z1, [[-1.2, -0.3], [2.0, 2.8]]);
  b.wallX(0.8, 10.8, X1, [[12.0, 12.9]]);
  // laundry + walk-in
  b.wallZ(2.8, 3.4, Z1);
  b.wallX(3.4, 2.8, 10.8, [[3.6, 4.4], [8.0, 8.8]]);
  b.wallZ(6.4, 3.4, Z1);

  b.bed(-10.2, -4.1, 0, { w: 1.8, l: 2.1, bench: false, throwMat: M.sage });
  b.armchair(-8.3, -1.0, -2.4, M.sage);
  b.vanity(-11.3, 5.1, Math.PI, 1.6, 1, false);
  b.shower(-11.9, 1.6, 0, 1.6, 1.4);
  b.wc(-9.95, 4.4, -H);
  b.desk(-9.0, 1.6, H, 1.3);
  b.bookshelf(-4.45, 4.0, -H, 2.6);
  b.sofa(-6.6, 4.85, Math.PI, { len: 2.2, mat: M.navy });
  b.rug(-6.6, 3.2, 3.0, 2.2, M.rugDark);
  b.kitchenRun(-7.15, -2.8, H, { len: 4.4, tall: true, cooktop: false });
  b.kitchenRun(-5.4, -5.0, 0, { len: 3.4, tall: false, sink: true });
  b.island(-4.4, -2.8, H, { len: 2.8, stools: 3 });
  b.diningTable(0.6, -2.9, 0, { len: 2.4, seats: 6, mat: M.walnut, chairMat: M.cream });
  b.rug(6.8, -2.6, 5.2, 4.2);
  b.sofaL(6.8, -0.6, Math.PI, { a: 3.6, b: 2.0, mat: M.cream });
  b.coffeeTable(6.8, -2.8, { w: 1.6, d: 0.9 });
  b.armchair(4.2, -3.9, H + 0.3, M.cognac);
  b.armchair(9.4, -3.9, -H - 0.3, M.cognac);
  b.plant(9.9, -5.0, 1.1);
  b.floorLamp(3.9, -1.2);
  b.bed(13.75, -3.2, -H, { w: 2.0, l: 2.2, bench: false });
  b.armchair(11.6, -4.6, 0.4);
  b.tub(13.6, 4.75, 0, true);
  b.vanity(14.6, 2.4, -H, 1.8, 2);
  b.wc(11.35, 4.95, Math.PI);
  b.console(-0.2, 5.15, Math.PI, 1.4, false);
  b.door(1.0, 5.5, -0.45);
  b.laundry(4.1, 5.05, Math.PI);
  b.wardrobe(8.6, 5.15, Math.PI, 4.0);
  b.wardrobe(7.4, 3.75, 0, 1.4);

  b.room('Guest Suite', '14′2″ × 19′8″', -10.2, -2.6);
  b.room('Guest Bath', '11′0″ × 15′9″', -11.4, 3.4);
  b.room('Den', '17′8″ × 15′9″', -6.8, 2.2);
  b.room('Kitchen', '15′4″ × 14′0″', -5.2, -3.4);
  b.room('Dining', '12′6″ × 13′0″', 0.6, -2.9);
  b.room('Living Room', '23′6″ × 20′0″', 6.8, -2.4);
  b.room('Primary Suite', '13′10″ × 20′4″', 13.0, -2.4);
  b.room('Primary Bath', '13′10″ × 15′5″', 13.0, 3.0);
}

// Residence C — 2 bed + library. Formal salon, round dining, front gallery.
function layoutC(b) {
  const { M } = b;
  b.base();
  b.floor(X0, Z0, X1, Z1);
  b.floor(11.8, 0.8, X1, Z1, M.floorStone);
  b.floor(-6.2, 2.2, -3.2, Z1, M.floorStone);
  b.floor(-3.2, 2.2, 9.0, Z1, M.floorStone);
  b.shell([[-12.4, -9.0], [-7.2, 8.6], [10.6, 14.2]], [[3.0, 4.1]]);
  // library: glass partition to the salon
  b.wallX(0.8, X0, -7.8);
  {
    const g = new THREE.Group();
    g.position.set(-7.8, 0, -2.35);
    g.rotation.y = H;
    b.root.add(g);
    b.box(6.3, IN_H, 0.04, M.glass, 0, IN_H / 2, 0, g).userData.noShadow = true;
    for (let i = 0; i <= 4; i++) b.box(0.05, IN_H, 0.1, M.frame, -3.15 + i * 1.575, IN_H / 2, 0, g);
    b.walls.push(g);
  }
  b.wall(-7.8, -4.3, -7.8, -1.3, IN_H, 0.3);
  // primary suite, closet, bath
  b.wallZ(10.2, Z0, 0.8);
  b.wallX(0.8, 9.0, X1, [[11.0, 11.8]]);
  b.wallZ(9.0, 1.6, Z1);
  b.wallZ(11.8, 0.8, Z1, [[3.4, 4.2]]);
  // guest suite + bath
  b.wallX(0.8, -7.8, -6.2);
  b.wallZ(-6.2, 0.8, Z1, [[1.0, 1.8]]);
  b.wallX(2.2, -6.2, -3.2, [[-4.4, -3.6]]);
  b.wallZ(-3.2, 2.2, Z1);
  // powder
  b.wallX(3.4, 6.6, 9.0, [[7.0, 7.8]]);
  b.wallZ(6.6, 3.4, Z1);

  b.bookshelf(-12.6, -2.4, H, 5.6);
  b.bookshelf(-10.4, 0.55, Math.PI, 4.4);
  b.rug(-10.3, -2.6, 3.6, 0, M.rugDark, true);
  b.armchair(-11.0, -3.6, 0.7, M.cognac);
  b.armchair(-9.4, -1.5, Math.PI - 0.5, M.cognac);
  b.coffeeTable(-10.2, -2.6, { r: 0.45 });
  b.floorLamp(-8.4, -4.8);
  b.fireplace(-7.55, -2.8, H, 2.6);
  b.rug(-4.4, -2.8, 4.4, 4.4);
  b.sofa(-4.4, -4.65, 0, { len: 3.0 });
  b.sofa(-4.4, -0.9, Math.PI, { len: 3.0 });
  b.coffeeTable(-4.4, -2.8, { w: 1.6, d: 0.9 });
  b.armchair(-2.0, -2.8, -H, M.sage);
  b.piano(-0.3, -4.4, 0.35);
  b.roundDining(3.6, -2.6, 6);
  b.kitchenRun(9.85, -2.8, -H, { len: 4.6, tall: true, sink: true });
  b.island(7.6, -2.6, -H, { len: 2.6, stools: 2 });
  b.plant(5.8, -5.0);
  b.bed(13.75, -2.6, -H, { w: 2.0, l: 2.2, bench: false });
  b.armchair(11.0, -4.5, 0.5);
  b.wardrobe(11.5, 3.2, -H, 3.6);
  b.wardrobe(9.3, 3.6, H, 3.0);
  b.tub(13.5, 3.2, H, true);
  b.vanity(14.65, 1.9, -H, 1.6, 2);
  b.wc(12.3, 5.0, Math.PI);
  b.bed(-9.6, 4.25, Math.PI, { w: 1.8, l: 2.1, bench: false });
  b.desk(-7.0, 2.2, -H, 1.1);
  b.vanity(-4.7, 5.15, Math.PI, 1.2, 1, false);
  b.shower(-5.4, 3.1, 0, 1.5, 1.4);
  b.wc(-3.6, 4.9, -H);
  b.sculpture(-1.6, 4.6);
  b.sculpture(1.4, 4.6);
  b.sculpture(5.8, 4.6);
  b.rug(2.4, 3.8, 9.0, 1.6, M.rugDark);
  b.console(2.2, 2.5, 0, 1.6, false);
  b.door(3.0, 5.5, -0.45);
  b.vanity(7.8, 5.15, Math.PI, 0.9, 1, false);

  b.room('Library', '17′0″ × 20′8″', -10.4, -2.6);
  b.room('Formal Salon', '22′4″ × 20′8″', -4.4, -2.6);
  b.room('Dining', '14′9″ × 14′0″', 3.6, -2.6);
  b.room('Kitchen', '13′9″ × 18′0″', 8.6, -3.4);
  b.room('Primary Suite', '15′9″ × 20′8″', 12.8, -2.4);
  b.room('Primary Bath', '10′6″ × 15′5″', 13.4, 3.4);
  b.room('Guest Suite', '17′8″ × 15′5″', -9.8, 2.6);
  b.room('Gallery', '40′0″ × 10′10″', 2.2, 3.6);
}

// Penthouse — grand salon, 10-seat dining, three bedrooms and a sky terrace with pool.
function layoutPH(b) {
  const { M } = b;
  const ZT = 8.8; // terrace edge
  b.base(ZT);
  b.floor(X0, Z0, X1, Z1);
  b.floor(X0, Z1, X1, ZT, M.floorTeak);
  b.floor(X0, 0.4, -7.6, Z1, M.floorStone);
  // shell: back windows; front = low walls at the bedrooms, glass to the terrace in between
  let c = X0;
  const back = [[-12.4, -8.4], [-3.6, 10.2], [11.0, 14.4]];
  for (const [a, e] of back) { if (a > c) b.wall(c, Z0, a, Z0, WALL_H, 0.32); c = e; }
  b.wall(c, Z0, X1, Z0, WALL_H, 0.32);
  for (const w of back) b.glazing(w[0], w[1], Z0);
  b.wall(X0, Z0, X0, Z1, WALL_H, 0.32);
  b.wall(X1, Z0, X1, Z1, WALL_H, 0.32);
  b.wall(X0, Z1, -4, Z1, CUT_H, 0.32);
  b.wall(8.0, Z1, X1, Z1, CUT_H, 0.32);
  b.glazing(-4, 0.4, Z1, { curtains: false });
  b.glazing(1.6, 8.0, Z1, { curtains: false }); // open slider to the terrace
  b.start = { x: 1.0, z: 3.2, yaw: 0 };
  b.railing(X0, X1, ZT);
  b.railingZ(X0, Z1, ZT);
  b.railingZ(X1, Z1, ZT);
  // primary wing
  b.wallZ(-4, Z0, Z1, [[-1.6, -0.6]]);
  b.wallX(0.4, X0, -4, [[-6.2, -5.4]]);
  b.wallZ(-7.6, 0.4, Z1, [[2.2, 3.0]]);
  // bedrooms 2 + 3
  b.wallZ(8.0, 1.2, Z1);
  b.wallX(1.2, 8.0, X1, [[9.2, 10.0], [12.4, 13.2]]);
  b.wallZ(11.5, 1.2, Z1);

  b.bed(-8.0, -4.05, 0, { w: 2.3, l: 2.3 });
  b.sofa(-12.3, -2.0, H, { len: 2.0, mat: M.sage });
  b.floorLamp(-12.4, -0.4);
  b.tub(-10.3, 4.7, 0, true);
  b.vanity(-10.3, 0.85, 0, 2.8, 2);
  b.shower(-8.5, 3.6, 0, 1.6, 1.6);
  b.wc(-12.55, 2.4, H);
  b.wardrobe(-5.85, 0.75, 0, 3.2);
  b.wardrobe(-4.4, 3.3, -H, 3.6);
  b.closetIsland(-6.2, 3.4, H, 1.6);
  b.fireplace(-3.75, -3.2, H, 3.0);
  b.rug(-1.0, -2.9, 5.0, 4.6);
  b.sofa(-1.0, -0.75, Math.PI, { len: 3.4 });
  b.sofa(-1.0, -5.0, 0, { len: 3.4 });
  b.coffeeTable(-1.0, -2.9, { w: 2.0, d: 1.1 });
  b.armchair(1.7, -2.2, -H - 0.3, M.cognac);
  b.armchair(1.7, -3.7, -H + 0.3, M.cognac);
  b.piano(-1.6, 2.6, Math.PI - 0.4);
  b.diningTable(6.6, -2.8, 0, { len: 3.8, seats: 10, mat: M.walnut, chairMat: M.cream });
  b.kitchenRun(14.65, -2.6, -H, { len: 5.2, tall: true, sink: true });
  b.island(12.0, -2.6, -H, { len: 3.2, stools: 3 });
  b.plant(10.6, -5.0, 1.2);
  b.bed(13.3, 4.25, Math.PI, { w: 1.8, l: 2.1, bench: false });
  b.bed(9.75, 4.25, Math.PI, { w: 1.6, l: 2.0, bench: false, lamps: false, throwMat: M.sage });
  // terrace
  b.pool(-0.5, 7.15, 9.0, 2.2);
  for (let i = 0; i < 4; i++) b.lounger(-11.6 + i * 1.3, 7.1, 0);
  b.umbrella(-6.4, 6.4);
  b.hotTub(6.0, 7.1);
  b.diningTable(11.3, 7.1, 0, { len: 2.2, seats: 6, mat: M.walnut, chairMat: M.white, pendant: false });
  b.umbrella(11.3, 7.1);
  b.tree(-12.4, 8.1, 0.9);
  b.tree(14.3, 8.1, 0.9);
  b.tree(8.4, 8.1, 0.7);

  b.room('Primary Suite', '29′6″ × 19′4″', -8.5, -2.6);
  b.room('Primary Bath', '17′9″ × 16′9″', -10.3, 2.6);
  b.room('Dressing Room', '11′10″ × 16′9″', -5.8, 2.4);
  b.room('Grand Salon', '26′3″ × 21′0″', -1.0, -2.6);
  b.room('Dining', '18′0″ × 14′6″', 6.6, -2.8);
  b.room('Kitchen', '17′9″ × 19′8″', 12.6, -3.4);
  b.room('Bedroom 2', '11′6″ × 14′1″', 13.3, 3.0);
  b.room('Bedroom 3', '11′6″ × 14′1″', 9.75, 3.0);
  b.room('Sky Terrace', '92′0″ × 10′6″', 2.0, 7.2, { z0: Z1 });
}

const LAYOUTS = { A: layoutA, B: layoutB, C: layoutC, PH: layoutPH };

export function buildApartment(type = 'A') {
  const b = new Builder();
  (LAYOUTS[type] || layoutA)(b);
  const root = b.finish();
  root.name = `apartment-${type}`;
  return root;
}

// Play the "build-in" animation: walls rise, furniture drops in.
export function animateBuild(gsap, model, delay = 0) {
  const { walls, items } = model.userData;
  gsap.killTweensOf(walls.map((w) => w.scale));
  walls.forEach((w) => { w.scale.y = 0.001; });
  items.forEach((it) => {
    gsap.killTweensOf(it.position); gsap.killTweensOf(it.scale);
    it.userData.y0 ??= it.position.y; it.position.y = it.userData.y0 + 3; it.scale.setScalar(0.85);
  });
  gsap.to(walls.map((w) => w.scale), { y: 1, duration: 1.1, ease: 'power3.out', stagger: 0.02, delay });
  items.forEach((it, i) => {
    gsap.to(it.position, { y: it.userData.y0, duration: 0.9, ease: 'power3.out', delay: delay + 0.45 + i * 0.03 });
    gsap.to(it.scale, { x: 1, y: 1, z: 1, duration: 0.6, ease: 'power2.out', delay: delay + 0.45 + i * 0.03 });
  });
}
