import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import { javascriptGenerator } from 'blockly/javascript';
import { pythonGenerator } from 'blockly/python';
import * as En from 'blockly/msg/en';
import * as El from 'blockly/msg/el';
import { LANGS, t, tf } from './i18n.js';
import { defineBlocks, applyBlockMessages, toolbox, PY_HEADER } from './blocks.js';
import { Sim, SCENARIOS } from './sim.js';
import { Sfx } from './sfx.js';
import { VirtualDrone, StopError, CrashError } from './drone.js';
import { EXAMPLES } from './examples.js';
import { MEDIA } from './media.js';

// Blockly builds icon URLs from a media folder; we point it at a marker and
// swap the marker for embedded images, so nothing is fetched from the internet.
const MK = 'sbmedia/';
const fixUrl = (u) => u && u.includes(MK) ? u.replace(new RegExp(MK + '([\\w.-]+)', 'g'), (m, f) => MEDIA[f] || m) : u;
function fixMedia(root) {
  root.querySelectorAll?.('image').forEach((im) => {
    for (const a of ['href', 'xlink:href']) { const v = im.getAttribute(a); if (v && v.includes(MK)) im.setAttribute(a, fixUrl(v)); }
  });
  document.querySelectorAll('style').forEach((st) => { if (st.textContent.includes(MK)) st.textContent = fixUrl(st.textContent); });
}
new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => fixMedia(n.nodeType === 1 ? (n.parentNode || n) : document))))
  .observe(document.documentElement, { childList: true, subtree: true, characterData: true });

const CORE = { en: En, el: El };
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage not available */ } },
};

let lang = store.get('sb_lang') || ((navigator.language || '').startsWith('el') ? 'el' : 'en');
if (!LANGS[lang]) lang = 'en';
const $ = (id) => document.getElementById(id);
const msg = (k) => t(lang, k);
const sfx = new Sfx();
let mode = store.get('sb_mode') === 'swarm' ? 'swarm' : 'single';
const progKey = () => 'sb_program_' + mode;

// ------------------------------------------------------------ simulator
const sim = new Sim($('sim'));
window.__sb = sim; // for testing from the console

// ------------------------------------------------------------ log and banner
function log(text, kind = '') {
  const li = document.createElement('div');
  li.className = 'logline ' + kind;
  li.textContent = text;
  $('log').appendChild(li);
  $('log').scrollTop = $('log').scrollHeight;
}
let bannerTimer = null;
function banner(text, kind = 'good') {
  const b = $('banner');
  b.textContent = text; b.className = 'show ' + kind;
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => { b.className = ''; }, 3500);
}

sim.onEvent = (type, D, extra) => {
  const id = D?.id;
  if (type === 'ring') { log(tf(lang, 'MISSION_RING', extra), 'good'); sfx.ring(); }
  if (type === 'mission') {
    log(tf(lang, 'MISSION_DONE', extra.toFixed(1)), 'good');
    banner('★ ★ ★  ' + msg('MISSION_BANNER') + `  ${extra.toFixed(1)} s`); sfx.win();
  }
  if (type === 'crash') {
    const what = { pole: msg('CRASH_POLE'), drone: msg('CRASH_DRONE'), wind: msg('CRASH_WIND') }[extra];
    log(tf(lang, 'ERR_CRASH', id, what), 'error'); banner(tf(lang, 'ERR_CRASH', id, what), 'bad'); sfx.crash();
  }
  if (type === 'bat_low') { log(tf(lang, 'WARN_BAT_LOW', id, Math.round(D.s.battery)), 'warn'); sfx.warn(); }
  if (type === 'bat_empty') { log(tf(lang, 'ERR_BAT_EMPTY', id), 'error'); sfx.warn(); }
  if (type === 'thunder') sfx.thunder();
};

// ------------------------------------------------------------ workspace
let ws = null;
function buildWorkspace() {
  let state = null;
  if (ws) { state = Blockly.serialization.workspaces.save(ws); ws.dispose(); }
  Blockly.setLocale(CORE[lang]);
  applyBlockMessages(lang);
  defineBlocks();
  ws = Blockly.inject('blockly', {
    toolbox: toolbox(mode), trashcan: true, zoom: { controls: true, wheel: true, startScale: 0.85 },
    move: { scrollbars: true, drag: true, wheel: false }, grid: { spacing: 24, length: 3, colour: '#e3e7ee', snap: true },
    renderer: 'zelos', theme: Blockly.Themes.Classic, media: MK, sounds: false,
  });
  fixMedia(document);
  if (state) Blockly.serialization.workspaces.load(state, ws);
  else {
    const saved = store.get(progKey());
    const def = mode === 'swarm' ? 'swarm' : 'square';
    try { if (saved) Blockly.serialization.workspaces.load(JSON.parse(saved), ws); else loadExample(def); }
    catch { loadExample(def); }
  }
  ws.addChangeListener((e) => {
    if (e.isUiEvent) return;
    store.set(progKey(), JSON.stringify(Blockly.serialization.workspaces.save(ws)));
    if ($('codepane').classList.contains('show')) showCode();
  });
}

function loadExample(name) {
  ws.clear();
  Blockly.serialization.workspaces.load(EXAMPLES[name].program, ws);
  if (mode === 'swarm' && EXAMPLES[name].drones && !running) setDrones(EXAMPLES[name].drones);
  if (EXAMPLES[name].course && !running) setCourse(EXAMPLES[name].course);
  ws.scrollCenter();
}

// ------------------------------------------------------------ texts
function fillSelect(sel, items, value) {
  sel.innerHTML = items.map(([v, label]) => `<option value="${v}">${label}</option>`).join('');
  if (value != null) sel.value = value;
}
function applyTexts() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = msg(el.dataset.t); });
  document.querySelectorAll('[data-title]').forEach((el) => { el.title = msg(el.dataset.title); });
  fillSelect($('ex'), [['', msg('EXAMPLES')], ...Object.keys(EXAMPLES).filter((k) => EXAMPLES[k].mode === mode).map((k) => [k, msg('EX_' + k.toUpperCase())])], '');
  $('modebtn').textContent = '⇄ ' + msg(mode === 'swarm' ? 'MODE_S2' : 'MODE_S1');
  $('modebtn').title = msg('MODE_SWITCH');
  fillSelect($('scenario'), Object.entries(SCENARIOS).map(([k, v]) => [k, msg(v.key)]), sim.scKey);
  fillSelect($('course'), [['none', msg('CO_NONE')], ['rings', msg('CO_RINGS')], ['slalom', msg('CO_SLALOM')]], sim.course);
  document.title = `${msg('APP_TITLE')}: ${msg('APP_SUB')}`;
  buildTeleTabs();
}

$('lang').innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}">${v._name}</option>`).join('');
$('lang').value = lang;
$('lang').onchange = () => { lang = $('lang').value; store.set('sb_lang', lang); applyTexts(); buildWorkspace(); };

// ------------------------------------------------------------ world controls
function setDrones(n) {
  n = mode === 'swarm' ? Math.min(4, Math.max(2, n)) : 1;
  sim.setDroneCount(n); $('ndrones').value = String(n); if (mode === 'swarm') store.set('sb_drones', String(n));
  if (sim.followId > n) sim.followId = 1;
  buildTeleTabs();
}
function setCourse(c) { sim.setCourse(c); $('course').value = c; store.set('sb_course', c); }
function setScenario(k) {
  sim.setScenario(k); $('scenario').value = k; store.set('sb_scenario', k);
}
$('ndrones').onchange = (e) => setDrones(Number(e.target.value));
$('course').onchange = (e) => setCourse(e.target.value);
$('scenario').onchange = (e) => setScenario(e.target.value);
$('lights').onclick = () => { sim.lightsOn = !sim.lightsOn; $('lights').classList.toggle('on', sim.lightsOn); };
$('sound').onclick = () => { sfx.enable(!sfx.on); $('sound').classList.toggle('on', sfx.on); };
$('bgbtn').onclick = () => {
  if (sim.photoBg) { sim.setPhotoBackground(null); $('bgbtn').classList.remove('on'); $('bgbtn').textContent = msg('BG_PHOTO'); return; }
  $('bgfile').click();
};
$('bgfile').onchange = (e) => {
  const f = e.target.files[0]; if (!f) return;
  const img = new Image();
  img.onload = () => {
    sim.setPhotoBackground(img); $('bgbtn').classList.add('on'); $('bgbtn').textContent = msg('BG_CLEAR');
    log(msg('WARN_PHOTO_BG'), 'info');
  };
  img.src = URL.createObjectURL(f);
  e.target.value = '';
};

// ------------------------------------------------------------ telemetry
function buildTeleTabs() {
  const tabs = $('teletabs');
  tabs.innerHTML = '';
  sim.drones.forEach((D) => {
    const b = document.createElement('button');
    b.textContent = sim.drones.length > 1 ? String(D.id) : `${msg('DRONE')} 1`;
    b.style.setProperty('--dc', '#' + D.color.toString(16).padStart(6, '0'));
    b.className = D.id === sim.followId ? 'sel' : '';
    b.onclick = () => { sim.followId = D.id; buildTeleTabs(); };
    tabs.appendChild(b);
  });
}
const fmt = (v) => String(Math.round(v));
function updateTele() {
  const D = sim.drones[sim.followId - 1] || sim.drones[0];
  const w = sim.world(D);
  const bat = D.s.battery;
  $('batbar').style.width = bat + '%';
  $('batbar').className = bat < 15 ? 'low' : bat < 35 ? 'mid' : '';
  $('battxt').textContent = `${msg('BATTERY')} ${bat.toFixed(0)}%`;
  $('pos').textContent = `X ${fmt(w.x - D.pad.x)}  Y ${fmt(w.y - D.pad.y)}  ${msg('ALT')} ${fmt(w.z)} cm  ${msg('YAW')} ${fmt(D.s.yaw)}°`;
  $('spd').textContent = `${msg('SPEED_NOW')} ${fmt(Math.hypot(D.vel.x, D.vel.y, D.vel.z))} cm/s`;
  ['fl', 'fr', 'rl', 'rr'].forEach((k) => {
    const i = { fr: 0, fl: 1, rr: 2, rl: 3 }[k];
    const r = D.rpm[i];
    $('r_' + k).textContent = r < 50 ? '0' : fmt(r);
    $('r_' + k).style.setProperty('--lvl', Math.max(0, Math.min(1, (r - 12000) / 6000)));
  });
  const sc = sim.sc;
  $('windtxt').textContent = sc.bf > 0 ? `${msg('WIND')} ${sc.bf} Bf (${sc.ms} m/s)` : `${msg('WIND')}: ${msg('NO_WIND')}`;
  $("windarrow").style.transform = `rotate(${-Math.PI / 2 - (sim.windAngle + D.s.yaw * Math.PI / 180)}rad)`; // relative to the drone, like the rotor diagram
  $('windarrow').style.visibility = sc.bf > 0 ? 'visible' : 'hidden';
  const flying = sim.drones.filter((d) => d.s.airborne).length;
  const mean = sim.drones.reduce((a, d) => a + d.rpm.reduce((x, y) => x + y, 0) / 4, 0) / sim.drones.length;
  sfx.motors(mean, flying);
}
setInterval(updateTele, 100);

// ------------------------------------------------------------ run
let run = null, running = false;
const PREFIX = 'await __step(%1);\n';

function setRunning(r) {
  running = r;
  $('run').disabled = r; $('stop').disabled = !r;
  for (const id of ['ndrones', 'scenario', 'course', 'ex', 'reset']) $(id).disabled = r;
  document.body.classList.toggle('running', r);
}

// The block each drone is running now gets a coloured glow: yellow with one drone,
// the drone's own colour in a swarm. Each drone lights only its current block.
const lit = new Map();
function lightBlock(droneId, id) {
  const old = lit.get(droneId);
  if (old) old.classList.remove('sb-run');
  const b = id ? ws.getBlockById(id) : null;
  if (b) {
    const g = b.getSvgRoot();
    const D = sim.drones[droneId - 1];
    g.style.setProperty('--runc', sim.drones.length > 1 ? '#' + D.color.toString(16).padStart(6, '0') : '#ffcc00');
    lit.set(droneId, g);
  } else lit.delete(droneId);
  for (const g of lit.values()) g.classList.add('sb-run');
}
function clearLights() { for (const g of lit.values()) g.classList.remove('sb-run'); lit.clear(); }

// Each drone runs the whole program; a "when start, drone N" block only runs for drone N.
// Without any start block the program belongs to drone 1, as in a one-drone lesson.
function generate() {
  const J = javascriptGenerator;
  J.STATEMENT_PREFIX = PREFIX;
  J.addReservedWords('drone,__step,__loops');
  J.INFINITE_LOOP_TRAP = 'if (--__loops < 0) throw new Error("__LOOP__");\n';
  try {
    J.init(ws);
    const tops = ws.getTopBlocks(true).filter((b) => b.isEnabled() && !b.outputConnection);
    const hats = tops.filter((b) => b.type === 'sb_start');
    let body = '', loose = 0;
    for (const b of tops) {
      if (b.type.startsWith('procedures_def')) { J.blockToCode(b); continue; }
      if (hats.length) {
        if (b.type === 'sb_start') body += `if (drone.match('${b.getFieldValue('N')}')) {\n${J.prefixLines(J.blockToCode(b), J.INDENT)}}\n`;
        else loose++;
      } else body += J.blockToCode(b);
    }
    if (!hats.length) body = `if (drone.id === 1) {\n${J.prefixLines(body, J.INDENT)}}\n`;
    return { code: J.finish(body), loose };
  } finally { J.STATEMENT_PREFIX = null; J.INFINITE_LOOP_TRAP = null; }
}

async function runProgram() {
  if (running) return;
  setRunning(true);
  $('log').innerHTML = '';
  log(msg('RUNNING'), 'info');
  if (sim.drones.some((D) => D.crashed || D.forcedLanding)) { sim.reset(); sim.clearTrails(); }
  sim.resetMission();
  let gen;
  try { gen = generate(); } catch (e) { log(`${msg('ERR_PROGRAM')}: ${e.message}`, 'error'); setRunning(false); return; }
  if (gen.loose) log(msg('WARN_NO_HAT'), 'warn');
  // barrier for "wait for all drones"
  const bar = { running: 0, waiting: [] };
  const release = () => { if (bar.waiting.length && bar.waiting.length >= bar.running) { const w = bar.waiting; bar.waiting = []; w.forEach((r) => r()); } };
  run = {
    stopped: false, warned: {}, msg, log, onPhoto: addPhoto,
    sync: () => new Promise((r) => { bar.waiting.push(r); release(); }),
  };
  const step = (drone) => async (id) => {
    if (run.stopped) throw new StopError();
    lightBlock(drone.id, id);
    await new Promise((r) => setTimeout(r, 0));
  };
  let fn;
  try { fn = new Function('drone', '__step', `let __loops = 10000;\nreturn (async () => {\n${gen.code}\n})();`); }
  catch (e) { log(`${msg('ERR_PROGRAM')}: ${e.message}`, 'error'); setRunning(false); return; }
  const drones = sim.drones.map((D) => new VirtualDrone(sim, D, run));
  bar.running = drones.length;
  const results = await Promise.all(drones.map(async (dr) => {
    try { await fn(dr, step(dr)); return 'ok'; }
    catch (e) {
      if (e instanceof StopError) return 'stop';
      if (e instanceof CrashError) return 'crash';
      if (String(e.message).includes('__LOOP__')) { log(msg('ERR_LOOP'), 'error'); return 'err'; }
      log(`${msg('ERR_PROGRAM')}: ${e.message}`, 'error'); return 'err';
    } finally { bar.running--; release(); }
  }));
  if (results.includes('stop')) log(msg('STOPPED'), 'warn');
  else if (results.every((r) => r === 'ok')) log(msg('DONE'), 'info');
  if (sim.drones.some((D) => D.s.airborne && !D.crashed && !D.fall)) log(msg('WARN_NO_LAND'), 'warn');
  clearLights();
  setRunning(false);
}

function stop() {
  if (!run) return;
  run.stopped = true;
  sim.stopAll();
}

$('run').onclick = runProgram;
$('stop').onclick = stop;
$('reset').onclick = () => { stop(); sim.reset(); sim.clearTrails(); };
$('clear').onclick = () => { if (confirm(msg('CONFIRM_CLEAR'))) ws.clear(); };
$('follow').onchange = (e) => { sim.follow = e.target.checked; };
$('trail').onchange = (e) => { sim.trailOn = e.target.checked; if (!sim.trailOn) sim.clearTrails(); };
$('speedx').onchange = (e) => { sim.simSpeed = Number(e.target.value); };
$('ex').onchange = (e) => { if (e.target.value) loadExample(e.target.value); e.target.value = ''; };

// ------------------------------------------------------------ photos
function addPhoto(url, id) {
  const img = document.createElement('img');
  img.src = url; img.title = `${msg('DRONE')} ${id}, ${new Date().toLocaleTimeString()}`;
  img.onclick = () => { const a = document.createElement('a'); a.href = url; a.download = `dronaki_drone${id}_photo.jpg`; a.click(); };
  $('photos').prepend(img);
  $('photobar').classList.add('show');
}

// ------------------------------------------------------------ code view
function showCode() {
  const P = pythonGenerator;
  P.init(ws);
  const tops = ws.getTopBlocks(true).filter((b) => b.isEnabled() && !b.outputConnection);
  const hats = tops.filter((b) => b.type === 'sb_start');
  let body = '';
  for (const b of tops) {
    if (b.type.startsWith('procedures_def')) { P.blockToCode(b); continue; }
    if (hats.length) {
      if (b.type !== 'sb_start') continue;
      const n = b.getFieldValue('N');
      const name = n === 'all' ? 'every_drone' : `drone_${n}`;
      body += `def ${name}(tello, drone_id=${n === 'all' ? 1 : n}):\n${P.prefixLines(P.blockToCode(b) || 'pass\n', P.INDENT)}\n`;
    } else body += P.blockToCode(b);
  }
  let code = P.finish(body);
  if (hats.length) code += '\n# Swarm: run each function above on its own Tello at the same time\n# (for example with djitellopy TelloSwarm). For one drone, call one function with your tello.\n';
  $('code').textContent = PY_HEADER + code;
}
$('codebtn').onclick = () => {
  const on = !$('codepane').classList.contains('show');
  $('codepane').classList.toggle('show', on);
  if (on) showCode();
  requestAnimationFrame(() => Blockly.svgResize(ws));
};

// ------------------------------------------------------------ save / open
$('save').onclick = () => {
  const data = JSON.stringify({ app: 'Dronaki', version: 2, drones: sim.drones.length, program: Blockly.serialization.workspaces.save(ws) }, null, 1);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = 'program.dronaki.json'; a.click();
};
$('load').onclick = () => $('file').click();
$('file').onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text()); ws.clear(); Blockly.serialization.workspaces.load(d.program || d, ws);
    if (d.drones) setDrones(d.drones);
  } catch (err) { log(`${msg('ERR_PROGRAM')}: ${err.message}`, 'error'); }
  e.target.value = '';
};

// ------------------------------------------------------------ splitter
(() => {
  const sp = $('split'); let drag = false;
  sp.onpointerdown = (e) => { drag = true; sp.setPointerCapture(e.pointerId); };
  sp.onpointermove = (e) => {
    if (!drag) return;
    const r = $('main').getBoundingClientRect();
    const f = Math.min(0.75, Math.max(0.25, (e.clientX - r.left) / r.width));
    $('main').style.gridTemplateColumns = `${f * 100}% 6px 1fr`;
    Blockly.svgResize(ws);
  };
  sp.onpointerup = () => { drag = false; };
})();

window.addEventListener('resize', () => ws && Blockly.svgResize(ws));
setScenario(store.get('sb_scenario') && SCENARIOS[store.get('sb_scenario')] ? store.get('sb_scenario') : 'lab');
setCourse(['none', 'rings', 'slalom'].includes(store.get('sb_course')) ? store.get('sb_course') : 'none');
// ------------------------------------------------------------ mode: single drone or swarm
function applyMode(m, first) {
  if (!first && ws) store.set(progKey(), JSON.stringify(Blockly.serialization.workspaces.save(ws)));
  mode = m; store.set('sb_mode', m);
  document.body.dataset.mode = m;
  $('ndrones').innerHTML = [2, 3, 4].map((k) => `<option>${k}</option>`).join('');
  sim.reset(); sim.clearTrails();
  setDrones(m === 'swarm' ? (Number(store.get('sb_drones')) || 4) : 1);
  if (!first) { const old = ws; ws = null; old.dispose(); }
  applyTexts();
  buildWorkspace();
  $('log').innerHTML = ''; log(msg('READY'), 'info');
}
function showModePicker() {
  if (running) return;
  applyTexts();
  document.querySelectorAll('.modecard').forEach((c) => c.classList.toggle('last', c.dataset.mode === mode));
  $('modepick').classList.add('show');
}
document.querySelectorAll('.modecard').forEach((c) => {
  c.onclick = () => { $('modepick').classList.remove('show'); applyMode(c.dataset.mode, false); };
});
$('modebtn').onclick = showModePicker;

applyMode(mode, true);
setRunning(false);
showModePicker();
