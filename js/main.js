import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { FEATURES, TYPES } from './data.js';
import { buildTowerScene, TOWER } from './tower.js';
import { buildApartment, animateBuild } from './apartment.js';
import { createWalk } from './walk.js';

// keep animations on real time even when frames drop (slow devices, background tabs)
gsap.ticker.lagSmoothing(0);

const $ = (s) => document.querySelector(s);
const body = document.body;
const isDesktop = () => innerWidth > 860;
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
const loadBar = $('#load-bar');
const setLoad = (p) => { loadBar.style.width = `${p}%`; };

// ---------- Renderer ----------
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);

let mode = 'tower'; // 'tower' | 'apt'
let busy = true;
let tower, towerCam, aptScene, aptCam, aptModel, controls, walk;
let currentIdx = null;
let hoverIdx = null;
let pinned = false;

// Camera rig for the tower view (tweened as a plain object)
const OVER = { px: 0, py: 16, pz: 345, tx: 0, ty: 64, tz: 0, fov: 38 };
const cam = { ...OVER, px: 50, py: 8, pz: 520, ty: 40, fov: 44 };
const parallax = { x: 0, y: 0, tx: 0, ty: 0 };

function applyTowerCam() {
  towerCam.position.set(cam.px + parallax.x * 10, cam.py - parallax.y * 5, cam.pz);
  towerCam.lookAt(cam.tx, cam.ty, cam.tz);
  if (towerCam.fov !== cam.fov) { towerCam.fov = cam.fov; towerCam.updateProjectionMatrix(); }
}

// ---------- Build ----------
async function init() {
  setLoad(10);
  await nextFrame();

  towerCam = new THREE.PerspectiveCamera(OVER.fov, innerWidth / innerHeight, 1, 6000);
  tower = buildTowerScene(renderer);
  setLoad(55);
  await nextFrame();

  // apartment scene
  aptScene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  aptScene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  aptScene.environmentIntensity = 0.55;
  aptScene.add(new THREE.HemisphereLight(0xeef3ff, 0x3a3448, 1.1));
  const key = new THREE.DirectionalLight(0xfff1de, 2.6);
  key.position.set(-14, 26, 14);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -20, right: 20, top: 16, bottom: -16, near: 1, far: 80 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  aptScene.add(key);
  const rim = new THREE.DirectionalLight(0x9fc0ff, 0.9);
  rim.position.set(6, 10, -20);
  aptScene.add(rim);
  const warm = new THREE.PointLight(0xffc98a, 18, 18, 1.8);
  warm.position.set(1, 2.4, -2.5);
  aptScene.add(warm);

  // one model per residence type (A, B, C, PH), built up front
  for (const k of LAYOUT_KEYS) getModel(k);
  useModel('A');

  aptCam = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.5, 400);
  controls = new OrbitControls(aptCam, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 14;
  controls.maxDistance = 70;
  controls.maxPolarAngle = 1.2;
  controls.autoRotateSpeed = 0.7;
  controls.enabled = false;
  walk = createWalk({ camera: aptCam, canvas, gsap, onRoom: (r) => { $('#walk-room').textContent = r?.name ?? ''; } });
  walk.bindStick($('#walk-stick'));
  setLoad(80);
  await nextFrame();

  setTimeOfDay(initialTime(), true);

  // precompile so the first transition doesn't hitch
  const f0 = tower.floors[10];
  const probe = getModel('PH');
  f0.group.add(probe);
  applyTowerCam();
  renderer.compile(tower.scene, towerCam);
  f0.group.remove(probe);
  for (const k of LAYOUT_KEYS) aptScene.add(getModel(k));
  renderer.compile(aptScene, aptCam);
  for (const k of LAYOUT_KEYS) aptScene.remove(getModel(k));
  useModel('A');
  setLoad(100);

  buildList();
  onResize();
  renderer.setAnimationLoop(tick);

  setTimeout(() => $('#loader').classList.add('done'), 250);
  gsap.to(cam, {
    ...OVER, duration: 3.2, ease: 'power3.inOut', delay: 0.3,
    onComplete: () => {
      busy = false;
      // deep link: ?residence=19 or ?residence=PH1 opens that residence
      const want = new URLSearchParams(location.search).get('residence');
      const idx = want ? tower.floors.findIndex((f) => f.level.floorLabel.toLowerCase() === want.toLowerCase()) : -1;
      if (idx >= 0) enterFloor(idx);
    },
  });
}

// ---------- Loop ----------
const clock = new THREE.Clock();
function tick() {
  const dt = clock.getDelta();
  const t = clock.elapsedTime;
  if (busy || mode !== 'tower') parallax.tx = parallax.ty = 0;
  parallax.x += (parallax.tx - parallax.x) * 0.04;
  parallax.y += (parallax.ty - parallax.y) * 0.04;
  if (mode === 'tower') {
    tower.update(t);
    applyTowerCam();
    renderer.render(tower.scene, towerCam);
    placeTip();
  } else if (walk.active) {
    walk.update(dt);
    renderer.render(aptScene, aptCam);
  } else {
    controls.update();
    renderer.render(aptScene, aptCam);
    placePins();
  }
}

// ---------- Tower interaction ----------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tip = $('#tip');

function pick(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, towerCam);
  const hit = raycaster.intersectObjects(tower.hitMeshes, false)[0];
  return hit ? hit.object.userData.floorIdx : null;
}

function statusText(l) {
  return l.status === 'available' ? `Available · From ${l.price}` : l.status === 'reserved' ? 'Reserved' : 'Sold';
}
function specText(l) {
  return `${l.beds} Bed${l.extra} · ${l.baths} Bath · ${l.sf.toLocaleString()} SF`;
}

function setHover(idx) {
  if (idx === hoverIdx) return;
  hoverIdx = idx;
  tower.setHover(idx);
  body.classList.toggle('hovering', idx != null);
  canvas.style.cursor = idx != null ? 'pointer' : '';
  if (idx == null) { tip.classList.remove('show', 'pinned'); pinned = false; return; }
  const l = tower.floors[idx].level;
  $('#tip-floor').textContent = l.floorLabel;
  $('#tip-name').textContent = l.name;
  $('#tip-spec').textContent = specText(l);
  const st = $('#tip-status');
  st.textContent = statusText(l);
  st.className = `pill ${l.status}`;
  tip.classList.add('show');
  placeTip();
}

const v3 = new THREE.Vector3();
function placeTip() {
  if (hoverIdx == null) return;
  const f = tower.floors[hoverIdx];
  const yMid = f.y + 0.35 + (f.h - 0.35) / 2;
  v3.set(TOWER.W / 2, yMid, TOWER.D / 2).project(towerCam);
  let x = ((v3.x + 1) / 2) * innerWidth;
  const y = ((1 - v3.y) / 2) * innerHeight;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  const flip = x + w > innerWidth - 12;
  tip.classList.toggle('flip', flip);
  if (flip) {
    v3.set(-TOWER.W / 2, yMid, TOWER.D / 2).project(towerCam);
    x = ((v3.x + 1) / 2) * innerWidth - w;
    x = Math.max(8, x);
  }
  tip.style.transform = `translate(${x}px, ${y - h / 2}px)`;
}

let downAt = null;
canvas.addEventListener('pointermove', (e) => {
  if (!busy && mode === 'tower') {
    parallax.tx = (e.clientX / innerWidth) * 2 - 1;
    parallax.ty = (e.clientY / innerHeight) * 2 - 1;
  }
  if (mode !== 'tower' || busy || e.pointerType === 'touch' || pinned) return;
  setHover(pick(e));
});
canvas.addEventListener('pointerleave', () => { if (mode === 'tower' && !pinned) setHover(null); });
canvas.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => {
  if (!downAt || mode !== 'tower' || busy) return;
  const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
  downAt = null;
  if (moved > 8) return;
  const idx = pick(e);
  if (e.pointerType === 'touch') {
    if (idx == null) { pinned = false; setHover(null); return; }
    if (pinned && idx === hoverIdx) { enterFloor(idx); return; }
    pinned = false;
    setHover(idx);
    pinned = true;
    tip.classList.add('pinned');
  } else if (idx != null) {
    enterFloor(idx);
  }
});
$('#tip-go').addEventListener('click', () => { if (hoverIdx != null) enterFloor(hoverIdx); });

// ---------- Transitions ----------
const fade = $('#fade');

function floorMid(idx) {
  const f = tower.floors[idx];
  return f.y + f.h / 2;
}

function enterFloor(idx) {
  if (busy) return;
  busy = true;
  pinned = false;
  setHover(null);
  currentIdx = idx;
  const f = tower.floors[idx];
  const ym = floorMid(idx);
  body.dataset.mode = 'transition';

  const tl = gsap.timeline();
  tl.to(cam, { px: 0, py: ym + 2, pz: TOWER.D / 2 + 44, tx: 0, ty: ym, tz: 0, fov: 30, duration: 1.7, ease: 'power3.inOut' });
  tl.add(() => {
    const m = getModel(f.level.typeKey);
    m.position.set(-1, 0.46, 0);
    m.scale.setScalar(0.98);
    f.group.add(m);
    slideModel = m;
    f.glassMat.transparent = true;
    f.glassMat.needsUpdate = true;
    tower.intLight.position.set(0, f.y + 2.6, 16 + 4);
  });
  tl.to(f.group.position, { z: 16, duration: 1.3, ease: 'power2.inOut' }, '+=0.05');
  tl.to(f.glassMat, { opacity: 0.08, duration: 0.9, ease: 'power1.in' }, '<0.25');
  tl.to(tower.intLight, { intensity: 90, duration: 0.9 }, '<');
  tl.to(cam, { px: -8, py: ym + 12, pz: 16 + 34, ty: ym - 0.5, tz: 16, duration: 1.5, ease: 'power2.inOut' }, '<-0.2');
  tl.to(fade, { opacity: 1, duration: 0.5, ease: 'power1.in' }, '-=0.35');
  tl.add(() => showApartment(idx, true));
  tl.to(fade, { opacity: 0, duration: 0.9, ease: 'power1.out' });
}

function resetFloor(idx) {
  const f = tower.floors[idx];
  gsap.killTweensOf(f.group.position);
  gsap.killTweensOf(f.glassMat);
  f.group.position.z = 0;
  f.glassMat.opacity = 1;
  f.glassMat.transparent = false;
  f.glassMat.needsUpdate = true;
  if (slideModel?.parent === f.group) f.group.remove(slideModel);
  slideModel = null;
  tower.intLight.intensity = 0;
}

function aptFit() {
  const w = isDesktop() ? innerWidth - 380 : innerWidth;
  const h = isDesktop() ? innerHeight : innerHeight * 0.54;
  return Math.max(1, 1.7 / (w / h));
}
const ISO = new THREE.Vector3(-15.5, 20, 22.5);
function aptCenter() { return aptModel.userData.center.clone().add(aptModel.position); }
function isoPos() { return ISO.clone().multiplyScalar(aptFit()).add(aptCenter()); }

function showApartment(idx, fromTower) {
  mode = 'apt';
  body.dataset.mode = 'apt';
  controls.enabled = true;
  controls.autoRotate = false;
  setViewButtons('iso');
  if (fromTower) resetFloor(idx);
  useModel(tower.floors[idx].level.typeKey);
  fillPanel(idx);
  controls.target.copy(aptCenter());
  aptCam.position.set(2, 40 * aptFit(), 6);
  gsap.to(aptCam.position, { ...vecObj(isoPos()), duration: 2.4, ease: 'power3.inOut', onComplete: () => { busy = false; } });
  animateBuild(gsap, aptModel, 0.15);
  pinsReady(false);
  setTimeout(() => pinsReady(true), 1900);
}

function backToTower() {
  if (busy || mode !== 'apt') return;
  busy = true;
  const idx = currentIdx;
  gsap.timeline()
    .to(fade, { opacity: 1, duration: 0.45 })
    .add(() => {
      mode = 'tower';
      body.dataset.mode = 'tower';
      stopWalk();
      controls.enabled = false;
      const ym = floorMid(idx);
      Object.assign(cam, { px: 0, py: ym + 2, pz: TOWER.D / 2 + 40, tx: 0, ty: ym, tz: 0, fov: 30 });
    })
    .to(fade, { opacity: 0, duration: 0.6 })
    .to(cam, { ...OVER, duration: 2, ease: 'power3.inOut', onComplete: () => { busy = false; } }, '<0.1');
}

function vecObj(v) { return { x: v.x, y: v.y, z: v.z }; }

// switch floors while staying in the apartment view
function goToFloor(idx) {
  if (idx < 0 || idx >= tower.floors.length || idx === currentIdx) return;
  currentIdx = idx;
  const scroll = $('.panel-scroll');
  gsap.fromTo(scroll, { opacity: 0.2, y: 8 }, { opacity: 1, y: 0, duration: 0.5 });
  const prev = aptModel;
  useModel(tower.floors[idx].level.typeKey);
  fillPanel(idx);
  if (walk.active) {
    // stay on foot: fade into the new residence's front door
    if (aptModel !== prev) {
      gsap.timeline().to(fade, { opacity: 1, duration: 0.3 }).add(() => walk.enter(aptModel)).to(fade, { opacity: 0, duration: 0.5 });
    }
    return;
  }
  animateBuild(gsap, aptModel, 0);
  if (aptModel !== prev) {
    pinsReady(false);
    setTimeout(() => pinsReady(true), 1200);
    gsap.to(controls.target, { ...vecObj(aptCenter()), duration: 0.8 });
    gsap.to(aptCam.position, { ...vecObj(isoPos()), duration: 1.0, ease: 'power2.inOut' });
    setViewButtons('iso');
  }
}

// ---------- Panel ----------
function fillPanel(idx) {
  currentIdx = idx;
  const l = tower.floors[idx].level;
  $('#p-floor').textContent = l.floorLabel;
  $('#p-name').textContent = l.name;
  const st = $('#p-status');
  st.textContent = l.status === 'available' ? 'Available' : l.status === 'reserved' ? 'Reserved' : 'Sold';
  st.className = `pill ${l.status}`;
  $('#p-beds').textContent = `${l.beds}${l.extra ? '+' : ''}`;
  $('#p-baths').textContent = l.baths;
  $('#p-sf').textContent = `${l.sf.toLocaleString()} SF`;
  $('#p-ter').textContent = `${l.terrace.toLocaleString()} SF`;
  $('#p-price').textContent = l.status === 'sold' ? 'Sold' : l.price;
  $('#p-blurb').textContent = l.blurb;
  $('#floor-up').disabled = idx >= tower.floors.length - 1;
  $('#floor-down').disabled = idx <= 0;
}

const roomsEl = $('#rooms');
function renderRooms(rooms) {
  roomsEl.innerHTML = '';
  rooms.forEach((r, i) => {
    const li = document.createElement('li');
    li.innerHTML = `${r.name}<span>${r.dims}</span>`;
    li.addEventListener('mouseenter', () => highlightPin(i, true));
    li.addEventListener('mouseleave', () => highlightPin(i, false));
    roomsEl.appendChild(li);
  });
}
$('#features').innerHTML = FEATURES.map((f) => `<li>${f}</li>`).join('');

$('#back').addEventListener('click', backToTower);
$('#floor-up').addEventListener('click', () => goToFloor(currentIdx + 1));
$('#floor-down').addEventListener('click', () => goToFloor(currentIdx - 1));

// view presets
function setViewButtons(v) {
  document.querySelectorAll('#views button').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
  body.classList.toggle('plan', v === 'plan');
}
$('#views').addEventListener('click', (e) => {
  const v = e.target.closest('button')?.dataset.view;
  if (!v) return;
  if (busy) return;
  if (v === 'walk') { if (!walk.active) startWalk(); return; }
  if (walk.active) { stopWalk(v); return; }
  if (v === 'spin') {
    controls.autoRotate = !controls.autoRotate;
    e.target.classList.toggle('on', controls.autoRotate);
    return;
  }
  controls.autoRotate = false;
  setViewButtons(v);
  const c = aptCenter();
  const to = v === 'plan' ? new THREE.Vector3(c.x, 38 * aptFit(), c.z + 0.6) : isoPos();
  gsap.to(aptCam.position, { ...vecObj(to), duration: 1.4, ease: 'power3.inOut' });
});

// ---------- Walk mode ----------
function startWalk() {
  busy = true;
  controls.autoRotate = false;
  setViewButtons('walk');
  gsap.timeline()
    .to(fade, { opacity: 1, duration: 0.45 })
    .add(() => {
      controls.enabled = false;
      walk.enter(aptModel);
      aptScene.background = new THREE.Color([0xbcd3ea, 0xe9b99c, 0x0f1c3a][Math.round(tod.t)]);
      body.classList.add('walking');
    })
    .to(fade, { opacity: 0, duration: 0.7, onComplete: () => { busy = false; } });
}
// leave walk mode; `then` picks the camera preset to return to (iso | plan)
function stopWalk(then) {
  if (!walk?.active) return;
  if (!then) { walk.exit(); aptScene.background = null; body.classList.remove('walking'); return; }
  busy = true;
  gsap.timeline()
    .to(fade, { opacity: 1, duration: 0.4 })
    .add(() => {
      walk.exit();
      aptScene.background = null;
      body.classList.remove('walking');
      controls.enabled = true;
      controls.target.copy(aptCenter());
      const c = aptCenter();
      const view = then === 'plan' ? 'plan' : 'iso';
      setViewButtons(view);
      aptCam.position.copy(view === 'plan' ? new THREE.Vector3(c.x, 38 * aptFit(), c.z + 0.6) : isoPos());
      aptCam.updateProjectionMatrix();
    })
    .to(fade, { opacity: 0, duration: 0.6, onComplete: () => { busy = false; } });
}
$('#walk-exit').addEventListener('click', () => stopWalk('iso'));

// ---------- Room pins ----------
let pins = [];
function buildPins(rooms) {
  const wrap = $('#labels');
  wrap.innerHTML = '';
  pins = [];
  rooms.forEach((r, i) => {
    const el = document.createElement('div');
    el.className = 'pin';
    el.innerHTML = `<div class="pin-label">${r.name}<small>${r.dims}</small></div><div class="pin-stem"></div><div class="pin-dot"></div>`;
    el.addEventListener('mouseenter', () => roomsEl.children[i].classList.add('on'));
    el.addEventListener('mouseleave', () => roomsEl.children[i].classList.remove('on'));
    wrap.appendChild(el);
    pins.push({ el, local: new THREE.Vector3(...r.pos) });
  });
}
function pinsReady(on) { pins.forEach((p) => p.el.classList.toggle('ready', on)); }
function highlightPin(i, on) { pins[i]?.el.classList.toggle('on', on); }
const pv = new THREE.Vector3();
function placePins() {
  for (const p of pins) {
    pv.copy(p.local);
    aptModel.localToWorld(pv);
    pv.project(aptCam);
    const x = ((pv.x + 1) / 2) * innerWidth;
    const y = ((1 - pv.y) / 2) * innerHeight;
    p.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    p.el.style.visibility = pv.z > 1 ? 'hidden' : 'visible';
  }
}

// ---------- Layout models ----------
const LAYOUT_KEYS = ['A', 'B', 'C', 'PH'];
const models = {};
let slideModel = null;
function getModel(type) {
  return (models[type] ??= buildApartment(type));
}
// put the model for `type` in the apartment scene and refresh its room list + pins
function useModel(type) {
  const m = getModel(type);
  if (aptModel && aptModel !== m) aptScene.remove(aptModel);
  m.position.set(-1, 0, 0);
  m.scale.setScalar(1);
  aptScene.add(m);
  if (aptModel !== m) {
    aptModel = m;
    renderRooms(m.userData.rooms);
    buildPins(m.userData.rooms);
  }
}

// ---------- Drawer (residence list) ----------
const drawer = $('#drawer');
let filter = 'all';
function buildList() {
  const rows = tower.floors
    .map((f, idx) => ({ l: f.level, idx }))
    .filter(({ l }) => filter === 'all' || (filter === 'available' ? l.status === 'available' : l.typeKey === filter))
    .reverse();
  $('#list-body').innerHTML = rows.map(({ l, idx }) => `
    <tr data-idx="${idx}" class="${l.status === 'sold' ? 'sold-row' : ''}">
      <td>${l.floorLabel}</td>
      <td>${l.name}<br><small style="color:#6b7280">${l.beds} Bed${l.extra} · ${l.baths} Bath</small></td>
      <td>${l.sf.toLocaleString()}</td>
      <td>${l.status === 'sold' ? '—' : l.price}</td>
      <td><span class="st ${l.status}">${l.status}</span></td>
    </tr>`).join('');
  document.querySelectorAll('#filters button').forEach((b) => b.classList.toggle('on', b.dataset.filter === filter));
}
$('#filters').addEventListener('click', (e) => {
  const f = e.target.closest('button')?.dataset.filter;
  if (!f) return;
  filter = f;
  buildList();
});
$('#list-body').addEventListener('click', (e) => {
  const tr = e.target.closest('tr');
  if (!tr) return;
  const idx = Number(tr.dataset.idx);
  closeAll();
  if (mode === 'apt') goToFloor(idx);
  else setTimeout(() => enterFloor(idx), 350);
});
function openDrawer(title, f) {
  filter = f;
  $('#drawer-title').textContent = title;
  buildList();
  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
}

// ---------- Modal ----------
const modal = $('#modal');
function openModal(tplId) {
  const content = $('#modal-content');
  content.innerHTML = '';
  content.appendChild($(tplId).content.cloneNode(true));
  const form = content.querySelector('form');
  if (form) {
    if (mode === 'apt' && currentIdx != null) {
      const l = tower.floors[currentIdx].level;
      content.querySelector('#contact-ctx').textContent = `Regarding Floor ${l.floorLabel} · ${l.name}. A residence advisor will arrange a private tour of the sales gallery.`;
      form.interest.value = l.typeKey === 'PH' ? 'Penthouse' : TYPES[l.typeKey].name;
    }
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      form.hidden = true;
      content.querySelector('.thanks').hidden = false;
    });
  }
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
}
function closeAll() {
  drawer.classList.remove('open');
  modal.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  modal.setAttribute('aria-hidden', 'true');
}
document.addEventListener('click', (e) => {
  const open = e.target.closest('[data-open]')?.dataset.open;
  if (open === 'residences') openDrawer('Residences', 'all');
  else if (open === 'penthouses') openDrawer('Penthouses', 'PH');
  else if (open === 'amenities') openModal('#tpl-amenities');
  else if (open === 'contact') openModal('#tpl-contact');
  if (e.target.closest('[data-close]') || e.target === modal) closeAll();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (modal.classList.contains('open') || drawer.classList.contains('open')) closeAll();
    else if (walk.active) stopWalk('iso');
    else if (mode === 'apt') backToTower();
  }
  if (mode === 'apt' && !walk.active && !modal.classList.contains('open')) {
    if (e.key === 'ArrowUp') goToFloor(currentIdx + 1);
    if (e.key === 'ArrowDown') goToFloor(currentIdx - 1);
  }
});
$('#home-link').addEventListener('click', (e) => { e.preventDefault(); closeAll(); backToTower(); });

if (matchMedia('(pointer: coarse)').matches) {
  $('#hint span:last-child').textContent = 'Tap a floor to preview · Tap again to step inside';
}

// ---------- Time of day ----------
const TOD_KEY = 'mareva-time';
const tod = { t: 0 };
const todButtons = document.querySelectorAll('#tod button');
function markTod(t) { todButtons.forEach((b) => b.classList.toggle('on', Number(b.dataset.t) === t)); }
function setTimeOfDay(target, instant = false) {
  markTod(target);
  try { localStorage.setItem(TOD_KEY, String(target)); } catch { /* private mode */ }
  gsap.killTweensOf(tod);
  if (instant) {
    tod.t = target;
    tower.setTime(target, renderer);
    tower.refreshEnv();
    return;
  }
  let rebaked = false;
  gsap.to(tod, {
    t: target, duration: 2.4 * Math.max(0.5, Math.abs(target - tod.t)), ease: 'power2.inOut',
    onUpdate: () => {
      tower.setTime(tod.t, renderer);
      // re-bake reflections once halfway so glass doesn't lag far behind the sky
      if (!rebaked && Math.abs(tod.t - target) < 0.5) { rebaked = true; tower.refreshEnv(); }
    },
    onComplete: () => tower.refreshEnv(),
  });
}
todButtons.forEach((b) => b.addEventListener('click', () => setTimeOfDay(Number(b.dataset.t))));
function initialTime() {
  const q = new URLSearchParams(location.search).get('time');
  const fromQuery = { day: 0, dusk: 1, night: 2 }[q];
  if (fromQuery != null) return fromQuery;
  const saved = Number(localStorage.getItem(TOD_KEY));
  return [0, 1, 2].includes(saved) ? saved : 0;
}

// ---------- Resize ----------
function onResize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  towerCam.aspect = w / h;
  towerCam.updateProjectionMatrix();
  aptCam.aspect = w / h;
  if (isDesktop()) aptCam.setViewOffset(w, h, 190, 0, w, h);
  else aptCam.setViewOffset(w, h, 0, h * 0.2, w, h);
  aptCam.updateProjectionMatrix();
  tower.resize(w, h);
}
addEventListener('resize', () => aptCam && onResize());

init().catch((err) => {
  console.error(err);
  $('#loader p').textContent = 'WebGL is required to view this experience.';
});
