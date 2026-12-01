// Procedural waterfront scene: sky, bay, skyline and the selectable tower.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVELS } from './data.js';

export const TOWER = { W: 29, D: 12.6, SLAB: 1.3 };

// ---------- Geometry helpers ----------
// Rounded rectangle in the x/z plane, ordered by increasing angle, densely sampled.
// Each point carries its outward normal (nx, nz).
function roundedRect(a, b, r, step = 0.5) {
  const pts = [];
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let q = 0; q < 4; q++) {
    const [sx, sz] = corners[q];
    const cx = sx * (a - r), cz = sz * (b - r);
    const arcN = 8;
    for (let k = 0; k <= arcN; k++) {
      const th = (q * Math.PI) / 2 + (k / arcN) * (Math.PI / 2);
      pts.push({ x: cx + Math.cos(th) * r, z: cz + Math.sin(th) * r, nx: Math.cos(th), nz: Math.sin(th) });
    }
    const thEnd = ((q + 1) * Math.PI) / 2;
    const [nsx, nsz] = corners[(q + 1) % 4];
    const p0 = { x: cx + Math.cos(thEnd) * r, z: cz + Math.sin(thEnd) * r };
    const p1 = { x: nsx * (a - r) + Math.cos(thEnd) * r, z: nsz * (b - r) + Math.sin(thEnd) * r };
    const n = Math.max(1, Math.round(Math.hypot(p1.x - p0.x, p1.z - p0.z) / step));
    for (let k = 1; k < n; k++) {
      const t = k / n;
      pts.push({ x: p0.x + (p1.x - p0.x) * t, z: p0.z + (p1.z - p0.z) * t, nx: Math.cos(thEnd), nz: Math.sin(thEnd) });
    }
  }
  return pts;
}

function offsetPts(pts, fn) {
  return pts.map((p) => {
    const o = fn(p);
    return { x: p.x + p.nx * o, z: p.z + p.nz * o, nx: p.nx, nz: p.nz };
  });
}

// Vertical band (closed loop) from y0 to y1; u runs along the perimeter in metres / uLen.
function ribbon(pts, y0, y1, uLen = 1) {
  const n = pts.length;
  const pos = [], nor = [], uv = [], idx = [];
  let s = 0;
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n];
    if (i > 0) { const q = pts[i - 1]; s += Math.hypot(p.x - q.x, p.z - q.z); }
    pos.push(p.x, y0, p.z, p.x, y1, p.z);
    nor.push(p.nx, 0, p.nz, p.nx, 0, p.nz);
    uv.push(s / uLen, 0, s / uLen, 1);
  }
  for (let i = 0; i < n; i++) {
    const b0 = i * 2, t0 = b0 + 1, b1 = b0 + 2, t1 = b0 + 3;
    idx.push(b0, t1, b1, b0, t0, t1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// Turn a ribbon inside out (for inner faces).
function flipRibbon(g) {
  const idx = g.index.array;
  for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  const n = g.attributes.normal.array;
  for (let i = 0; i < n.length; i++) n[i] = -n[i];
  return g;
}

// Flat ring between two loops with the same point count.
function ringCap(outer, inner, y, up) {
  const pos = [];
  const n = outer.length;
  for (let i = 0; i < n; i++) {
    const o0 = outer[i], o1 = outer[(i + 1) % n], i0 = inner[i], i1 = inner[(i + 1) % n];
    const tris = [[o0, i0, o1], [o1, i0, i1]];
    for (const t of tris) {
      const ordered = up ? t : [t[0], t[2], t[1]];
      for (const p of ordered) pos.push(p.x, y, p.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nor = new Float32Array(pos.length);
  for (let i = 1; i < nor.length; i += 3) nor[i] = up ? 1 : -1;
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}

// Extruded floor plate (y from 0 to thick).
function slabGeo(pts, thick) {
  const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}

// Boxes spaced evenly around a loop, oriented to its normal (fins, columns).
function fins(pts, spacing, y0, y1, w = 0.16, d = 0.5, out = 0.25) {
  const res = [];
  const n = pts.length;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  let s = 0, next = spacing / 2;
  for (let i = 0; i < n; i++) {
    const p = pts[i], pn = pts[(i + 1) % n];
    const seg = Math.hypot(pn.x - p.x, pn.z - p.z);
    while (next <= s + seg) {
      const t = (next - s) / seg;
      const x = p.x + (pn.x - p.x) * t, z = p.z + (pn.z - p.z) * t;
      q.setFromAxisAngle(up, Math.atan2(p.nx, p.nz));
      m.compose(new THREE.Vector3(x + p.nx * out, (y0 + y1) / 2, z + p.nz * out), q, new THREE.Vector3(1, 1, 1));
      res.push(new THREE.BoxGeometry(w, y1 - y0, d).applyMatrix4(m).toNonIndexed());
      next += spacing;
    }
    s += seg;
  }
  return res;
}

function rng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function tex(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------- Sky ----------
export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uHorizon: { value: new THREE.Vector3(0.55, 0.76, 0.98) },
      uMid: { value: new THREE.Vector3(0.16, 0.49, 0.93) },
      uZenith: { value: new THREE.Vector3(0.05, 0.27, 0.78) },
      uCloud: { value: new THREE.Vector3(0.93, 0.96, 1.0) },
      uStars: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform float uTime;
      uniform vec3 uHorizon, uMid, uZenith, uCloud;
      uniform float uStars;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        vec2 u = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
      }
      float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=0.5; } return v; }
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.16, h));
        col = mix(col, uZenith, smoothstep(0.16, 0.65, h));
        // stars + moon (fade in at night)
        if (uStars > 0.0) {
          vec2 st = vec2(atan(d.z, d.x) * 160.0, h * 320.0);
          vec2 cell = floor(st);
          float r = hash(cell);
          float tw = 0.6 + 0.4 * sin(uTime * 2.0 + r * 40.0);
          float star = step(0.993, r) * smoothstep(0.45, 0.0, length(fract(st) - 0.5)) * tw;
          col += star * uStars * smoothstep(0.03, 0.25, h);
          vec3 moonDir = normalize(vec3(0.45, 0.42, -1.0));
          float md = dot(d, moonDir);
          float moonK = smoothstep(0.4, 1.0, uStars);
          col += moonK * (smoothstep(0.99986, 0.99992, md) * vec3(1.0, 0.97, 0.88) + pow(max(md, 0.0), 900.0) * vec3(0.18, 0.22, 0.34));
        }
        // soft cumulus band
        vec2 uv = d.xz / (h + 0.12) * 1.4;
        float n = fbm(uv * 0.9 + vec2(uTime * 0.008, 0.0));
        float n2 = fbm(uv * 2.7 - vec2(uTime * 0.012, 0.0));
        float c = smoothstep(0.52, 0.8, n * 0.75 + n2 * 0.35);
        c *= smoothstep(0.01, 0.08, h) * (1.0 - smoothstep(0.35, 0.7, h));
        col = mix(col, uCloud, c * 0.75);
        // below horizon (seen only in reflections)
        col = mix(col, uMid * 0.6, smoothstep(0.0, -0.2, h));
        gl_FragColor = vec4(pow(col, vec3(2.2)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(2500, 48, 24), mat);
  mesh.frustumCulled = false;
  return mesh;
}

// ---------- Facade textures ----------
function towerGlassVariant(seed, litChance = 0.16) {
  const r = rng(seed);
  const w = 512, h = 96, cols = 18, cw = w / cols;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#3e5f8c'); grad.addColorStop(1, '#7c9cc6');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);

  const e = document.createElement('canvas'); e.width = w; e.height = h;
  const ge = e.getContext('2d');
  ge.fillStyle = '#000'; ge.fillRect(0, 0, w, h);

  for (let i = 0; i < cols; i++) {
    const v = r();
    const x = i * cw + 2, y = 6, ww = cw - 4, hh = h - 10;
    if (v < litChance) {
      const a = 0.55 + r() * 0.45;
      ge.fillStyle = `rgba(255, ${205 + (r() * 30) | 0}, ${140 + (r() * 50) | 0}, ${a})`;
      ge.fillRect(x, y + hh * 0.15, ww, hh * 0.85);
      g.fillStyle = 'rgba(255,230,190,0.6)'; g.fillRect(x, y, ww, hh);
    } else if (v < litChance + 0.2) {
      g.fillStyle = 'rgba(235,240,248,0.18)'; g.fillRect(x, y, ww, hh); // sheers
    } else if (v < litChance + 0.42) {
      g.fillStyle = 'rgba(12,30,70,0.28)'; g.fillRect(x, y, ww, hh);
    }
  }
  g.fillStyle = '#26364b';
  for (let i = 0; i <= cols; i++) g.fillRect(i * cw - 1.5, 0, 3, h);
  g.fillStyle = '#dfe6ee'; g.fillRect(0, 0, w, 5);
  return { map: tex(c), emissiveMap: tex(e) };
}

function neighborFacade(seed, style) {
  const r = rng(seed);
  const w = 256, h = 256, cols = 8, rows = 8;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const e = document.createElement('canvas'); e.width = w; e.height = h;
  const ge = e.getContext('2d');
  ge.fillStyle = '#000'; ge.fillRect(0, 0, w, h);
  g.fillStyle = style === 'warm' ? '#e4e1da' : '#eef1f4';
  g.fillRect(0, 0, w, h);
  const cw = w / cols, rh = h / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const v = r();
      g.fillStyle = v < 0.5 ? '#3d5876' : v < 0.8 ? '#4b6788' : '#6d86a4';
      if (style === 'band') g.fillRect(x * cw, y * rh + 4, cw, rh - 10);
      else g.fillRect(x * cw + 5, y * rh + 5, cw - 10, rh - 12);
      if (r() < 0.14) {
        ge.fillStyle = `rgba(255,214,160,${0.5 + r() * 0.5})`;
        if (style === 'band') ge.fillRect(x * cw, y * rh + 4, cw, rh - 10);
        else ge.fillRect(x * cw + 5, y * rh + 5, cw - 10, rh - 12);
      }
    }
  }
  const map = tex(c); const em = tex(e);
  map.wrapS = map.wrapT = em.wrapS = em.wrapT = THREE.RepeatWrapping;
  return { map, em };
}

function neighbor(x, z, w, d, hgt, seed, style = 'grid') {
  const { map, em } = neighborFacade(seed, style);
  const rep = [w / 30, hgt / 26];
  map.repeat.set(...rep); em.repeat.set(...rep);
  const mat = new THREE.MeshStandardMaterial({
    map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0.4,
    roughness: 0.55, metalness: 0.25,
  });
  const top = new THREE.MeshStandardMaterial({ color: 0xcfd5dc, roughness: 0.9 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), [mat, mat, top, top, mat, mat]);
  m.position.set(x, hgt / 2, z);
  const g = new THREE.Group();
  g.add(m);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 4, d * 0.5), top);
  cap.position.set(x, hgt + 2, z);
  g.add(cap);
  g.userData.mat = mat;
  return g;
}

// ---------- Scene ----------
export function buildTowerScene(renderer, apartmentFactory) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x9cc4ee, 300, 1300);

  const sky = makeSky();
  scene.add(sky);

  // environment from the sky so glass reflects it
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(sky.geometry, sky.material));
  scene.environment = pmrem.fromScene(envScene, 0, 1, 4000).texture;

  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x34506e, 1.2);
  scene.add(hemi);
  // facade uplight: off by day, washes the tower at dusk/night (always present to avoid shader recompiles)
  const uplight = new THREE.SpotLight(0xdbe6ff, 0, 0, 0.3, 0.7, 0);
  uplight.position.set(0, 2, 150);
  uplight.target.position.set(0, 85, 0);
  scene.add(uplight, uplight.target);
  const sun = new THREE.DirectionalLight(0xfff2e0, 2.2);
  sun.position.set(-160, 260, 220);
  scene.add(sun);

  // Water: mirror + tinted overlay
  const reflector = new Reflector(new THREE.PlaneGeometry(6000, 6000), {
    textureWidth: 1024, textureHeight: 1024, color: 0x5f7fae, clipBias: 0.003,
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.y = -1.6;
  scene.add(reflector);
  const waterTint = new THREE.Mesh(
    new THREE.PlaneGeometry(6000, 6000),
    new THREE.MeshStandardMaterial({ color: 0x0c3a7c, transparent: true, opacity: 0.62, roughness: 0.25, metalness: 0.2 }),
  );
  waterTint.rotation.x = -Math.PI / 2;
  waterTint.position.y = -1.5;
  scene.add(waterTint);

  // Land
  const land = new THREE.Mesh(
    new THREE.BoxGeometry(4000, 4, 1400),
    new THREE.MeshStandardMaterial({ color: 0x8f9aa3, roughness: 1 }),
  );
  land.position.set(0, -2, 40 - 700);
  scene.add(land);
  const seawall = new THREE.Mesh(new THREE.BoxGeometry(4000, 1.4, 1.2), new THREE.MeshStandardMaterial({ color: 0xe8ecef, roughness: 0.8 }));
  seawall.position.set(0, -0.7, 40.6);
  scene.add(seawall);

  // Promenade lights
  const lightGeo = new THREE.SphereGeometry(0.45, 8, 8);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffd79a });
  const lights = new THREE.InstancedMesh(lightGeo, lightMat, 120);
  const mtx = new THREE.Matrix4();
  for (let i = 0; i < 120; i++) {
    mtx.makeTranslation(-600 + i * 10, 2.6, 37);
    lights.setMatrixAt(i, mtx);
  }
  scene.add(lights);

  // Palms
  const r = rng(42);
  const trunkGeo = new THREE.CylinderGeometry(0.25, 0.4, 1, 6);
  trunkGeo.translate(0, 0.5, 0);
  const crownGeo = new THREE.IcosahedronGeometry(2.4, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x8b7b66 }), 70);
  const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ color: 0x2f5b3a, roughness: 1, flatShading: true }), 70);
  for (let i = 0; i < 70; i++) {
    const x = -300 + r() * 600;
    if (Math.abs(x) < 30) continue;
    const z = 26 + r() * 9;
    const h = 9 + r() * 7;
    mtx.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(1, h, 1));
    trunks.setMatrixAt(i, mtx);
    mtx.compose(new THREE.Vector3(x, h, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 3, 0)), new THREE.Vector3(1.2, 0.45, 1.2));
    crowns.setMatrixAt(i, mtx);
  }
  scene.add(trunks, crowns);

  // Neighbors
  const nb = [
    [-130, -40, 36, 24, 46, 3, 'band'], [-200, -90, 40, 30, 58, 5, 'grid'], [-80, -190, 30, 28, 84, 7, 'band'],
    [128, -36, 40, 26, 38, 11, 'band'], [196, -100, 32, 30, 64, 13, 'grid'], [86, -210, 28, 26, 70, 17, 'warm'],
    [-290, -40, 46, 30, 36, 19, 'warm'], [290, -50, 46, 30, 42, 23, 'band'], [-52, -110, 22, 20, 28, 29, 'warm'],
    [56, -105, 24, 18, 24, 31, 'grid'],
  ];
  const neighborMats = [];
  const addNb = (b) => { neighborMats.push(b.userData.mat); scene.add(b); };
  for (const n of nb) addNb(neighbor(...n));
  for (let i = 0; i < 46; i++) {
    const x = -900 + r() * 1800;
    const z = -320 - r() * 600;
    addNb(neighbor(x, z, 20 + r() * 40, 20 + r() * 30, 25 + r() * 150, 100 + i, ['grid', 'band', 'warm'][i % 3]));
  }

  // ---------- Tower ----------
  const { W, D, SLAB } = TOWER;
  const AMP = 1.8; // balcony wave depth
  const tower = new THREE.Group();
  scene.add(tower);

  const variants = Array.from({ length: 8 }, (_, i) => towerGlassVariant(1000 + i * 77));
  const phVariant = towerGlassVariant(9001, 0.45);
  const lobbyVariant = towerGlassVariant(4242, 0.85);
  for (const v of [...variants, phVariant, lobbyVariant]) {
    v.map.wrapS = v.emissiveMap.wrapS = THREE.RepeatWrapping;
  }
  const slabMat = new THREE.MeshStandardMaterial({ color: 0xf3f5f7, roughness: 0.55 });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xcfe2f5, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.6,
    depthWrite: false, side: THREE.DoubleSide,
  });
  const lobbyMat = new THREE.MeshStandardMaterial({
    map: lobbyVariant.map, emissiveMap: lobbyVariant.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.1,
    metalness: 0.5, roughness: 0.12,
  });
  const podiumMat = new THREE.MeshStandardMaterial({ color: 0xfff1da, emissive: 0xffc98a, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.2 });
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x46c3ee, emissive: 0x1784c4, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0.1 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f6b43, roughness: 1, flatShading: true });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b7b66, roughness: 1 });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xffe3b0 });

  // glass core outline (same for every floor)
  const corePts = roundedRect(W / 2, D / 2, 2.0, 0.6);
  const glassCache = new Map();
  const coreGlass = (h) => {
    if (!glassCache.has(h)) glassCache.set(h, ribbon(corePts, 0.45, h, 28.8));
    return glassCache.get(h);
  };

  // balcony edge undulates; phase shifts each floor so the facade ripples
  const wave = (p, i) => {
    const wgt = Math.pow(Math.abs(p.nz), 3);
    const o = p.nz > 0
      ? 0.5 + 0.5 * Math.sin(p.x * 0.2 + i * 0.5)
      : 0.5 + 0.5 * Math.sin(-p.x * 0.2 + i * 0.5 + 1.7);
    return AMP * o * wgt;
  };
  const baseSlabPts = roundedRect(W / 2 + SLAB, D / 2 + SLAB, 2.0 + SLAB, 0.5);

  const tree = (parent, x, y, z, s = 1) => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.2 * s, 2.6 * s, 6), trunkMat);
    t.position.set(x, y + 1.3 * s, z);
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3 * s, 0), leafMat);
    c.position.set(x, y + 3.0 * s, z);
    c.scale.y = 0.75;
    parent.add(t, c);
  };

  const floors = [];
  const hitMeshes = [];
  let y = 0;
  for (const level of LEVELS) {
    const g = new THREE.Group();
    g.position.y = y;
    tower.add(g);
    const h = level.h;
    if (level.kind === 'podium') {
      if (level.index === 0) buildPodium(g, 11.2);
    } else if (level.kind === 'sky') {
      // recessed double-height sky lounge: warm glass core, colonnade, trees, pool
      const outline = roundedRect(W / 2 + SLAB + 0.6, D / 2 + SLAB + 0.6, 2.6 + SLAB, 0.6);
      const parts = [slabGeo(outline, 0.5)];
      const colGeo = new THREE.CylinderGeometry(0.35, 0.35, h - 0.5, 12);
      for (let i = 0; i <= 6; i++) {
        for (const sz of [-1, 1]) {
          parts.push(colGeo.clone().translate(-W / 2 + 1 + (i * (W - 2)) / 6, 0.5 + (h - 0.5) / 2, sz * (D / 2)).toNonIndexed());
        }
      }
      g.add(new THREE.Mesh(mergeGeometries(parts), slabMat));
      const core = new THREE.Mesh(ribbon(roundedRect(W / 2 - 3, D / 2 - 2, 1.5, 0.6), 0.5, h, 20), lobbyMat);
      g.add(core);
      for (let i = 0; i < 6; i++) tree(g, -W / 2 + 2.5 + i * ((W - 5) / 5), 0.5, D / 2 - 0.6);
      for (let i = 0; i < 4; i++) tree(g, -W / 2 + 4 + i * ((W - 8) / 3), 0.5, -D / 2 + 0.6, 0.9);
      const pool = new THREE.Mesh(new THREE.BoxGeometry(W * 0.55, 0.2, 1.4), waterMat);
      pool.position.set(0, 0.6, D / 2 + 1.2);
      const rail = new THREE.Mesh(ribbon(offsetPts(outline, () => -0.15), 0.5, 1.6, 1), railMat);
      rail.renderOrder = 2;
      g.add(pool, rail);
    } else {
      const i = level.index;
      const v = level.kind === 'ph' ? phVariant : variants[(i * 5) % variants.length];
      const glassMat = new THREE.MeshStandardMaterial({
        map: v.map, emissiveMap: v.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.25,
        metalness: 0.75, roughness: 0.08, envMapIntensity: 1.4,
      });
      const glass = new THREE.Mesh(coreGlass(h), glassMat);

      const slabPts = offsetPts(baseSlabPts, (p) => wave(p, i));
      const railPts = offsetPts(slabPts, () => -0.15);
      const parts = [slabGeo(slabPts, 0.45)];
      // handrail
      const curve = new THREE.CatmullRomCurve3(railPts.map((p) => new THREE.Vector3(p.x, 1.58, p.z)), true);
      parts.push(new THREE.TubeGeometry(curve, railPts.length, 0.05, 4, true).toNonIndexed());
      // vertical fins on the glass, every ~3.2 m
      parts.push(...fins(corePts, 3.2, 0.45, h));
      // balcony dividers
      for (const x of [-9.5, -3, 3.5, 9.5]) {
        for (const sz of [1, -1]) {
          const edge = slabPts.reduce((best, p) => (Math.sign(p.z) === sz && Math.abs(p.x - x) < Math.abs(best.x - x) ? p : best), { x: 1e9, z: 0 });
          const depth = Math.abs(edge.z) - D / 2 - 0.2;
          if (depth < 0.6) continue;
          parts.push(new THREE.BoxGeometry(0.22, h - 0.45, depth).translate(x, 0.45 + (h - 0.45) / 2, sz * (D / 2 + depth / 2)).toNonIndexed());
        }
      }
      const slab = new THREE.Mesh(mergeGeometries(parts), slabMat);
      const rail = new THREE.Mesh(ribbon(railPts, 0.45, 1.55, 1), railMat);
      rail.renderOrder = 2;
      g.add(glass, slab, rail);

      const hit = new THREE.Mesh(new THREE.BoxGeometry(W + SLAB * 2, h, D + (SLAB + AMP) * 2), new THREE.MeshBasicMaterial());
      hit.position.y = h / 2;
      hit.visible = false;
      hit.userData.floorIdx = floors.length;
      g.add(hit);
      hitMeshes.push(hit);
      floors.push({ level, group: g, glass, glassMat, rail, y, h });
    }
    y += h;
  }

  // ---------- Crown ----------
  const crown = new THREE.Group();
  crown.position.y = y;
  tower.add(crown);
  {
    const roofPts = roundedRect(W / 2 + 2.6, D / 2 + 2.6, 4.6, 0.6);
    const parts = [slabGeo(roofPts, 0.9)];
    // side blades rising from the penthouses through the halo
    for (const sx of [-1, 1]) {
      parts.push(new THREE.BoxGeometry(0.9, 21, D + 3).translate(sx * (W / 2 + 2.2), -8.8 + 10.5, 0).toNonIndexed());
    }
    // halo ring (outer + inner face) and its top
    const haloOut = roundedRect(W / 2 + 2.7, D / 2 + 2.7, 4.7, 0.6);
    const haloIn = offsetPts(haloOut, () => -1.4);
    parts.push(ribbon(haloOut, 8.6, 10.2, 1).toNonIndexed());
    parts.push(flipRibbon(ribbon(haloIn, 8.6, 10.2, 1)).toNonIndexed());
    parts.push(ringCap(haloOut, haloIn, 10.2, true), ringCap(haloOut, haloIn, 8.6, false));
    // pergola beams over the roof deck
    for (let k = -5; k <= 5; k++) parts.push(new THREE.BoxGeometry(0.25, 0.35, D - 1).translate(k * 2.3, 4.2, 0).toNonIndexed());
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) parts.push(new THREE.BoxGeometry(0.4, 3.3, 0.4).translate(sx * 11.5, 2.55, sz * (D / 2 - 1)).toNonIndexed());
    }
    // mechanical penthouse + spire
    parts.push(new THREE.BoxGeometry(6, 5, 5).translate(W / 2 - 6, 3.4, -D / 2 + 3.5).toNonIndexed());
    parts.push(new THREE.CylinderGeometry(0.15, 0.5, 14, 8).translate(W / 2 - 6, 12.9, -D / 2 + 3.5).toNonIndexed());
    crown.add(new THREE.Mesh(mergeGeometries(parts), slabMat));

    const led = new THREE.Mesh(ribbon(offsetPts(haloOut, () => -0.7), 8.5, 8.6, 1), ledMat);
    const pool = new THREE.Mesh(new THREE.BoxGeometry(W - 12, 0.3, D - 6.5), waterMat);
    pool.position.set(-2, 1.0, 0);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff5a4a }));
    beacon.position.set(W / 2 - 6, 20, -D / 2 + 3.5);
    crown.add(led, pool, beacon);
    for (const sx of [-1, 1]) tree(crown, sx * 12.5, 0.9, D / 2 - 1.5, 0.8);
  }
  const towerHeight = y + 21;

  // structural spines on the short sides
  for (const s of [-1, 1]) {
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.8, y - 11.2, 4.5), slabMat);
    spine.position.set(s * (W / 2 + 0.3), 11.2 + (y - 11.2) / 2, 0);
    tower.add(spine);
  }

  // ---------- Podium ----------
  function buildPodium(g, H) {
    const lobbyPts = roundedRect(W / 2 + 9.5, D / 2 + 9.5, 4, 0.8);
    g.add(new THREE.Mesh(ribbon(lobbyPts, 0, H - 0.6, 24), lobbyMat));
    const roofPts = roundedRect(W / 2 + 12, D / 2 + 12, 5.5, 0.8);
    const parts = [slabGeo(roofPts, 0.7).translate(0, H - 0.7, 0)];
    parts.push(slabGeo(roundedRect(W / 2 + 10, D / 2 + 10, 4.2, 0.8), 0.35).translate(0, H / 2 - 0.2, 0)); // mid band
    // colonnade
    const colPts = roundedRect(W / 2 + 11.2, D / 2 + 11.2, 5, 0.5);
    parts.push(...fins(colPts, 4.6, 0, H - 0.7, 0.6, 0.6, 0));
    // entrance canopy with two slender posts
    parts.push(new THREE.BoxGeometry(22, 0.5, 8).translate(0, 5.2, D / 2 + 12 + 4).toNonIndexed());
    for (const sx of [-1, 1]) parts.push(new THREE.CylinderGeometry(0.2, 0.2, 5, 8).translate(sx * 10, 2.5, D / 2 + 19.5).toNonIndexed());
    // pool-deck cabanas
    for (let k = 0; k < 4; k++) parts.push(new THREE.BoxGeometry(2.4, 2.4, 2.4).translate(W / 2 + 4 + (k % 2) * 3.4, H + 1.2, -D / 2 - 4 - Math.floor(k / 2) * 3.4).toNonIndexed());
    // loungers along the pool
    for (let k = 0; k < 8; k++) parts.push(new THREE.BoxGeometry(0.8, 0.35, 2).translate(-15 + k * 2.4, H + 0.18, D / 2 + 17.5).toNonIndexed());
    g.add(new THREE.Mesh(mergeGeometries(parts), slabMat));

    const canopyLed = new THREE.Mesh(new THREE.BoxGeometry(21, 0.05, 7), ledMat);
    canopyLed.position.set(0, 4.93, D / 2 + 16);
    const pool = new THREE.Mesh(new THREE.BoxGeometry(22, 0.25, 4), waterMat);
    pool.position.set(-4, H + 0.1, D / 2 + 13.5);
    const rail = new THREE.Mesh(ribbon(offsetPts(roofPts, () => -0.2), H, H + 1.1, 1), railMat);
    rail.renderOrder = 2;
    g.add(canopyLed, pool, rail);
    for (let k = 0; k < 9; k++) tree(g, -W / 2 - 9 + k * ((W + 18) / 8), H, D / 2 + 20.5, 0.9);
    for (let k = 0; k < 6; k++) tree(g, -W / 2 - 9 + k * 4, H, -D / 2 - 9, 0.8);
  }

  // hover overlay + outline (match the curved glass core)
  const hoverMesh = new THREE.Mesh(
    coreGlass(3.4),
    new THREE.MeshBasicMaterial({ color: 0xe8f2ff, transparent: true, opacity: 0.38, depthWrite: false }),
  );
  hoverMesh.visible = false;
  hoverMesh.renderOrder = 3;
  hoverMesh.scale.set(1.01, 1, 1.02);
  const loop = [];
  for (const yy of [0, 1]) {
    corePts.forEach((p, k) => {
      const q = corePts[(k + 1) % corePts.length];
      loop.push(p.x * 1.012, yy, p.z * 1.025, q.x * 1.012, yy, q.z * 1.025);
    });
  }
  const outlineGeo = new THREE.BufferGeometry();
  outlineGeo.setAttribute('position', new THREE.Float32BufferAttribute(loop, 3));
  const outline = new THREE.LineSegments(outlineGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }));
  outline.visible = false;
  scene.add(hoverMesh, outline);

  function setHover(idx) {
    if (idx == null) { hoverMesh.visible = outline.visible = false; return; }
    const f = floors[idx];
    hoverMesh.geometry = coreGlass(f.h);
    hoverMesh.position.set(0, f.y, 0);
    outline.scale.y = f.h - 0.45;
    outline.position.set(0, f.y + 0.45, 0);
    hoverMesh.visible = outline.visible = true;
  }

  // interior model shown when a floor slides out
  const interior = apartmentFactory();
  interior.visible = false;
  interior.position.set(-1, 0.46, 0);
  interior.scale.setScalar(0.98);
  // always in the scene (intensity 0) so toggling it doesn't force shader recompiles
  const intLight = new THREE.PointLight(0xffe2b8, 0, 45, 1.4);
  scene.add(intLight);

  // ---------- Time of day ----------
  // t: 0 = day, 1 = dusk, 2 = night (continuous, so it can be tweened)
  const v3 = (r, g, b) => new THREE.Vector3(r, g, b);
  const PRESETS = [
    { // day
      horizon: v3(0.55, 0.76, 0.98), mid: v3(0.16, 0.49, 0.93), zenith: v3(0.05, 0.27, 0.78), cloud: v3(0.93, 0.96, 1.0), stars: 0,
      fog: 0x9cc4ee, hemiSky: 0xcfe3ff, hemiGround: 0x34506e, hemi: 1.2, sunColor: 0xfff2e0, sun: 2.2, sunPos: v3(-160, 260, 220),
      windows: 1.25, neighbors: 0.4, glass: 0xffffff, slab: 0xf3f5f7, water: 0x0c3a7c, waterOpacity: 0.62, mirror: 0x5f7fae,
      env: 1.0, lobby: 1.1, podium: 0.55, led: 0.0, exposure: 1.0, uplight: 0,
    },
    { // dusk
      horizon: v3(1.0, 0.64, 0.42), mid: v3(0.66, 0.44, 0.62), zenith: v3(0.17, 0.19, 0.44), cloud: v3(1.0, 0.74, 0.62), stars: 0.12,
      fog: 0xc79a9e, hemiSky: 0xffc9a8, hemiGround: 0x2a2440, hemi: 0.8, sunColor: 0xff9a5a, sun: 1.7, sunPos: v3(-300, 70, 90),
      windows: 2.0, neighbors: 1.6, glass: 0xd8bfcc, slab: 0xf0dccf, water: 0x2b2a5c, waterOpacity: 0.6, mirror: 0x9c8aa8,
      env: 0.8, lobby: 1.8, podium: 1.0, led: 0.6, exposure: 1.0, uplight: 1.2,
    },
    { // night
      horizon: v3(0.1, 0.14, 0.28), mid: v3(0.04, 0.07, 0.17), zenith: v3(0.01, 0.02, 0.07), cloud: v3(0.12, 0.14, 0.22), stars: 1,
      fog: 0x141c33, hemiSky: 0x5a6fa8, hemiGround: 0x0a0c18, hemi: 0.4, sunColor: 0x9fb4ff, sun: 0.45, sunPos: v3(200, 300, 150),
      windows: 3.2, neighbors: 3.2, glass: 0x5a6680, slab: 0xc9d2e2, water: 0x050c22, waterOpacity: 0.7, mirror: 0x6a7088,
      env: 0.35, lobby: 2.6, podium: 1.7, led: 1.0, exposure: 1.05, uplight: 2.6,
    },
  ];
  const cA = new THREE.Color(), cB = new THREE.Color();
  const lerpHex = (target, a, b, k) => target.copy(cA.setHex(a)).lerp(cB.setHex(b), k);
  const floorGlassMats = floors.map((f) => f.glassMat);
  const ledBase = ledMat.color.clone();
  let timeOfDay = 0;

  function setTime(t, rendererRef) {
    timeOfDay = t;
    const i = Math.min(1, Math.floor(t));
    const k = t - i;
    const A = PRESETS[i], B = PRESETS[i + 1];
    const n = (key) => A[key] + (B[key] - A[key]) * k;
    const u = sky.material.uniforms;
    u.uHorizon.value.lerpVectors(A.horizon, B.horizon, k);
    u.uMid.value.lerpVectors(A.mid, B.mid, k);
    u.uZenith.value.lerpVectors(A.zenith, B.zenith, k);
    u.uCloud.value.lerpVectors(A.cloud, B.cloud, k);
    u.uStars.value = n('stars');
    lerpHex(scene.fog.color, A.fog, B.fog, k);
    lerpHex(hemi.color, A.hemiSky, B.hemiSky, k);
    lerpHex(hemi.groundColor, A.hemiGround, B.hemiGround, k);
    hemi.intensity = n('hemi');
    lerpHex(sun.color, A.sunColor, B.sunColor, k);
    sun.intensity = n('sun');
    sun.position.lerpVectors(A.sunPos, B.sunPos, k);
    uplight.intensity = n('uplight');
    for (const m of floorGlassMats) { m.emissiveIntensity = n('windows'); lerpHex(m.color, A.glass, B.glass, k); }
    for (const m of neighborMats) { m.emissiveIntensity = n('neighbors'); lerpHex(m.color, A.glass, B.glass, k); }
    lerpHex(slabMat.color, A.slab, B.slab, k);
    lerpHex(waterTint.material.color, A.water, B.water, k);
    waterTint.material.opacity = n('waterOpacity');
    lerpHex(reflector.material.uniforms.color.value, A.mirror, B.mirror, k);
    scene.environmentIntensity = n('env');
    lobbyMat.emissiveIntensity = n('lobby');
    podiumMat.emissiveIntensity = n('podium');
    ledMat.color.copy(ledBase).multiplyScalar(0.55 + 0.45 * n('led') * 2);
    if (rendererRef) rendererRef.toneMappingExposure = n('exposure');
  }

  // re-bake glass reflections from the current sky (call when a transition settles)
  function refreshEnv() {
    const old = scene.environment;
    scene.environment = pmrem.fromScene(envScene, 0, 1, 4000).texture;
    old?.dispose();
  }

  function update(t) {
    sky.material.uniforms.uTime.value = t;
  }

  function resize(w, h) {
    reflector.getRenderTarget().setSize(Math.min(1024, w), Math.min(1024, h));
  }

  return { scene, setTime, refreshEnv, getTime: () => timeOfDay, floors, hitMeshes, setHover, interior, intLight, towerHeight, update, resize, hoverMesh, outline };
}
