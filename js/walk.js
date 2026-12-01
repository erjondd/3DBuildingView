import * as THREE from 'three';

// First-person walkthrough for an apartment model.
// Drag to look · WASD / arrows to move (Shift to hurry) · click the floor to walk there · joystick on touch.
const EYE = 1.62;
const RADIUS = 0.32;
const SPEED = 1.9;
const RUN = 3.8;
const RAY_HEIGHTS = [0.3, 1.15];

export function createWalk({ camera, canvas, gsap, onRoom }) {
  const state = {
    active: false,
    model: null,
    colliders: [],
    pos: new THREE.Vector3(),
    yaw: 0,
    pitch: -0.05,
    keys: new Set(),
    stick: { x: 0, y: 0 },
    bob: 0,
    room: null,
  };
  const ray = new THREE.Raycaster();
  const tmp = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const side = new THREE.Vector3();
  const ndc = new THREE.Vector2();
  let glide = null;

  // ---- model setup ----
  function prepare(model) {
    const ud = model.userData;
    ud.ceiling.visible = true;
    // raise the cutaway walls to full height so the rooms close in around you
    for (const w of ud.walls) {
      const h = w.userData.h;
      if (h && h < ud.wallH && h > 2.3) w.scale.y = ud.wallH / h;
      else if (h && h < 1.2) w.scale.y = ud.wallH / h;
    }
    if (!ud.colliders) {
      ud.colliders = [];
      model.traverse((o) => { if (o.isMesh && o !== ud.ceiling && o.visible) ud.colliders.push(o); });
    }
    state.colliders = ud.colliders;
  }
  function restore(model) {
    const ud = model.userData;
    ud.ceiling.visible = false;
    for (const w of ud.walls) if (w.userData.h) w.scale.y = 1;
  }

  function enter(model) {
    if (state.model && state.model !== model) restore(state.model);
    state.model = model;
    prepare(model);
    model.updateMatrixWorld(true);
    const s = model.userData.start;
    state.pos.set(s.x, 0, s.z).add(model.position);
    state.yaw = s.yaw;
    state.pitch = -0.05;
    state.keys.clear();
    state.room = null;
    state.active = true;
    camera.fov = 68;
    camera.near = 0.05;
    camera.updateProjectionMatrix();
    apply(0);
  }
  function exit() {
    if (!state.active) return;
    state.active = false;
    glide?.kill();
    if (state.model) restore(state.model);
    camera.fov = 32;
    camera.near = 0.5;
    camera.updateProjectionMatrix();
  }

  // ---- collision ----
  function blocked(dx, dz, dist) {
    dir.set(dx, 0, dz).normalize();
    side.set(-dir.z, 0, dir.x);
    ray.far = dist + RADIUS;
    for (const h of RAY_HEIGHTS) {
      for (const o of [-0.8, 0, 0.8]) {
        tmp.copy(state.pos).addScaledVector(side, o * RADIUS);
        tmp.y = h;
        ray.set(tmp, dir);
        if (ray.intersectObjects(state.colliders, false).length) return true;
      }
    }
    return false;
  }
  function clampToBounds() {
    const b = state.model.userData.bounds, p = state.model.position;
    state.pos.x = THREE.MathUtils.clamp(state.pos.x, b.x0 + p.x + RADIUS, b.x1 + p.x - RADIUS);
    state.pos.z = THREE.MathUtils.clamp(state.pos.z, b.z0 + p.z + RADIUS, b.z1 + p.z - RADIUS);
  }
  function move(mx, mz) {
    if (mx && !blocked(Math.sign(mx), 0, Math.abs(mx))) state.pos.x += mx;
    if (mz && !blocked(0, Math.sign(mz), Math.abs(mz))) state.pos.z += mz;
    clampToBounds();
  }

  // ---- per frame ----
  function update(dt) {
    if (!state.active) return;
    dt = Math.min(dt, 0.1);
    const k = state.keys;
    let f = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0);
    let r = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0);
    const turn = (k.has('arrowleft') ? 1 : 0) - (k.has('arrowright') ? 1 : 0);
    state.yaw += turn * 1.8 * dt;
    f += -state.stick.y;
    r += state.stick.x;
    const mag = Math.hypot(f, r);
    if (mag > 0.05) {
      glide?.kill(); glide = null;
      const sp = (k.has('shift') ? RUN : SPEED) * Math.min(1, mag) * dt;
      f /= Math.max(1, mag); r /= Math.max(1, mag);
      const sy = Math.sin(state.yaw), cy = Math.cos(state.yaw);
      // forward is -z at yaw 0
      move((-sy * f + cy * r) * sp, (-cy * f - sy * r) * sp);
      state.bob += dt * (k.has('shift') ? 11 : 8);
    }
    apply(dt);
  }
  function apply() {
    const bobY = Math.sin(state.bob) * 0.025;
    camera.position.set(state.pos.x, EYE + bobY, state.pos.z);
    camera.rotation.set(state.pitch, state.yaw, 0, 'YXZ');
    // which room are we standing in? nearest room label wins
    const rooms = state.model.userData.rooms, p = state.model.position;
    const lz = state.pos.z - p.z;
    let best = null, bd = Infinity;
    for (const rm of rooms) {
      // rooms with an explicit area (the terrace) own everything past their edge
      if (rm.area) { if (lz > rm.area.z0) { best = rm; break; } continue; }
      const d = Math.hypot(rm.pos[0] + p.x - state.pos.x, rm.pos[2] + p.z - state.pos.z);
      if (d < bd) { bd = d; best = rm; }
    }
    if (best !== state.room) { state.room = best; onRoom?.(best); }
  }

  // ---- input ----
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!state.active || e.target !== canvas) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!state.active || !drag || drag.id !== e.pointerId) return;
    const s = e.pointerType === 'touch' ? 0.006 : 0.0042;
    state.yaw += (e.clientX - drag.x) * s;
    state.pitch = THREE.MathUtils.clamp(state.pitch + (e.clientY - drag.y) * s, -1.2, 1.1);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const end = (e) => {
    if (!state.active || !drag || drag.id !== e.pointerId) return;
    const moved = Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy);
    drag = null;
    if (moved < 6 && e.type === 'pointerup') walkTo(e);
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  // click a spot on the floor to glide there
  function walkTo(e) {
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    ray.far = 60;
    const hit = ray.intersectObject(state.model, true)[0];
    if (!hit || hit.object === state.model.userData.ceiling) return;
    tmp.copy(hit.point);
    if (tmp.y > 0.6) return; // clicked furniture or a wall, not floor
    const dx = tmp.x - state.pos.x, dz = tmp.z - state.pos.z;
    let dist = Math.hypot(dx, dz);
    if (dist < 0.3) return;
    // stop short of anything in the way
    dir.set(dx, 0, dz).normalize();
    ray.far = dist + RADIUS;
    let stop = dist;
    for (const h of RAY_HEIGHTS) {
      ray.set(new THREE.Vector3(state.pos.x, h, state.pos.z), dir);
      const block = ray.intersectObjects(state.colliders, false)[0];
      if (block) stop = Math.min(stop, block.distance - RADIUS - 0.05);
    }
    if (stop < 0.2) return;
    const to = { x: state.pos.x + dir.x * stop, z: state.pos.z + dir.z * stop };
    glide?.kill();
    glide = gsap.to(state.pos, {
      ...to, duration: Math.min(3, 0.5 + stop / 2.6), ease: 'power2.inOut',
      onUpdate: () => { state.bob += 0.12; clampToBounds(); },
    });
    showRipple(e.clientX, e.clientY);
  }
  function showRipple(x, y) {
    const el = document.createElement('div');
    el.className = 'walk-ripple';
    el.style.left = `${x}px`; el.style.top = `${y}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 700);
  }

  addEventListener('keydown', (e) => {
    if (!state.active || e.target.closest?.('input, textarea')) return;
    const key = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      state.keys.add(key);
      e.preventDefault();
    }
  });
  addEventListener('keyup', (e) => state.keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => state.keys.clear());

  // touch joystick
  function bindStick(el) {
    const knob = el.querySelector('span');
    let id = null;
    const set = (e) => {
      const r = el.getBoundingClientRect();
      const R = r.width / 2;
      let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R;
      const m = Math.hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
      state.stick.x = x; state.stick.y = y;
      knob.style.transform = `translate(${x * R * 0.55}px, ${y * R * 0.55}px)`;
    };
    el.addEventListener('pointerdown', (e) => { id = e.pointerId; el.setPointerCapture(id); set(e); e.preventDefault(); });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e); });
    const stop = (e) => {
      if (e.pointerId !== id) return;
      id = null; state.stick.x = state.stick.y = 0; knob.style.transform = '';
    };
    el.addEventListener('pointerup', stop);
    el.addEventListener('pointercancel', stop);
  }

  return { enter, exit, update, bindStick, get active() { return state.active; }, state };
}
