import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildOutdoor } from './world.js';

// Tello coordinates: x forward, y left, z up, in cm. three.js: X = x, Y = z, Z = -y, in metres.
const CM = 0.01;
const toV = (x, y, z) => new THREE.Vector3(x * CM, z * CM, -y * CM);
export const DRONE_COLORS = [0xe74c3c, 0x27ae60, 0x2e86de, 0xf1c40f];
export const LED = { red: 0xff2a2a, green: 0x22ff55, blue: 0x2a6bff, yellow: 0xffe02a, purple: 0xb53cff, cyan: 0x2af0ff, white: 0xffffff, orange: 0xff8a1a };
export const BOX = { half: 250, ceil: 300, floor: 20 };

// Beaufort wind speeds are the WMO ranges; "drift" and "drain" are the
// simulator's own teaching values, not measurements of a real Tello.
export const SCENARIOS = {
  lab:   { key: 'SC_LAB',   outdoor: false, bf: 0, ms: '',          drift: 0,  drain: 1.0,  rain: 0, storm: false },
  clear: { key: 'SC_CLEAR', outdoor: true,  bf: 1, ms: '0.5–1.5',   drift: 1,  drain: 1.0,  rain: 0, storm: false },
  bf3:   { key: 'SC_BF3',   outdoor: true,  bf: 3, ms: '3.4–5.4',   drift: 5,  drain: 1.15, rain: 0, storm: false },
  bf5:   { key: 'SC_BF5',   outdoor: true,  bf: 5, ms: '8.0–10.7',  drift: 14, drain: 1.45, rain: 0, storm: false },
  bf7:   { key: 'SC_BF7',   outdoor: true,  bf: 7, ms: '13.9–17.1', drift: 32, drain: 1.9,  rain: 0, storm: false },
  rain:  { key: 'SC_RAIN',  outdoor: true,  bf: 3, ms: '3.4–5.4',   drift: 4,  drain: 1.25, rain: 1, storm: false },
  storm: { key: 'SC_STORM', outdoor: true,  bf: 8, ms: '17.2–20.7', drift: 45, drain: 2.2,  rain: 2, storm: true },
};

const HOVER_RPM = 15000;             // simulated, for comparing the rotors with each other
const DRAIN_PER_S = 100 / (13 * 60); // about 13 minutes of hovering on a full battery

export class Sim {
  constructor(container) {
    this.container = container;
    this.onEvent = () => {};
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.05, 4000);
    this.camera.position.set(-3.2, 1.8, 3.2);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.8, 1.15, -0.8);
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.maxDistance = 40;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.5); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 1.5); this.sun.position.set(30, 60, 20); this.scene.add(this.sun);
    this.time = 0; this.simSpeed = 1; this.follow = false; this.followId = 1;
    this.trailOn = true; this.lightsOn = false; this.photoBg = null; this.flash = 0;
    this.buildField();
    this.lab = this.buildLab();
    this.outdoor = null;
    this.buildRain();
    this.drones = [];
    this.sc = SCENARIOS.lab; this.windAngle = 0;
    this.rings = []; this.poles = [];
    this.setDroneCount(1);
    this.setCourse('none');
    this.setScenario('lab');
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ------------------------------------------------------------------ world
  buildField() {
    const g = new THREE.Group();
    this.grid = new THREE.GridHelper(6, 24, 0x6b7a8f, 0x9aa7b5); this.grid.position.y = 0.003; g.add(this.grid);
    const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(5, 3, 5)), new THREE.LineBasicMaterial({ color: 0x7f8c8d, transparent: true, opacity: 0.45 }));
    box.position.y = 1.5; g.add(box);
    const ax = (dir, col) => g.add(new THREE.ArrowHelper(dir, new THREE.Vector3(0, 0.01, 0), 0.7, col, 0.1, 0.05));
    ax(new THREE.Vector3(1, 0, 0), 0xe74c3c); ax(new THREE.Vector3(0, 0, -1), 0x27ae60);
    this.scene.add(g);
    this.obstacles = new THREE.Group(); this.scene.add(this.obstacles);
  }

  buildLab() {
    const g = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ color: 0xc9ced3 }));
    floor.rotation.x = -Math.PI / 2; g.add(floor);
    const walls = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 10), new THREE.MeshStandardMaterial({ color: 0xeef1f4, side: THREE.BackSide }));
    walls.position.y = 2; g.add(walls);
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.3), new THREE.MeshStandardMaterial({ color: 0x7f8c8d }));
    frame.position.set(4.99, 1.6, 0); frame.rotation.y = -Math.PI / 2; g.add(frame);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.2), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    board.position.set(4.98, 1.6, 0); board.rotation.y = -Math.PI / 2; g.add(board);
    for (const z of [-3.5, 3.5]) {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.75, 0.7), new THREE.MeshStandardMaterial({ color: 0xb08d63 }));
      desk.position.set(-4.0, 0.375, z); g.add(desk);
    }
    this.scene.add(g);
    return g;
  }

  buildRain() {
    const N = 5000;
    this.rainPos = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * 16, y = Math.random() * 9, z = (Math.random() - 0.5) * 16;
      this.rainPos.set([x, y, z, x, y + 0.22, z], i * 6);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    this.rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xaebfd0, transparent: true, opacity: 0.55 }));
    this.rain.frustumCulled = false; this.rain.visible = false;
    this.scene.add(this.rain);
  }

  setScenario(key) {
    const sc = SCENARIOS[key] || SCENARIOS.lab;
    this.sc = sc; this.scKey = key;
    if (sc.outdoor && !this.outdoor) { this.outdoor = buildOutdoor(THREE); this.scene.add(this.outdoor.group); }
    this.lab.visible = !sc.outdoor;
    this.windAngle = key === 'lab' ? 0 : Math.PI * 0.75 + (Math.random() - 0.5) * 0.8; // direction the wind blows towards
    if (this.outdoor) {
      this.outdoor.group.visible = sc.outdoor;
      this.outdoor.acropolis.visible = sc.outdoor && !this.photoBg;
      this.outdoor.setSky(sc.storm ? 'storm' : sc.rain ? 'rain' : 'clear');
      this.outdoor.setWind(this.windAngle, sc.bf);
    }
    this.rain.visible = sc.rain > 0;
    this.applyBackground();
    const dark = sc.storm ? 0.45 : sc.rain ? 0.75 : 1;
    this.baseHemi = 1.5 * dark;
    this.hemi.intensity = this.baseHemi; this.sun.intensity = 1.5 * dark * (sc.rain ? 0.5 : 1);
    this.nextFlash = this.time + 3;
  }

  applyBackground() {
    const sc = this.sc;
    if (this.photoBg) { this.scene.background = this.photoBg; this.scene.fog = null; return; }
    if (!sc.outdoor) { this.scene.background = new THREE.Color(0xdfe4ea); this.scene.fog = null; return; }
    this.scene.background = null; // the sky dome is drawn
    const fogCol = sc.storm ? 0x4a525c : sc.rain ? 0x9aa5b0 : 0xcfdde8;
    this.scene.fog = new THREE.Fog(fogCol, sc.rain ? 60 : 300, sc.storm ? 900 : sc.rain ? 1400 : 3500);
  }

  setPhotoBackground(img) {
    if (this.photoBg) this.photoBg.dispose();
    this.photoBg = null;
    if (img) {
      this.photoBg = new THREE.Texture(img);
      this.photoBg.colorSpace = THREE.SRGBColorSpace;
      this.photoBg.needsUpdate = true;
    }
    if (this.outdoor) this.outdoor.acropolis.visible = this.sc.outdoor && !this.photoBg;
    this.applyBackground();
  }

  setCourse(kind) {
    this.course = kind;
    this.obstacles.clear();
    this.rings = []; this.poles = [];
    if (kind === 'rings') {
      // a ring counts when a drone crosses its plane inside the ring, in order 1, 2, 3
      const defs = [{ x: 100, y: 0, z: 100, n: 'x' }, { x: 200, y: -80, z: 100, n: 'y' }, { x: 100, y: -150, z: 140, n: 'x' }];
      defs.forEach((d, i) => {
        const mat = new THREE.MeshStandardMaterial({ color: 0x3498db, emissive: 0x000000 });
        const m = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.03, 12, 48), mat);
        m.position.copy(toV(d.x, d.y, d.z));
        if (d.n === 'x') m.rotation.y = Math.PI / 2;
        this.obstacles.add(m);
        const label = makeLabel(String(i + 1), '#ffffff', '#2c3e50');
        label.position.copy(toV(d.x, d.y, d.z + 50)); label.scale.set(0.22, 0.22, 1);
        this.obstacles.add(label);
        const hgt = d.z * CM - 0.35;
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, hgt, 8), new THREE.MeshStandardMaterial({ color: 0x7f8c8d }));
        stand.position.copy(toV(d.x, d.y, 0)); stand.position.y = hgt / 2; this.obstacles.add(stand);
        this.rings.push({ ...d, r: 35, mesh: m, passed: false });
      });
    } else if (kind === 'slalom') {
      [[70, 0], [140, -10], [210, 0]].forEach(([x, y], i) => {
        for (let k = 0; k < 10; k++) {
          const st = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 16), new THREE.MeshStandardMaterial({ color: (k + i) % 2 ? 0xffffff : 0xe74c3c }));
          st.position.copy(toV(x, y, 12.5 + k * 25)); this.obstacles.add(st);
        }
        this.poles.push({ x, y, r: 6, h: 250 });
      });
    }
    this.resetMission();
  }

  resetMission() {
    this.ringNext = 0; this.missionStart = null; this.missionDone = false;
    this.rings.forEach((r, i) => { r.passed = false; this.paintRing(r, i); });
  }

  paintRing(r, i) {
    const m = r.mesh.material;
    if (r.passed) { m.color.set(0x2ecc71); m.emissive.set(0x1e8449); }
    else if (i === this.ringNext) { m.color.set(0xf1c40f); m.emissive.set(0x7d6608); }
    else { m.color.set(0x3498db); m.emissive.set(0x000000); }
  }

  // ------------------------------------------------------------------ drones
  setDroneCount(n) {
    this.drones.forEach((D) => this.scene.remove(D.group, D.trailLine, D.padMesh, D.shadow));
    this.drones = [];
    for (let i = 0; i < n; i++) this.drones.push(this.makeDrone(i + 1));
    this.reset();
  }

  makeDrone(id) {
    const col = DRONE_COLORS[id - 1];
    const D = { id, color: col, pad: { x: 0, y: 60 * (id - 1) } };
    // landing pad with the drone number
    const pad = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.22, 40), new THREE.MeshStandardMaterial({ color: 0x2c3e50 }));
    disc.rotation.x = -Math.PI / 2; pad.add(disc);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.19, 0.22, 40), new THREE.MeshStandardMaterial({ color: col }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.001; pad.add(ring);
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: labelTexture(String(id), '#ffffff', null), transparent: true }));
    num.rotation.x = -Math.PI / 2; num.rotation.z = Math.PI / 2; num.position.set(-0.12, 0.002, 0); pad.add(num);
    pad.position.copy(toV(D.pad.x, D.pad.y, 0)); pad.position.y = 0.004;
    this.scene.add(pad); D.padMesh = pad;

    // the drone
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.09), new THREE.MeshStandardMaterial({ color: 0xecf0f1 })));
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.012, 0.092), new THREE.MeshStandardMaterial({ color: col }));
    stripe.position.y = 0.012; g.add(stripe);
    const cam = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.03), new THREE.MeshStandardMaterial({ color: 0x2c3e50 }));
    cam.position.set(0.055, 0, 0); g.add(cam);
    const guard = new THREE.MeshStandardMaterial({ color: 0x95a5a6 });
    const propMat = new THREE.MeshStandardMaterial({ color: 0x34495e });
    D.props = []; D.leds = [];
    // rotors: front-right, front-left, rear-right, rear-left; spin +1 = clockwise seen from above
    const rotors = [[0.07, 0.07, -1], [0.07, -0.07, 1], [-0.07, 0.07, 1], [-0.07, -0.07, -1]];
    D.spin = rotors.map((r) => r[2]);
    for (const [x, z] of rotors) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.01, 0.012), guard); arm.position.set(x / 2, 0.01, z / 2); arm.rotation.y = Math.atan2(-z, x); g.add(arm);
      const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.004, 6, 24), guard); ringM.rotation.x = Math.PI / 2; ringM.position.set(x, 0.02, z); g.add(ringM);
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.003, 0.012), propMat); p.position.set(x, 0.025, z); g.add(p); D.props.push(p);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.01, 10, 8), new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0x000000 }));
      led.position.set(x * 0.8, -0.006, z * 0.8); g.add(led); D.leds.push(led);
    }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.03, 8), new THREE.MeshStandardMaterial({ color: col }));
    nose.rotation.z = -Math.PI / 2; nose.position.set(0.075, 0.025, 0); g.add(nose);
    D.glow = new THREE.PointLight(0xffffff, 0, 1.8); D.glow.position.y = -0.03; g.add(D.glow);
    D.cam = new THREE.PerspectiveCamera(70, 4 / 3, 0.02, 3000);
    D.cam.position.set(0.07, 0.01, 0); D.cam.rotation.y = -Math.PI / 2; g.add(D.cam);
    g.scale.setScalar(1.6);
    D.group = g; this.scene.add(g);

    // shadow blob: helps to judge the height
    D.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
    D.shadow.rotation.x = -Math.PI / 2; this.scene.add(D.shadow);

    D.trail = 0;
    D.trailGeom = new THREE.BufferGeometry();
    D.trailGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6000 * 3), 3));
    D.trailLine = new THREE.Line(D.trailGeom, new THREE.LineBasicMaterial({ color: col }));
    D.trailLine.frustumCulled = false; this.scene.add(D.trailLine);
    return D;
  }

  reset() {
    for (const D of this.drones) {
      D.s = { x: 0, y: 0, z: 0, yaw: 0, airborne: false, speed: 50, battery: 100 };
      D.drift = { x: 0, y: 0, z: 0 }; D.vel = { x: 0, y: 0, z: 0, yaw: 0 }; D.prevYaw = null;
      D.rpm = [0, 0, 0, 0]; D.anim = null; D.flip = null;
      D.crashed = false; D.fall = null; D.forcedLanding = false; D.lowWarned = false;
      D.led = null; D.trail = 0; D.trailGeom.setDrawRange(0, 0);
      this.place(D);
    }
    this.resetMission();
  }

  world(D) {
    return { x: D.pad.x + D.s.x + D.drift.x, y: D.pad.y + D.s.y + D.drift.y, z: Math.max(0, D.s.z + D.drift.z) };
  }

  ledColor(D) {
    if (D.crashed) return null;
    if (D.led === 'own') return D.color;
    if (D.led) return LED[D.led];
    return this.lightsOn ? D.color : null;
  }

  place(D) {
    const w = this.world(D);
    const p = toV(w.x, w.y, w.z); p.y += 0.02;
    D.group.position.copy(p);
    // lean in the direction of travel and into the wind
    const yr = D.s.yaw * Math.PI / 180, c = Math.cos(yr), s = Math.sin(yr);
    const wind = this.windVec();
    const vx = D.vel.x - wind.x * 0.6, vy = D.vel.y - wind.y * 0.6;
    const vf = vx * c - vy * s, vl = vx * s + vy * c;
    const air = D.s.airborne && !D.fall;
    D.pitch = air ? clamp(-vf * 0.004, -0.35, 0.35) : 0;
    D.roll = air ? clamp(-vl * 0.004, -0.35, 0.35) : 0;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -yr, 0));
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), D.pitch));
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), D.roll));
    if (D.flip) q.multiply(new THREE.Quaternion().setFromAxisAngle(D.flip.axis, D.flip.angle));
    if (D.crashed && !D.s.airborne) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 1.2));
    D.group.quaternion.copy(q);
    D.shadow.position.set(p.x, 0.006, p.z);
    const h = w.z / 100;
    D.shadow.scale.setScalar(1 + h * 0.4); D.shadow.material.opacity = Math.max(0.06, 0.28 - h * 0.07);
    const lc = this.ledColor(D);
    D.leds.forEach((l) => { l.material.emissive.set(lc ?? 0x000000); l.material.color.set(lc ?? 0x333333); });
    D.glow.color.set(lc ?? 0xffffff); D.glow.intensity = lc ? 1.2 : 0;
  }

  windVec() {
    const d = this.sc.drift;
    return { x: Math.cos(this.windAngle) * d, y: Math.sin(this.windAngle) * d };
  }

  // ------------------------------------------------------------------ loop
  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  frame() {
    const rdt = Math.min(this.clock.getDelta(), 0.1);
    this.tick(rdt);
    this.renderer.render(this.scene, this.camera);
  }

  tick(rdt) {
    const dt = rdt * this.simSpeed;
    this.time += dt;
    for (const D of this.drones) this.stepDrone(D, dt, rdt);
    this.checkCollisions();
    this.stepWeather(dt, rdt);
    this.stepConfetti(rdt);
    if (this.follow) {
      const D = this.drones[this.followId - 1] || this.drones[0];
      this.controls.target.lerp(D.group.position, 0.08);
    }
    this.controls.update();
  }

  stepDrone(D, dt, rdt) {
    const before = this.world(D);
    if (D.anim) {
      D.anim.t += dt;
      const k = Math.min(1, D.anim.t / D.anim.dur);
      D.anim.step(k);
      if (k >= 1) { const done = D.anim.done; D.anim = null; done(); }
    }
    if (D.fall) { // crash or empty battery: come down
      D.fall.v += D.fall.g * dt;
      D.s.z = Math.max(0, D.s.z - D.fall.v * dt);
      D.drift.z *= 0.9;
      if (D.s.z + D.drift.z <= 0.5) { D.s.z = 0; D.drift.z = 0; D.s.airborne = false; D.fall = null; }
    }
    const sc = this.sc;
    if (D.s.airborne && !D.fall) {
      // wind drift with gusts; the drone's position control pulls part of it back
      const t = this.time, gust = 0.65 + 0.35 * Math.sin(t * 0.7 + D.id) + 0.25 * Math.sin(t * 2.3 + D.id * 2);
      const w = this.windVec(), k = 0.15;
      D.drift.x += (w.x * gust - k * D.drift.x) * dt;
      D.drift.y += (w.y * gust - k * D.drift.y) * dt;
      D.drift.z += (sc.drift * 0.12 * Math.sin(t * 1.7 + D.id) - 0.6 * D.drift.z) * dt;
      const v = Math.hypot(D.vel.x, D.vel.y), climb = Math.max(0, D.vel.z);
      D.s.battery = Math.max(0, D.s.battery - DRAIN_PER_S * sc.drain * (1 + 0.15 * v / 100 + 0.4 * climb / 100) * dt);
      if (D.s.battery < 15 && !D.lowWarned) { D.lowWarned = true; this.onEvent('bat_low', D); }
      if (D.s.battery <= 5 && !D.forcedLanding) {
        D.forcedLanding = true; this.cancelAnim(D);
        D.fall = { v: 30, g: 0 };
        this.onEvent('bat_empty', D);
      }
      const wp = this.world(D);
      if (Math.abs(wp.x) > BOX.half + 40 || Math.abs(wp.y) > BOX.half + 40) this.crash(D, 'wind');
    }
    const after = this.world(D);
    if (dt > 0) {
      const a = Math.min(1, dt * 8);
      D.vel.x += ((after.x - before.x) / dt - D.vel.x) * a;
      D.vel.y += ((after.y - before.y) / dt - D.vel.y) * a;
      D.vel.z += ((after.z - before.z) / dt - D.vel.z) * a;
      const dyaw = D.prevYaw == null ? 0 : angDiff(D.s.yaw, D.prevYaw);
      D.vel.yaw += (dyaw / dt - D.vel.yaw) * a;
    }
    D.prevYaw = D.s.yaw;
    this.updateRpm(D, dt);
    D.props.forEach((p, i) => { p.rotation.y -= D.spin[i] * (D.rpm[i] / 60) * rdt * 0.35; });
    this.place(D);
    this.checkRings(D, before, after);
    if (this.trailOn && D.s.airborne) this.addTrail(D);
  }

  updateRpm(D, dt) {
    const target = [0, 0, 0, 0];
    if (D.s.airborne && !D.crashed) {
      const yr = D.s.yaw * Math.PI / 180, c = Math.cos(yr), s = Math.sin(yr);
      const wind = this.windVec();
      const ax = D.vel.x - wind.x * 0.6, ay = D.vel.y - wind.y * 0.6;
      const vf = ax * c - ay * s, vl = ax * s + ay * c;
      const climb = D.vel.z / 100, yawRate = D.vel.yaw / 90;
      const noise = this.sc.drift * 0.004;
      const front = [1, 1, -1, -1], right = [1, -1, 1, -1];
      for (let i = 0; i < 4; i++) {
        let f = 1 + 0.22 * climb;
        f += -front[i] * 0.12 * (vf / 100);  // to fly forward the nose dips: rear rotors faster
        f += right[i] * 0.12 * (vl / 100);   // to fly left the right rotors speed up
        f += -D.spin[i] * 0.08 * yawRate;    // to turn clockwise the counter-clockwise rotors speed up
        f += noise * Math.sin(this.time * (5 + i) + D.id * 3);
        if (D.flip) f *= 1.25;
        target[i] = HOVER_RPM * f;
      }
    }
    const a = Math.min(1, dt * 6);
    for (let i = 0; i < 4; i++) D.rpm[i] += (target[i] - D.rpm[i]) * a;
  }

  addTrail(D) {
    const p = D.group.position, attr = D.trailGeom.attributes.position, n = D.trail;
    if (n > 0) {
      const dx = attr.getX(n - 1) - p.x, dy = attr.getY(n - 1) - p.y, dz = attr.getZ(n - 1) - p.z;
      if (dx * dx + dy * dy + dz * dz < 0.0001) return;
    }
    if (n >= 6000) return;
    attr.setXYZ(n, p.x, p.y, p.z); attr.needsUpdate = true;
    D.trail = n + 1; D.trailGeom.setDrawRange(0, D.trail);
  }

  clearTrails() { this.drones.forEach((D) => { D.trail = 0; D.trailGeom.setDrawRange(0, 0); }); }

  // ------------------------------------------------------------------ events
  checkRings(D, a, b) {
    if (!this.rings.length || this.missionDone || !D.s.airborne) return;
    const r = this.rings[this.ringNext];
    if (!r) return;
    const ax = r.n, other = r.n === 'x' ? 'y' : 'x';
    const sa = a[ax] - r[ax], sb = b[ax] - r[ax];
    if (sa === 0 || Math.sign(sa) === Math.sign(sb)) return;
    const f = sa / (sa - sb);
    const po = a[other] + (b[other] - a[other]) * f, pz = a.z + (b.z - a.z) * f;
    if (Math.hypot(po - r[other], pz - r.z) > r.r) return;
    r.passed = true; this.ringNext++;
    this.rings.forEach((q, i) => this.paintRing(q, i));
    this.onEvent('ring', D, this.ringNext);
    if (this.ringNext >= this.rings.length) {
      this.missionDone = true;
      const secs = this.missionStart == null ? 0 : this.time - this.missionStart;
      this.onEvent('mission', D, secs);
      this.confetti(r.mesh.position);
    }
  }

  checkCollisions() {
    for (const D of this.drones) {
      if (!D.s.airborne || D.crashed) continue;
      const w = this.world(D);
      for (const p of this.poles) {
        if (w.z < p.h && Math.hypot(w.x - p.x, w.y - p.y) < p.r + 12) { this.crash(D, 'pole'); break; }
      }
    }
    for (let i = 0; i < this.drones.length; i++) for (let j = i + 1; j < this.drones.length; j++) {
      const A = this.drones[i], B = this.drones[j];
      if (!A.s.airborne || !B.s.airborne || A.crashed || B.crashed) continue;
      const a = this.world(A), b = this.world(B);
      if (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 22) { this.crash(A, 'drone'); this.crash(B, 'drone'); }
    }
  }

  crash(D, cause) {
    if (D.crashed) return;
    D.crashed = true; D.flip = null;
    this.cancelAnim(D);
    D.fall = { v: 0, g: 600 };
    this.onEvent('crash', D, cause);
  }

  cancelAnim(D) { if (D.anim) { const d = D.anim.done; D.anim = null; d(); } }

  animate(D, dur, step) {
    return new Promise((resolve) => {
      this.cancelAnim(D);
      D.anim = { t: 0, dur: Math.max(dur, 0.05), step, done: resolve };
    });
  }

  stopAll() { this.drones.forEach((D) => this.cancelAnim(D)); }

  snapshot(D) {
    const c = D.cam; c.aspect = this.camera.aspect; c.updateProjectionMatrix();
    D.group.visible = false;
    this.drones.forEach((x) => { x.trailLine.visible = false; });
    this.renderer.render(this.scene, c);
    const url = this.renderer.domElement.toDataURL('image/jpeg', 0.8);
    D.group.visible = true;
    this.drones.forEach((x) => { x.trailLine.visible = true; });
    this.renderer.render(this.scene, this.camera);
    return url;
  }

  // ------------------------------------------------------------------ weather and effects
  stepWeather(dt, rdt) {
    const sc = this.sc;
    if (this.rain.visible) {
      // each drop falls along the same slanted direction: gravity plus the wind
      const w = this.windVec(), vy = sc.storm ? 9 : 7;
      const vx = w.x * 0.08, vz = -w.y * 0.08, len = Math.hypot(vx, vy, vz);
      const ux = vx / len * 0.25, uy = vy / len * 0.25, uz = vz / len * 0.25;
      const P = this.rainPos, N = P.length / 6, lim = sc.rain > 1 ? N : N * 0.6;
      for (let i = 0; i < N; i++) {
        const o = i * 6;
        if (i >= lim) { P[o + 1] = -10; P[o + 4] = -10; continue; }
        let x = P[o] + vx * rdt, y = P[o + 1] - vy * rdt, z = P[o + 2] + vz * rdt;
        if (y < 0) { x = (Math.random() - 0.5) * 16 - vx; y = 8 + Math.random(); z = (Math.random() - 0.5) * 16 - vz; }
        P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = x - ux; P[o + 4] = y + uy; P[o + 5] = z - uz;
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
    }
    if (sc.storm) {
      if (this.time > this.nextFlash) {
        this.flash = 0.35; this.nextFlash = this.time + 4 + Math.random() * 7;
        this.onEvent('thunder');
      }
      if (this.flash > 0) {
        this.flash -= rdt;
        const on = this.flash > 0.25 || (this.flash > 0.08 && this.flash < 0.16);
        this.hemi.intensity = on ? 5 : this.baseHemi;
        this.outdoor?.setFlash(on);
      }
    }
    if (this.outdoor?.group.visible) this.outdoor.step(this.time);
  }

  confetti(at) {
    const N = 400, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    const palette = [0xe74c3c, 0xf1c40f, 0x2ecc71, 0x3498db, 0x9b59b6].map((h) => new THREE.Color(h));
    this.conf = { vel: [], t: 0 };
    for (let i = 0; i < N; i++) {
      pos.set([at.x, at.y, at.z], i * 3);
      const c = palette[i % palette.length]; col.set([c.r, c.g, c.b], i * 3);
      this.conf.vel.push([(Math.random() - 0.5) * 3, Math.random() * 3 + 1, (Math.random() - 0.5) * 3]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (this.confPts) this.scene.remove(this.confPts);
    this.confPts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.05, vertexColors: true }));
    this.confPts.frustumCulled = false;
    this.scene.add(this.confPts);
  }

  stepConfetti(rdt) {
    if (!this.confPts) return;
    this.conf.t += rdt;
    const P = this.confPts.geometry.attributes.position;
    this.conf.vel.forEach((v, i) => {
      v[1] -= 4 * rdt;
      P.setXYZ(i, P.getX(i) + v[0] * rdt, Math.max(0.01, P.getY(i) + v[1] * rdt), P.getZ(i) + v[2] * rdt);
    });
    P.needsUpdate = true;
    if (this.conf.t > 4) { this.scene.remove(this.confPts); this.confPts = null; }
  }
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function angDiff(a, b) { let d = a - b; while (d > 180) d -= 360; while (d < -180) d += 360; return d; }

function labelTexture(text, fg, bg) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.beginPath(); x.arc(64, 64, 60, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = fg; x.font = 'bold 84px system-ui, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 64, 70);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
function makeLabel(text, fg, bg) {
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(text, fg, bg), depthTest: false }));
}
