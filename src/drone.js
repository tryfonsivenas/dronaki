// A virtual Tello. Every command is checked like the safety layer of SkyTrAIner,
// then animated. A refused command is reported in the log and skipped.
import { BOX } from './sim.js';
import * as THREE from 'three';

export class StopError extends Error {}
export class CrashError extends Error {}

const deg = Math.PI / 180;
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

export class VirtualDrone {
  constructor(sim, D, run) {
    this.sim = sim; this.D = D; this.run = run; // run: { log, msg, stopped, sync, onPhoto, warnedOnce }
    this.id = D.id;
  }

  get s() { return this.D.s; }
  match(n) { return n === 'all' || Number(n) === this.id; }
  log(text, kind) { this.run.log(this.sim.drones.length > 1 ? `[${this.id}] ${text}` : text, kind); }
  refuse(key) { this.log(this.run.msg(key), 'warn'); }

  check() {
    if (this.run.stopped) throw new StopError();
    if (this.D.crashed || this.D.forcedLanding) throw new CrashError();
  }

  async anim(dur, step) { await this.sim.animate(this.D, dur, step); this.check(); }

  // offset in the drone's own frame (x forward, y left, z up) turned into the pad frame
  toPad(fx, ly, uz) {
    const a = -this.s.yaw * deg; // yaw positive = clockwise seen from above
    return { dx: fx * Math.cos(a) - ly * Math.sin(a), dy: fx * Math.sin(a) + ly * Math.cos(a), dz: uz };
  }

  inside(x, y, z) {
    const D = this.D;
    const wx = D.pad.x + x + D.drift.x, wy = D.pad.y + y + D.drift.y;
    if (Math.abs(wx) > BOX.half || Math.abs(wy) > BOX.half) return 'ERR_BOX';
    if (z > BOX.ceil) return 'ERR_CEIL';
    if (z < BOX.floor) return 'ERR_FLOOR';
    return null;
  }

  async wait(sec) {
    this.check();
    await this.anim(Math.max(0, Number(sec) || 0), () => {});
  }

  async takeoff() {
    this.check();
    if (this.s.airborne) return this.refuse('ERR_AIRBORNE');
    const sc = this.sim.sc;
    if (sc.storm) { this.refuse('ERR_STORM'); throw new CrashError(); }
    if (sc.rain && !this.run.warned.rain) { this.run.warned.rain = true; this.run.log(this.run.msg('WARN_RAIN'), 'warn'); }
    if (sc.bf >= 7 && !this.run.warned.bf7) { this.run.warned.bf7 = true; this.run.log(this.run.msg('WARN_BF7'), 'warn'); }
    if (this.sim.missionStart == null) this.sim.missionStart = this.sim.time;
    this.log('takeoff');
    this.s.airborne = true;
    const z0 = this.s.z;
    await this.anim(2.5, (k) => { this.s.z = z0 + (80 - z0) * ease(k); });
  }

  async land() {
    this.check();
    if (!this.s.airborne) return this.refuse('ERR_NOT_AIRBORNE');
    this.log('land');
    const D = this.D, z0 = this.s.z;
    await this.anim(Math.max(1, z0 / 50), (k) => { this.s.z = z0 * (1 - ease(k)); D.drift.z *= 0.9; });
    this.s.airborne = false; this.s.z = 0; D.drift.z = 0;
  }

  async move(dir, cm) {
    this.check();
    cm = Number(cm);
    if (!this.s.airborne) return this.refuse('ERR_NOT_AIRBORNE');
    if (!(cm >= 20 && cm <= 500)) return this.refuse('ERR_RANGE');
    const v = { forward: [cm, 0, 0], back: [-cm, 0, 0], left: [0, cm, 0], right: [0, -cm, 0], up: [0, 0, cm], down: [0, 0, -cm] }[dir];
    this.log(`${dir} ${cm}`);
    await this.line(...v);
  }

  async go(x, y, z) {
    this.check();
    [x, y, z] = [x, y, z].map(Number);
    if (!this.s.airborne) return this.refuse('ERR_NOT_AIRBORNE');
    const d = Math.hypot(x, y, z);
    if (!(d >= 20 && d <= 500)) return this.refuse('ERR_RANGE');
    this.log(`go ${x} ${y} ${z}`);
    await this.line(x, y, z);
  }

  async line(fx, ly, uz) {
    const { dx, dy, dz } = this.toPad(fx, ly, uz);
    const s = this.s, x0 = s.x, y0 = s.y, z0 = s.z;
    const bad = this.inside(x0 + dx, y0 + dy, z0 + dz);
    if (bad) return this.refuse(bad);
    const dur = Math.hypot(dx, dy, dz) / s.speed;
    await this.anim(dur, (k) => { const e = ease(k); s.x = x0 + dx * e; s.y = y0 + dy * e; s.z = z0 + dz * e; });
  }

  async curve(x1, y1, z1, x2, y2, z2) {
    this.check();
    [x1, y1, z1, x2, y2, z2] = [x1, y1, z1, x2, y2, z2].map(Number);
    if (!this.s.airborne) return this.refuse('ERR_NOT_AIRBORNE');
    const d = Math.hypot(x2, y2, z2);
    if (!(d >= 20 && d <= 500)) return this.refuse('ERR_RANGE');
    const s = this.s, x0 = s.x, y0 = s.y, z0 = s.z;
    const p1 = this.toPad(x1, y1, z1), p2 = this.toPad(x2, y2, z2);
    const c = { x: 2 * p1.dx - p2.dx / 2, y: 2 * p1.dy - p2.dy / 2, z: 2 * p1.dz - p2.dz / 2 };
    const at = (k) => ({ x: 2 * (1 - k) * k * c.x + k * k * p2.dx, y: 2 * (1 - k) * k * c.y + k * k * p2.dy, z: 2 * (1 - k) * k * c.z + k * k * p2.dz });
    for (let i = 1; i <= 20; i++) { const p = at(i / 20); const bad = this.inside(x0 + p.x, y0 + p.y, z0 + p.z); if (bad) return this.refuse(bad); }
    this.log(`curve ${x1} ${y1} ${z1} ${x2} ${y2} ${z2}`);
    let len = 0, prev = at(0);
    for (let i = 1; i <= 40; i++) { const p = at(i / 40); len += Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z); prev = p; }
    await this.anim(len / s.speed, (k) => { const p = at(k); s.x = x0 + p.x; s.y = y0 + p.y; s.z = z0 + p.z; });
  }

  async turn(a) {
    this.check();
    a = Number(a);
    if (!this.s.airborne) return this.refuse('ERR_NOT_AIRBORNE');
    if (!(Math.abs(a) >= 1 && Math.abs(a) <= 360)) return this.refuse('ERR_ANGLE');
    this.log(a > 0 ? `cw ${a}` : `ccw ${-a}`);
    const s = this.s, y0 = s.yaw;
    await this.anim(Math.abs(a) / 90, (k) => { s.yaw = y0 + a * ease(k); });
    s.yaw = ((s.yaw % 360) + 540) % 360 - 180;
  }

  async setSpeed(v) {
    this.check();
    v = Number(v);
    if (!(v >= 10 && v <= 100)) return this.refuse('ERR_SPEED');
    this.s.speed = v; this.log(`speed ${v}`);
  }

  async flip(dir) {
    this.check();
    if (!this.s.airborne) return this.refuse('ERR_NOT_AIRBORNE');
    if (this.s.z < 50) return this.refuse('ERR_FLIP_LOW');
    this.log(`flip ${dir}`);
    const D = this.D;
    const axis = { f: [0, 0, -1], b: [0, 0, 1], l: [-1, 0, 0], r: [1, 0, 0] }[dir];
    D.flip = { axis: new THREE.Vector3(...axis), angle: 0 };
    const z0 = this.s.z;
    try {
      await this.anim(0.9, (k) => { if (D.flip) D.flip.angle = 2 * Math.PI * k; this.s.z = z0 + 30 * Math.sin(Math.PI * k); });
    } finally { D.flip = null; }
    this.s.z = z0;
    this.s.battery = Math.max(0, this.s.battery - 1);
  }

  async photo() {
    this.check();
    this.log('photo');
    this.run.onPhoto(this.sim.snapshot(this.D), this.id);
    await this.wait(0.3);
  }

  async light(col) {
    this.check();
    this.D.led = col;
    this.log(col ? `led ${col}` : 'led off');
  }

  async blink(col, n) {
    this.check();
    n = Math.max(1, Math.min(50, Math.round(Number(n) || 1)));
    this.log(`blink ${col} x${n}`);
    const keep = this.D.led;
    for (let i = 0; i < n; i++) {
      this.D.led = col; await this.anim(0.3, () => {});
      this.D.led = 'off-dark'; await this.anim(0.25, () => {});
    }
    this.D.led = keep;
  }

  async sync() {
    this.check();
    await this.run.sync(this);
    this.check();
  }

  battery() { return Math.round(this.s.battery); }
  height() { return Math.round(this.s.z + this.D.drift.z); }
  yaw() { return Math.round(this.s.yaw); }
  x() { return Math.round(this.s.x + this.D.drift.x); }
  y() { return Math.round(this.s.y + this.D.drift.y); }
}
