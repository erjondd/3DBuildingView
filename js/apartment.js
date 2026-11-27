// Procedural isometric apartment cutaway built from primitives.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const WALL_H = 2.8;
const IN_H = 2.5;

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

function makeMaterials() {
  const wood = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#d8bc96'; g.fillRect(0, 0, w, h);
    const rows = 8;
    for (let r = 0; r < rows; r++) {
      let x = -Math.random() * 200;
      while (x < w) {
        const len = 160 + Math.random() * 180;
        const l = 70 + Math.random() * 10;
        g.fillStyle = `hsl(${30 + Math.random() * 6}, ${38 + Math.random() * 10}%, ${l}%)`;
        g.fillRect(x, (r * h) / rows, len, h / rows);
        g.strokeStyle = 'rgba(120,85,50,0.25)'; g.lineWidth = 1.5;
        g.strokeRect(x, (r * h) / rows, len, h / rows);
        for (let k = 0; k < 6; k++) {
          g.strokeStyle = `rgba(140,100,60,${0.05 + Math.random() * 0.06})`;
          g.beginPath();
          const yy = (r * h) / rows + Math.random() * (h / rows);
          g.moveTo(x, yy); g.lineTo(x + len, yy + (Math.random() - 0.5) * 4); g.stroke();
        }
        x += len;
      }
    }
  }, [3, 3]);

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

  return {
    wall: std(0xf6f2ec, 0.92),
    wallCap: std(0xffffff, 0.9),
    base: std(0xf3efe9, 0.9),
    floorWood: std(0xffffff, 0.7, 0, { map: wood }),
    floorStone: std(0xffffff, 0.45, 0, { map: stone }),
    oak: std(0xd2b08a, 0.65),
    oakDark: std(0xb58c62, 0.6),
    linen: std(0xf1ebe2, 0.95),
    cream: std(0xe9dfd1, 0.95),
    sand: std(0xd9c6ad, 0.95),
    rug: std(0xd8c7b0, 1),
    white: std(0xfbfaf8, 0.35),
    marble: std(0xffffff, 0.25, 0, { map: stone }),
    dark: std(0x232326, 0.4, 0.2),
    black: std(0x111114, 0.25, 0.4),
    screen: std(0x0b0d12, 0.15, 0.6),
    brass: std(0xc9a25e, 0.3, 0.9),
    green: std(0x5f7d4e, 0.8),
    greenLight: std(0x8fae6a, 0.6),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xbfd6ee, roughness: 0.05, metalness: 0, transmission: 0.6, transparent: true,
      opacity: 0.35, thickness: 0.05, depthWrite: false,
    }),
    frame: std(0x2b2f36, 0.5, 0.6),
    curtain: std(0xf7f3ee, 1, 0, { transparent: true, opacity: 0.92 }),
    lampShade: new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffc977, emissiveIntensity: 1.4, roughness: 0.9 }),
    clothes: [0xe8e2da, 0xcfd6dd, 0x9aa7b4, 0x2f3540, 0xd9c2a3, 0xf2efe9, 0x7d8a7a].map((c) => std(c, 1)),
    books: [0xb59a76, 0x6d7a86, 0xe2d6c3, 0x3b4450, 0xa8604a].map((c) => std(c, 0.9)),
  };
}

export function buildApartment() {
  const M = makeMaterials();
  const root = new THREE.Group();
  root.name = 'apartment';
  const walls = [];
  const items = [];
  const lamps = [];

  const box = (w, h, d, mat, x, y, z, parent = root) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const rbox = (w, h, d, r, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const cyl = (rt, rb, h, mat, x, y, z, parent, seg = 32) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const item = (x, z, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    root.add(g);
    items.push(g);
    return g;
  };

  // Wall from (x1,z1) to (x2,z2), grows from y=0 so it can be animated with scale.y
  const wall = (x1, z1, x2, z2, h = IN_H, t = 0.18, mat = M.wall) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const geo = new THREE.BoxGeometry(len + t, h, t);
    geo.translate(0, h / 2, 0);
    const m = new THREE.Mesh(geo, [mat, mat, M.wallCap, mat, mat, mat]);
    m.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    root.add(m);
    walls.push(m);
    return m;
  };

  // ---- Base slab & floors ----
  const X0 = -13, X1 = 15, Z0 = -5.5, Z1 = 5.5;
  const base = box(X1 - X0 + 0.5, 0.45, Z1 - Z0 + 0.5, M.base, (X0 + X1) / 2, -0.225, 0);
  base.receiveShadow = true;

  const floorPatch = (x1, z1, x2, z2, mat) => {
    const g = new THREE.PlaneGeometry(x2 - x1, z2 - z1);
    // scale UVs to world size so textures tile consistently
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x2 - x1) / 6, uv.getY(i) * (z2 - z1) / 6);
    const m = new THREE.Mesh(g, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x1 + x2) / 2, 0.005, (z1 + z2) / 2);
    root.add(m);
    return m;
  };
  floorPatch(X0, Z0, X1, Z1, M.floorWood);
  floorPatch(-9.5, 0.6, -4, Z1, M.floorStone); // primary bath
  floorPatch(10.8, 0.8, X1, Z1, M.floorStone); // guest bath
  floorPatch(0, 3.2, 2.5, Z1, M.floorStone); // laundry
  floorPatch(6, 3.4, 8.2, Z1, M.floorStone); // powder

  // ---- Exterior walls ----
  const T = 0.32;
  // back wall: solid pieces between windows
  const windows = [[-12.4, -9.8], [-3.6, 5.8], [11.4, 14.4]];
  let cursor = X0;
  for (const [a, b] of windows) {
    if (a > cursor) wall(cursor, Z0, a, Z0, WALL_H, T);
    cursor = b;
  }
  if (cursor < X1) wall(cursor, Z0, X1, Z0, WALL_H, T);
  wall(X0, Z0, X0, Z1, WALL_H, T); // left
  wall(X1, Z0, X1, Z1, WALL_H, T); // right
  // front wall cut low so the interior reads like a model cutaway
  wall(X0, Z1, -2.7, Z1, 1.05, T);
  wall(-1.5, Z1, X1, Z1, 1.05, T);

  // window walls (glass + mullions + header/sill)
  for (const [a, b] of windows) {
    const len = b - a;
    const g = new THREE.Group();
    g.position.set((a + b) / 2, 0, Z0);
    root.add(g);
    box(len, 0.08, 0.2, M.frame, 0, 0.04, 0, g);
    box(len, 0.08, 0.2, M.frame, 0, WALL_H - 0.04, 0, g);
    const glass = box(len, WALL_H - 0.16, 0.04, M.glass, 0, WALL_H / 2, 0, g);
    glass.castShadow = false;
    glass.userData.noShadow = true;
    const n = Math.max(2, Math.round(len / 1.3));
    for (let i = 0; i <= n; i++) box(0.06, WALL_H, 0.14, M.frame, -len / 2 + (i * len) / n, WALL_H / 2, 0, g);
    walls.push(g);
    // sheer curtains gathered at the ends
    const c1 = box(0.35, WALL_H - 0.2, 0.18, M.curtain, -len / 2 + 0.3, WALL_H / 2, 0.25, g);
    const c2 = box(0.35, WALL_H - 0.2, 0.18, M.curtain, len / 2 - 0.3, WALL_H / 2, 0.25, g);
    c1.userData.soft = c2.userData.soft = true;
  }

  // ---- Interior partitions ----
  // primary suite / living (media wall) with door gap
  wall(-4, Z0, -4, -1.6);
  wall(-4, -0.6, -4, Z1);
  // dressing / bedroom split (partial wall)
  wall(X0, 0, -11.4, 0);
  // bath enclosure
  wall(-9.5, 0.6, -6.1, 0.6);
  wall(-5.2, 0.6, -4, 0.6);
  wall(-9.5, 0.6, -9.5, Z1);
  // entry coat closet
  wall(-4, 2.6, -2.9, 2.6, 2.2);
  // laundry
  wall(0, 3.2, 0, Z1);
  wall(0, 3.2, 0.7, 3.2);
  wall(1.7, 3.2, 2.5, 3.2);
  wall(2.5, 3.2, 2.5, Z1);
  // powder room
  wall(6, 3.4, 6, Z1);
  wall(6, 3.4, 6.4, 3.4);
  wall(7.3, 3.4, 8.2, 3.4);
  wall(8.2, 3.4, 8.2, Z1);
  // guest wing
  wall(10.8, Z0, 10.8, -0.7);
  wall(10.8, 0.3, 10.8, 2.2);
  wall(10.8, 3.0, 10.8, Z1);
  wall(10.8, 0.8, 12.2, 0.8);
  wall(13.1, 0.8, X1, 0.8);

  // ---- Furniture ----
  // Primary bed
  {
    const g = item(-7.0, -4.15);
    rbox(2.1, 0.32, 2.25, 0.06, M.oak, 0, 0.16, 0, g);
    rbox(2.0, 0.28, 2.1, 0.1, M.linen, 0, 0.46, 0.05, g);
    rbox(2.1, 0.06, 1.2, 0.03, M.sand, 0, 0.62, 0.45, g); // throw
    rbox(2.5, 1.1, 0.14, 0.06, M.cream, 0, 0.55, -1.1, g); // headboard
    rbox(0.75, 0.22, 0.4, 0.1, M.white, -0.5, 0.72, -0.78, g);
    rbox(0.75, 0.22, 0.4, 0.1, M.white, 0.5, 0.72, -0.78, g);
    rbox(0.5, 0.18, 0.18, 0.08, M.sand, 0, 0.7, -0.55, g);
    for (const s of [-1, 1]) {
      rbox(0.55, 0.5, 0.45, 0.04, M.oak, s * 1.55, 0.25, -0.85, g);
      cyl(0.08, 0.1, 0.25, M.brass, s * 1.55, 0.62, -0.85, g, 16);
      const shade = cyl(0.14, 0.18, 0.2, M.lampShade, s * 1.55, 0.83, -0.85, g, 20);
      lamps.push(shade);
    }
    rbox(1.6, 0.42, 0.5, 0.08, M.sand, 0, 0.21, 1.5, g); // bench
  }
  // lounge chair by bedroom window
  {
    const g = item(-11.3, -3.8, 0.5);
    rbox(0.9, 0.4, 0.85, 0.12, M.cream, 0, 0.3, 0, g);
    rbox(0.9, 0.55, 0.2, 0.1, M.cream, 0, 0.6, -0.35, g);
    cyl(0.25, 0.25, 0.45, M.oak, 0.85, 0.22, 0.2, g, 20);
  }
  // Dressing room wardrobes along left wall + island
  {
    const g = item(-12.55, 2.8);
    rbox(0.6, 2.4, 4.9, 0.02, M.oak, 0, 1.2, 0, g);
    box(0.5, 2.2, 4.7, M.oakDark, 0.06, 1.2, 0, g);
    box(0.52, 0.04, 4.7, M.oak, 0.06, 1.95, 0, g);
    box(0.52, 0.04, 4.7, M.oak, 0.06, 0.55, 0, g);
    for (let i = 0; i < 22; i++) {
      const z = -2.2 + i * 0.2;
      const c = M.clothes[(i * 7 + (i % 3)) % M.clothes.length];
      const hgt = 0.7 + ((i * 37) % 5) * 0.08;
      box(0.42, hgt, 0.05, c, 0.08, 1.9 - hgt / 2, z, g);
    }
    for (let i = 0; i < 8; i++) box(0.3, 0.12, 0.22, M.clothes[i % 6], 0.1, 0.65, -2.0 + i * 0.55, g);
    const isl = item(-10.7, 2.9);
    rbox(1.0, 0.9, 1.8, 0.03, M.oak, 0, 0.45, 0, isl);
    rbox(1.04, 0.04, 1.84, 0.01, M.marble, 0, 0.92, 0, isl);
  }
  // Primary bath
  {
    const tub = item(-7.4, 4.65);
    rbox(1.9, 0.6, 0.95, 0.25, M.white, 0, 0.3, 0, tub);
    rbox(1.6, 0.1, 0.65, 0.2, M.marble, 0, 0.58, 0, tub);
    cyl(0.03, 0.03, 0.5, M.brass, -0.8, 0.85, 0.35, tub, 8);
    const van = item(-7.4, 1.0);
    rbox(2.4, 0.55, 0.55, 0.03, M.oak, 0, 0.55, 0, van);
    rbox(2.45, 0.06, 0.6, 0.02, M.marble, 0, 0.85, 0, van);
    for (const s of [-0.6, 0.6]) {
      rbox(0.45, 0.08, 0.32, 0.04, M.white, s, 0.9, 0, van);
      cyl(0.32, 0.32, 0.03, M.brass, s, 1.55, -0.22, van, 32).rotation.x = Math.PI / 2;
    }
    const shower = item(-5.0, 4.4);
    box(1.6, 0.05, 1.7, M.marble, 0, 0.03, 0, shower);
    const sg = box(0.03, 2.0, 1.6, M.glass, -0.8, 1.0, 0, shower);
    sg.userData.noShadow = true;
    const sg2 = box(1.0, 2.0, 0.03, M.glass, -0.2, 1.0, -0.85, shower);
    sg2.userData.noShadow = true;
    cyl(0.12, 0.12, 0.02, M.brass, 0.4, 2.1, 0.4, shower, 16);
    const wc = item(-4.6, 2.3);
    rbox(0.38, 0.4, 0.55, 0.15, M.white, 0, 0.2, 0, wc);
    rbox(0.4, 0.4, 0.16, 0.05, M.white, 0.08, 0.6, 0, wc).rotation.y = Math.PI / 2;
  }
  // Media wall + TV
  {
    const g = item(-3.78, -3.4);
    rbox(0.28, 2.6, 3.4, 0.02, M.oak, 0, 1.3, 0, g);
    box(0.06, 0.95, 1.7, M.screen, 0.16, 1.45, 0, g);
    rbox(0.5, 0.35, 3.2, 0.03, M.oakDark, 0.2, 0.18, 0, g);
    for (let i = 0; i < 4; i++) {
      box(0.25, 0.03, 0.5, M.oakDark, 0.12, 0.7 + i * 0.5, 1.3, g);
      box(0.22, 0.22, 0.06, M.books[i % 5], 0.12, 0.82 + i * 0.5, 1.15 + (i % 2) * 0.2, g);
      box(0.25, 0.03, 0.5, M.oakDark, 0.12, 0.7 + i * 0.5, -1.3, g);
      cyl(0.07, 0.05, 0.18, M.books[(i + 2) % 5], 0.12, 0.81 + i * 0.5, -1.3, g, 12);
    }
  }
  // Rug, curved sofa, coffee table, armchair
  {
    const rug = item(-1.5, -2.9);
    rbox(4.4, 0.02, 3.6, 0.01, M.rug, 0, 0.012, 0, rug);

    const sofa = item(-2.6, -2.9);
    const sector = (rIn, rOut, a0, a1, h, y, mat) => {
      const s = new THREE.Shape();
      s.absarc(0, 0, rOut, a0, a1, false);
      s.absarc(0, 0, rIn, a1, a0, true);
      const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 4, curveSegments: 40 });
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      m.position.y = y;
      sofa.add(m);
      return m;
    };
    sector(1.75, 2.65, -0.95, 0.95, 0.3, 0.1, M.linen);
    sector(2.4, 2.7, -1.0, 1.0, 0.55, 0.1, M.linen);
    for (const a of [-0.5, 0, 0.5]) {
      const p = rbox(0.18, 0.4, 0.5, 0.08, M.sand, Math.cos(a) * 2.3, 0.72, -Math.sin(a) * 2.3, sofa);
      p.rotation.y = a;
    }
    const table = item(-1.75, -2.9);
    cyl(0.62, 0.62, 0.08, M.marble, 0, 0.38, 0, table, 48);
    cyl(0.35, 0.4, 0.34, M.oak, 0, 0.17, 0, table, 32);
    cyl(0.1, 0.08, 0.12, M.greenLight, 0.15, 0.48, 0.1, table, 16);

    const chair = item(-1.4, -0.6, Math.PI * 0.85);
    rbox(0.85, 0.38, 0.8, 0.14, M.cream, 0, 0.3, 0, chair);
    rbox(0.85, 0.5, 0.2, 0.1, M.cream, 0, 0.6, -0.33, chair);

    const plant = item(-3.3, -5.0);
    cyl(0.25, 0.2, 0.45, M.cream, 0, 0.22, 0, plant, 20);
    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28 + (i % 3) * 0.05, 1), M.green);
      leaf.position.set(Math.sin(i * 2.1) * 0.18, 0.75 + i * 0.12, Math.cos(i * 2.1) * 0.18);
      leaf.scale.set(1, 1.3, 1);
      plant.add(leaf);
    }
    // arc floor lamp
    const fl = item(-0.2, -4.6);
    cyl(0.22, 0.22, 0.05, M.dark, 0, 0.03, 0, fl, 20);
    cyl(0.02, 0.02, 2.0, M.brass, 0, 1.0, 0, fl, 8);
    const sh = cyl(0.08, 0.22, 0.2, M.lampShade, 0, 2.0, 0.0, fl, 20);
    lamps.push(sh);
  }
  // Dining
  {
    const g = item(3.1, -2.6);
    rbox(2.9, 0.07, 1.15, 0.03, M.oak, 0, 0.76, 0, g);
    rbox(0.12, 0.72, 0.9, 0.03, M.oakDark, -0.95, 0.36, 0, g);
    rbox(0.12, 0.72, 0.9, 0.03, M.oakDark, 0.95, 0.36, 0, g);
    rbox(0.7, 0.08, 0.18, 0.04, M.greenLight, 0, 0.83, 0, g);
    const chairAt = (x, z, ry) => {
      const c = new THREE.Group();
      c.position.set(x, 0, z); c.rotation.y = ry; g.add(c);
      rbox(0.5, 0.08, 0.5, 0.04, M.sand, 0, 0.46, 0, c);
      rbox(0.48, 0.42, 0.07, 0.03, M.sand, 0, 0.72, -0.24, c);
      for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) box(0.04, 0.44, 0.04, M.oakDark, lx, 0.22, lz, c);
    };
    for (const x of [-0.95, 0, 0.95]) { chairAt(x, -0.85, 0); chairAt(x, 0.85, Math.PI); }
    chairAt(-1.8, 0, Math.PI / 2);
    chairAt(1.8, 0, -Math.PI / 2);
    // pendant
    cyl(0.008, 0.008, 1.0, M.dark, 0, 2.3, 0, g, 6);
    const p = rbox(1.6, 0.08, 0.12, 0.04, M.lampShade, 0, 1.8, 0, g);
    lamps.push(p);
  }
  // Kitchen
  {
    const run = item(8.4, -5.0);
    rbox(4.6, 0.88, 0.65, 0.02, M.oak, 0, 0.44, 0, run);
    rbox(4.62, 0.05, 0.68, 0.01, M.marble, 0, 0.9, 0, run);
    rbox(2.3, 1.0, 0.4, 0.02, M.oak, -1.0, 1.95, -0.1, run); // uppers
    rbox(1.7, 2.6, 0.68, 0.02, M.oak, 1.45, 1.3, 0, run); // tall unit
    box(0.62, 0.55, 0.02, M.black, 1.45, 1.25, 0.35, run); // ovens
    box(0.62, 0.55, 0.02, M.black, 1.45, 1.85, 0.35, run);
    box(0.8, 0.02, 0.5, M.black, -1.0, 0.94, 0.05, run); // cooktop
    box(1.6, 0.04, 0.3, M.lampShade, -1.0, 1.43, 0.05, run); // under-cab light
    cyl(0.05, 0.06, 0.25, M.brass, 0.3, 1.04, 0, run, 12);

    const isl = item(8.0, -2.2);
    rbox(3.2, 0.9, 1.1, 0.02, M.oak, 0, 0.45, 0, isl);
    rbox(3.4, 0.07, 1.25, 0.02, M.marble, 0, 0.93, 0, isl);
    cyl(0.18, 0.12, 0.08, M.greenLight, 0.6, 1.0, 0, isl, 24);
    for (const x of [-1.0, 0, 1.0]) {
      const s = new THREE.Group(); s.position.set(x, 0, 0.95); isl.add(s);
      cyl(0.2, 0.2, 0.08, M.sand, 0, 0.7, 0, s, 20);
      cyl(0.03, 0.03, 0.68, M.brass, 0, 0.34, 0, s, 8);
    }

    const side = item(10.35, -2.6);
    rbox(0.65, 0.88, 3.2, 0.02, M.oak, 0, 0.44, 0, side);
    rbox(0.68, 0.05, 3.22, 0.01, M.marble, 0, 0.9, 0, side);
    box(0.4, 0.02, 0.6, M.dark, 0, 0.93, 0.4, side);
    cyl(0.025, 0.025, 0.35, M.brass, -0.22, 1.1, 0.4, side, 8);
  }
  // Guest suite
  {
    const g = item(13.6, -3.0, -Math.PI / 2);
    rbox(1.7, 0.3, 2.1, 0.05, M.oak, 0, 0.15, 0, g);
    rbox(1.6, 0.26, 2.0, 0.1, M.white, 0, 0.42, 0.04, g);
    rbox(1.7, 0.06, 0.9, 0.03, M.sand, 0, 0.58, 0.5, g);
    rbox(1.9, 0.95, 0.12, 0.05, M.cream, 0, 0.5, -1.05, g);
    rbox(0.6, 0.2, 0.35, 0.09, M.white, -0.4, 0.66, -0.75, g);
    rbox(0.6, 0.2, 0.35, 0.09, M.white, 0.4, 0.66, -0.75, g);
    rbox(0.45, 0.45, 0.4, 0.03, M.oak, -1.2, 0.22, -0.8, g);
    lamps.push(cyl(0.12, 0.15, 0.18, M.lampShade, -1.2, 0.6, -0.8, g, 16));
    const desk = item(11.4, -0.2);
    rbox(0.6, 0.05, 1.3, 0.02, M.oak, 0, 0.75, 0, desk);
    box(0.5, 0.72, 0.04, M.oakDark, 0, 0.36, -0.6, desk);
    box(0.5, 0.72, 0.04, M.oakDark, 0, 0.36, 0.6, desk);
    const wardrobe = item(14.6, -0.2);
    rbox(0.6, 2.2, 1.6, 0.02, M.oak, 0, 1.1, 0, wardrobe);
  }
  // Guest bath
  {
    const v = item(14.6, 2.0);
    rbox(0.55, 0.5, 1.4, 0.03, M.oak, 0, 0.6, 0, v);
    rbox(0.6, 0.05, 1.45, 0.02, M.marble, 0, 0.87, 0, v);
    rbox(0.35, 0.08, 0.45, 0.04, M.white, 0, 0.92, 0, v);
    const sh = item(13.9, 4.6);
    box(1.9, 0.05, 1.5, M.marble, 0, 0.03, 0, sh);
    const sgl = box(1.9, 2.0, 0.03, M.glass, 0, 1.0, -0.75, sh);
    sgl.userData.noShadow = true;
    const wc = item(11.4, 4.9);
    rbox(0.38, 0.4, 0.55, 0.15, M.white, 0, 0.2, 0, wc);
  }
  // Foyer: console, mirror, door, coat closet
  {
    const c = item(-3.6, 4.6);
    rbox(0.4, 0.8, 1.4, 0.02, M.oakDark, 0, 0.4, 0, c);
    cyl(0.12, 0.1, 0.3, M.cream, 0, 0.95, 0.3, c, 16);
    const door = item(-2.7, 5.5, -0.5);
    const d = rbox(1.15, 2.4, 0.08, 0.02, M.oakDark, 0.58, 1.2, -0.05, door);
    box(0.03, 0.5, 0.05, M.brass, 1.0, 1.1, -0.12, door);
    d.userData.isDoor = true;
    const coat = item(-3.45, 2.95);
    box(1.0, 0.03, 0.5, M.oak, 0, 1.75, 0.0, coat);
    for (let i = 0; i < 4; i++) box(0.05, 0.9, 0.4, M.clothes[(i + 3) % 7], -0.35 + i * 0.22, 1.25, 0.05, coat);
  }
  // Laundry
  {
    const l = item(1.25, 5.0);
    for (const x of [-0.6, 0.6]) {
      rbox(0.65, 0.85, 0.6, 0.04, M.white, x, 0.43, 0, l);
      const door = cyl(0.21, 0.21, 0.03, M.dark, x, 0.45, -0.31, l, 24);
      door.rotation.x = Math.PI / 2;
    }
    box(2.2, 0.04, 0.4, M.oak, 0, 1.4, 0.05, l);
    for (let i = 0; i < 3; i++) cyl(0.12, 0.12, 0.2, M.books[i], -0.6 + i * 0.5, 1.52, 0.05, l, 16);
  }
  // Powder room
  {
    const p = item(7.1, 5.05);
    rbox(1.0, 0.1, 0.5, 0.03, M.marble, 0, 0.85, 0, p);
    cyl(0.18, 0.13, 0.12, M.white, 0, 0.96, 0, p, 24);
    cyl(0.3, 0.3, 0.02, M.brass, 0, 1.55, 0.24, p, 32).rotation.x = Math.PI / 2;
  }
  // Hallway console + art
  {
    const h = item(4.2, 5.15);
    rbox(1.8, 0.75, 0.38, 0.02, M.oakDark, 0, 0.38, 0, h);
    box(1.1, 0.8, 0.03, M.sand, 0, 1.65, 0.17, h);
    cyl(0.14, 0.12, 0.35, M.cream, 0.6, 0.92, 0, h, 16);
  }

  root.traverse((o) => {
    if (o.isMesh) {
      const isGlass = o.material === M.glass || o.userData.noShadow;
      o.castShadow = !isGlass;
      o.receiveShadow = true;
    }
  });

  root.userData = { walls, items, lamps, materials: M, bounds: { x0: X0, x1: X1, z0: Z0, z1: Z1 } };
  return root;
}

// Play the "build-in" animation: walls rise, furniture drops in.
export function animateBuild(gsap, model, delay = 0) {
  const { walls, items } = model.userData;
  walls.forEach((w) => { w.scale.y = 0.001; });
  items.forEach((it) => { it.userData.y0 ??= it.position.y; it.position.y = it.userData.y0 + 3; it.scale.setScalar(0.85); });
  gsap.to(walls.map((w) => w.scale), { y: 1, duration: 1.1, ease: 'power3.out', stagger: 0.02, delay });
  items.forEach((it, i) => {
    gsap.to(it.position, { y: it.userData.y0, duration: 0.9, ease: 'power3.out', delay: delay + 0.45 + i * 0.035 });
    gsap.to(it.scale, { x: 1, y: 1, z: 1, duration: 0.6, ease: 'power2.out', delay: delay + 0.45 + i * 0.035 });
  });
}
