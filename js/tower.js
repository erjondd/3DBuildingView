// Procedural waterfront scene: sky, bay, skyline and the selectable tower.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { LEVELS } from './data.js';

export const TOWER = { W: 29, D: 12.6, SLAB: 1.3 };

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
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform float uTime;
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
        vec3 horizon = vec3(0.55, 0.76, 0.98);
        vec3 mid = vec3(0.16, 0.49, 0.93);
        vec3 zenith = vec3(0.05, 0.27, 0.78);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.16, h));
        col = mix(col, zenith, smoothstep(0.16, 0.65, h));
        // soft cumulus band
        vec2 uv = d.xz / (h + 0.12) * 1.4;
        float n = fbm(uv * 0.9 + vec2(uTime * 0.008, 0.0));
        float n2 = fbm(uv * 2.7 - vec2(uTime * 0.012, 0.0));
        float c = smoothstep(0.52, 0.8, n * 0.75 + n2 * 0.35);
        c *= smoothstep(0.01, 0.08, h) * (1.0 - smoothstep(0.35, 0.7, h));
        col = mix(col, vec3(0.93, 0.96, 1.0), c * 0.75);
        // below horizon (seen only in reflections)
        col = mix(col, vec3(0.2, 0.4, 0.7), smoothstep(0.0, -0.2, h));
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
      if (r() < 0.05) {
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
    map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0.9,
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

  scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x34506e, 1.2));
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
  for (const n of nb) scene.add(neighbor(...n));
  for (let i = 0; i < 46; i++) {
    const x = -900 + r() * 1800;
    const z = -320 - r() * 600;
    scene.add(neighbor(x, z, 20 + r() * 40, 20 + r() * 30, 25 + r() * 150, 100 + i, ['grid', 'band', 'warm'][i % 3]));
  }

  // ---------- Tower ----------
  const { W, D, SLAB } = TOWER;
  const tower = new THREE.Group();
  scene.add(tower);

  const variants = Array.from({ length: 8 }, (_, i) => towerGlassVariant(1000 + i * 77));
  const phVariant = towerGlassVariant(9001, 0.45);
  const slabMat = new THREE.MeshStandardMaterial({ color: 0xf3f5f7, roughness: 0.55 });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xcfe2f5, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.6, depthWrite: false,
  });
  const podiumMat = new THREE.MeshStandardMaterial({ color: 0xfff1da, emissive: 0xffc98a, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.2 });

  const floors = [];
  const hitMeshes = [];
  let y = 0;
  for (const level of LEVELS) {
    const g = new THREE.Group();
    g.position.y = y;
    tower.add(g);
    const h = level.h;
    if (level.kind === 'podium') {
      const pw = W + 18, pd = D + 18;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(pw - 1, h - 0.6, pd - 1), podiumMat);
      glass.position.y = (h - 0.6) / 2;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.6, pd), slabMat);
      slab.position.y = h - 0.3;
      g.add(glass, slab);
      for (let i = -4; i <= 4; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.5, h, 0.8), slabMat);
        fin.position.set((i * (pw - 2)) / 8, h / 2, pd / 2 - 0.4);
        g.add(fin);
      }
    } else if (level.kind === 'sky') {
      // recessed double-height sky lounge: warm glass core, colonnade, trees, pool
      const slab = new THREE.Mesh(new THREE.BoxGeometry(W + SLAB * 2, 0.5, D + SLAB * 2), slabMat);
      slab.position.y = 0.25;
      const core = new THREE.Mesh(new THREE.BoxGeometry(W - 6, h - 0.5, D - 4), podiumMat);
      core.position.y = 0.5 + (h - 0.5) / 2;
      g.add(slab, core);
      const colGeo = new THREE.CylinderGeometry(0.35, 0.35, h - 0.5, 12);
      for (let i = 0; i <= 6; i++) {
        for (const sz of [-1, 1]) {
          const c = new THREE.Mesh(colGeo, slabMat);
          c.position.set(-W / 2 + (i * W) / 6, 0.5 + (h - 0.5) / 2, sz * (D / 2));
          g.add(c);
        }
      }
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f6b43, roughness: 1, flatShading: true });
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b7b66 });
      for (let i = 0; i < 6; i++) {
        const x = -W / 2 + 2.5 + i * ((W - 5) / 5);
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 2.6, 6), trunkMat);
        t.position.set(x, 1.8, D / 2 - 0.8);
        const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 0), leafMat);
        c.position.set(x, 3.6, D / 2 - 0.8);
        g.add(t, c);
      }
      const pool = new THREE.Mesh(
        new THREE.BoxGeometry(W * 0.55, 0.2, 1.6),
        new THREE.MeshStandardMaterial({ color: 0x3fb7e8, emissive: 0x1a7fb8, emissiveIntensity: 0.6, roughness: 0.1 }),
      );
      pool.position.set(0, 0.6, D / 2 + 0.6);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(W + SLAB * 2 - 0.1, 1.1, D + SLAB * 2 - 0.1), railMat);
      rail.position.y = 0.5 + 0.55;
      g.add(pool, rail);
    } else {
      const v = level.kind === 'ph' ? phVariant : variants[(level.index * 5) % variants.length];
      const glassMat = new THREE.MeshStandardMaterial({
        map: v.map, emissiveMap: v.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.25,
        metalness: 0.75, roughness: 0.08, envMapIntensity: 1.4,
      });
      const glass = new THREE.Mesh(new THREE.BoxGeometry(W, h - 0.35, D), glassMat);
      glass.position.y = 0.35 + (h - 0.35) / 2;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(W + SLAB * 2, 0.5, D + SLAB * 2), slabMat);
      slab.position.y = 0.25;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(W + SLAB * 2 - 0.1, 1.1, D + SLAB * 2 - 0.1), railMat);
      rail.position.y = 0.35 + 0.55;
      rail.renderOrder = 2;
      g.add(glass, slab, rail);
      const hit = new THREE.Mesh(new THREE.BoxGeometry(W + SLAB * 2, h, D + SLAB * 2), new THREE.MeshBasicMaterial());
      hit.position.y = h / 2;
      hit.visible = false;
      hit.userData.floorIdx = floors.length;
      g.add(hit);
      hitMeshes.push(hit);
      floors.push({ level, group: g, glass, glassMat, rail, y, h });
    }
    y += h;
  }
  // crown roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 5, 0.9, D + 5), slabMat);
  roof.position.y = y + 0.45;
  const mech = new THREE.Mesh(new THREE.BoxGeometry(W * 0.45, 3, D * 0.5), slabMat);
  mech.position.y = y + 2.4;
  tower.add(roof, mech);
  const towerHeight = y + 3.9;

  // vertical spine on the short sides
  for (const s of [-1, 1]) {
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.8, y - 11.2, 4.5), slabMat);
    spine.position.set(s * (W / 2 + 0.3), 11.2 + (y - 11.2) / 2, 0);
    tower.add(spine);
  }

  // hover overlay + outline
  const hoverMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0xe8f2ff, transparent: true, opacity: 0.38, depthWrite: false }),
  );
  hoverMesh.visible = false;
  hoverMesh.renderOrder = 3;
  const outline = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }),
  );
  outline.visible = false;
  scene.add(hoverMesh, outline);

  function setHover(idx) {
    if (idx == null) { hoverMesh.visible = outline.visible = false; return; }
    const f = floors[idx];
    const sx = W + 0.3, sy = f.h - 0.35, sz = D + 0.3;
    for (const o of [hoverMesh, outline]) {
      o.visible = true;
      o.scale.set(sx, sy, sz);
      o.position.set(0, f.y + 0.35 + sy / 2, 0);
    }
  }

  // interior model shown when a floor slides out
  const interior = apartmentFactory();
  interior.visible = false;
  interior.position.set(-1, 0.36, 0);
  interior.scale.setScalar(0.98);
  // always in the scene (intensity 0) so toggling it doesn't force shader recompiles
  const intLight = new THREE.PointLight(0xffe2b8, 0, 45, 1.4);
  scene.add(intLight);

  function update(t) {
    sky.material.uniforms.uTime.value = t;
  }

  function resize(w, h) {
    reflector.getRenderTarget().setSize(Math.min(1024, w), Math.min(1024, h));
  }

  return { scene, floors, hitMeshes, setHover, interior, intLight, towerHeight, update, resize, hoverMesh, outline };
}
