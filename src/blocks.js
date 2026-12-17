import * as Blockly from 'blockly/core';
import { javascriptGenerator, Order as JO } from 'blockly/javascript';
import { pythonGenerator, Order as PO } from 'blockly/python';
import { LANGS } from './i18n.js';

const C = { lights: '#d4a017', swarm: '#34495e', flight: '#c0392b', move: '#16a085', turn: '#2980b9', camera: '#8e44ad', flip: '#d35400', sensors: '#7f8c8d' };

// Our block texts live in Blockly.Msg under SB_* keys, so that changing the
// language re-labels every block, including those already on the workspace.
export function applyBlockMessages(lang) {
  const L = LANGS[lang] || LANGS.en;
  for (const [k, v] of Object.entries(L)) {
    if (/^(B_|FLIP_|S_|T_|CAT_|C_|START_)/.test(k)) Blockly.Msg['SB_' + k] = v;
  }
}

const num = (name) => ({ type: 'input_value', name, check: 'Number' });

export const COLOUR_KEYS = ['own', 'red', 'green', 'blue', 'yellow', 'purple', 'cyan', 'white', 'orange'];
function colourField() {
  return { type: 'field_dropdown', name: 'COL', options: COLOUR_KEYS.map((k) => [`%{BKY_SB_C_${k.toUpperCase()}}`, k]) };
}

const defs = [
  { type: 'sb_takeoff', message0: '%{BKY_SB_B_TAKEOFF}', previousStatement: null, nextStatement: null, colour: C.flight, tooltip: '%{BKY_SB_T_TAKEOFF}' },
  { type: 'sb_takeoff_after', message0: '%{BKY_SB_B_TAKEOFF_AFTER}', args0: [num('S')], inputsInline: true, previousStatement: null, nextStatement: null, colour: C.flight },
  { type: 'sb_land', message0: '%{BKY_SB_B_LAND}', previousStatement: null, nextStatement: null, colour: C.flight },
  { type: 'sb_land_takeoff', message0: '%{BKY_SB_B_LAND_TAKEOFF}', args0: [num('S')], inputsInline: true, previousStatement: null, nextStatement: null, colour: C.flight },
  ...['FORWARD', 'BACK', 'LEFT', 'RIGHT', 'UP', 'DOWN'].map((d) => ({
    type: 'sb_' + d.toLowerCase(), message0: `%{BKY_SB_B_${d}}`, args0: [num('D')], inputsInline: true,
    previousStatement: null, nextStatement: null, colour: C.move, tooltip: '%{BKY_SB_T_MOVE}',
  })),
  { type: 'sb_go', message0: '%{BKY_SB_B_GO}', args0: [num('X'), num('Y'), num('Z')], inputsInline: true, previousStatement: null, nextStatement: null, colour: C.move, tooltip: '%{BKY_SB_T_GO}' },
  { type: 'sb_curve', message0: '%{BKY_SB_B_CURVE}', args0: [num('X1'), num('Y1'), num('Z1'), num('X2'), num('Y2'), num('Z2')], inputsInline: true, previousStatement: null, nextStatement: null, colour: C.move, tooltip: '%{BKY_SB_T_CURVE}' },
  { type: 'sb_hover', message0: '%{BKY_SB_B_HOVER}', args0: [num('S')], inputsInline: true, previousStatement: null, nextStatement: null, colour: C.move },
  { type: 'sb_speed', message0: '%{BKY_SB_B_SPEED}', args0: [num('V')], inputsInline: true, previousStatement: null, nextStatement: null, colour: C.move },
  { type: 'sb_cw', message0: '%{BKY_SB_B_CW}', args0: [num('A')], inputsInline: true, previousStatement: null, nextStatement: null, colour: C.turn, tooltip: '%{BKY_SB_T_TURN}' },
  { type: 'sb_ccw', message0: '%{BKY_SB_B_CCW}', args0: [num('A')], inputsInline: true, previousStatement: null, nextStatement: null, colour: C.turn, tooltip: '%{BKY_SB_T_TURN}' },
  { type: 'sb_photo', message0: '%{BKY_SB_B_PHOTO}', previousStatement: null, nextStatement: null, colour: C.camera },
  {
    type: 'sb_flip', message0: '%{BKY_SB_B_FLIP}',
    args0: [{ type: 'field_dropdown', name: 'DIR', options: [['%{BKY_SB_FLIP_F}', 'f'], ['%{BKY_SB_FLIP_B}', 'b'], ['%{BKY_SB_FLIP_L}', 'l'], ['%{BKY_SB_FLIP_R}', 'r']] }],
    previousStatement: null, nextStatement: null, colour: C.flip,
  },
  {
    type: 'sb_start', message0: '%{BKY_SB_B_START}',
    args0: [{ type: 'field_dropdown', name: 'N', options: [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['%{BKY_SB_START_ALL}', 'all']] }],
    nextStatement: null, colour: C.swarm, tooltip: '%{BKY_SB_T_START}',
  },
  { type: 'sb_sync', message0: '%{BKY_SB_B_SYNC}', previousStatement: null, nextStatement: null, colour: C.swarm, tooltip: '%{BKY_SB_T_SYNC}' },
  { type: 'sb_id', message0: '%{BKY_SB_S_ID}', output: 'Number', colour: C.swarm },
  { type: 'sb_light', message0: '%{BKY_SB_B_LIGHT}', args0: [colourField()], previousStatement: null, nextStatement: null, colour: C.lights },
  { type: 'sb_light_off', message0: '%{BKY_SB_B_LIGHT_OFF}', previousStatement: null, nextStatement: null, colour: C.lights },
  { type: 'sb_blink', message0: '%{BKY_SB_B_BLINK}', args0: [colourField(), num('N')], inputsInline: true, previousStatement: null, nextStatement: null, colour: C.lights },
  { type: 'sb_battery', message0: '%{BKY_SB_S_BATTERY}', output: 'Number', colour: C.sensors },
  { type: 'sb_height', message0: '%{BKY_SB_S_HEIGHT}', output: 'Number', colour: C.sensors },
  { type: 'sb_yaw', message0: '%{BKY_SB_S_YAW}', output: 'Number', colour: C.sensors },
  { type: 'sb_x', message0: '%{BKY_SB_S_X}', output: 'Number', colour: C.sensors },
  { type: 'sb_y', message0: '%{BKY_SB_S_Y}', output: 'Number', colour: C.sensors },
];

let defined = false;
export function defineBlocks() {
  if (defined) return;
  defined = true;
  Blockly.common.defineBlocksWithJsonArray(defs);
  const startInit = Blockly.Blocks.sb_start.init;
  Blockly.Blocks.sb_start.init = function () { startInit.call(this); this.hat = 'cap'; };

  // ---------------- JavaScript (runs in the simulator)
  const J = javascriptGenerator;
  const jv = (b, n, d = '0') => J.valueToCode(b, n, JO.NONE) || d;
  const call = (name, ...args) => (b) => `await drone.${name}(${args.map((a) => a(b)).join(', ')});\n`;
  J.forBlock.sb_takeoff = call('takeoff');
  J.forBlock.sb_takeoff_after = (b) => `await drone.wait(${jv(b, 'S')});\nawait drone.takeoff();\n`;
  J.forBlock.sb_land = call('land');
  J.forBlock.sb_land_takeoff = (b) => `await drone.land();\nawait drone.wait(${jv(b, 'S')});\nawait drone.takeoff();\n`;
  for (const d of ['forward', 'back', 'left', 'right', 'up', 'down']) J.forBlock['sb_' + d] = (b) => `await drone.move('${d}', ${jv(b, 'D')});\n`;
  J.forBlock.sb_go = (b) => `await drone.go(${jv(b, 'X')}, ${jv(b, 'Y')}, ${jv(b, 'Z')});\n`;
  J.forBlock.sb_curve = (b) => `await drone.curve(${['X1', 'Y1', 'Z1', 'X2', 'Y2', 'Z2'].map((n) => jv(b, n)).join(', ')});\n`;
  J.forBlock.sb_hover = (b) => `await drone.wait(${jv(b, 'S')});\n`;
  J.forBlock.sb_speed = (b) => `await drone.setSpeed(${jv(b, 'V')});\n`;
  J.forBlock.sb_cw = (b) => `await drone.turn(${jv(b, 'A')});\n`;
  J.forBlock.sb_ccw = (b) => `await drone.turn(-(${jv(b, 'A')}));\n`;
  J.forBlock.sb_photo = call('photo');
  J.forBlock.sb_flip = (b) => `await drone.flip('${b.getFieldValue('DIR')}');\n`;
  J.forBlock.sb_start = () => '';
  J.forBlock.sb_sync = () => 'await drone.sync();\n';
  J.forBlock.sb_id = () => ['drone.id', JO.MEMBER];
  J.forBlock.sb_light = (b) => `await drone.light('${b.getFieldValue('COL')}');\n`;
  J.forBlock.sb_light_off = () => 'await drone.light(null);\n';
  J.forBlock.sb_blink = (b) => `await drone.blink('${b.getFieldValue('COL')}', ${jv(b, 'N', '3')});\n`;
  J.forBlock.sb_battery = () => ['drone.battery()', JO.FUNCTION_CALL];
  J.forBlock.sb_height = () => ['drone.height()', JO.FUNCTION_CALL];
  J.forBlock.sb_yaw = () => ['drone.yaw()', JO.FUNCTION_CALL];
  J.forBlock.sb_x = () => ['drone.x()', JO.FUNCTION_CALL];
  J.forBlock.sb_y = () => ['drone.y()', JO.FUNCTION_CALL];
  // user functions must be async, because the drone commands inside them wait
  const def0 = J.forBlock.procedures_defnoreturn, def1 = J.forBlock.procedures_defreturn;
  const asyncify = (f) => (b, g) => { f.call(J, b, g); const name = J.getProcedureName(b.getFieldValue('NAME'));
    J.definitions_['%' + name] = J.definitions_['%' + name].replace(/^function /, 'async function '); return null; };
  J.forBlock.procedures_defnoreturn = asyncify(def0);
  J.forBlock.procedures_defreturn = asyncify(def1);
  const callr = J.forBlock.procedures_callreturn;
  J.forBlock.procedures_callreturn = (b, g) => { const [code] = callr.call(J, b, g); return [`(await ${code})`, JO.ATOMIC]; };
  J.forBlock.procedures_callnoreturn = (b, g) => { const [code] = callr.call(J, b, g); return `await ${code};\n`; };

  // ---------------- Python (for a real Tello with djitellopy)
  const P = pythonGenerator;
  const pv = (b, n, d = '0') => P.valueToCode(b, n, PO.NONE) || d;
  P.forBlock.sb_takeoff = () => 'tello.takeoff()\n';
  P.forBlock.sb_takeoff_after = (b) => `time.sleep(${pv(b, 'S')})\ntello.takeoff()\n`;
  P.forBlock.sb_land = () => 'tello.land()\n';
  P.forBlock.sb_land_takeoff = (b) => `tello.land()\ntime.sleep(${pv(b, 'S')})\ntello.takeoff()\n`;
  const pm = { forward: 'move_forward', back: 'move_back', left: 'move_left', right: 'move_right', up: 'move_up', down: 'move_down' };
  for (const [d, f] of Object.entries(pm)) P.forBlock['sb_' + d] = (b) => `tello.${f}(int(${pv(b, 'D')}))\n`;
  P.forBlock.sb_go = (b) => `tello.go_xyz_speed(int(${pv(b, 'X')}), int(${pv(b, 'Y')}), int(${pv(b, 'Z')}), speed)\n`;
  P.forBlock.sb_curve = (b) => `tello.curve_xyz_speed(${['X1', 'Y1', 'Z1', 'X2', 'Y2', 'Z2'].map((n) => `int(${pv(b, n)})`).join(', ')}, speed)\n`;
  P.forBlock.sb_hover = (b) => `time.sleep(${pv(b, 'S')})\n`;
  P.forBlock.sb_speed = (b) => `speed = int(${pv(b, 'V')})\ntello.set_speed(speed)\n`;
  P.forBlock.sb_cw = (b) => `tello.rotate_clockwise(int(${pv(b, 'A')}))\n`;
  P.forBlock.sb_ccw = (b) => `tello.rotate_counter_clockwise(int(${pv(b, 'A')}))\n`;
  P.forBlock.sb_photo = () => 'cv2.imwrite(f"photo_{time.time():.0f}.png", tello.get_frame_read().frame)\n';
  P.forBlock.sb_flip = (b) => `tello.flip("${b.getFieldValue('DIR')}")\n`;
  const RGB = { own: '0 120 255', red: '255 0 0', green: '0 255 0', blue: '0 0 255', yellow: '255 220 0', purple: '160 0 255', cyan: '0 230 255', white: '255 255 255', orange: '255 120 0' };
  P.forBlock.sb_start = () => '';
  P.forBlock.sb_sync = () => '# wait for all drones (with a swarm library, e.g. djitellopy TelloSwarm)\n';
  P.forBlock.sb_id = () => ['drone_id', PO.ATOMIC];
  P.forBlock.sb_light = (b) => `tello.send_expansion_command("led ${RGB[b.getFieldValue('COL')]}")  # RoboMaster TT only\n`;
  P.forBlock.sb_light_off = () => 'tello.send_expansion_command("led 0 0 0")  # RoboMaster TT only\n';
  P.forBlock.sb_blink = (b) => `for _ in range(int(${pv(b, 'N', '3')})):  # RoboMaster TT only\n  tello.send_expansion_command("led ${RGB[b.getFieldValue('COL')]}")\n  time.sleep(0.3)\n  tello.send_expansion_command("led 0 0 0")\n  time.sleep(0.3)\n`;
  P.forBlock.sb_battery = () => ['tello.get_battery()', PO.FUNCTION_CALL];
  P.forBlock.sb_height = () => ['tello.get_height()', PO.FUNCTION_CALL];
  P.forBlock.sb_yaw = () => ['tello.get_yaw()', PO.FUNCTION_CALL];
  P.forBlock.sb_x = () => ['0  # not measured by a real Tello', PO.ATOMIC];
  P.forBlock.sb_y = () => ['0  # not measured by a real Tello', PO.ATOMIC];
}

export function toolbox(mode = 'single') {
  const swarm = mode === 'swarm';
  const n = (v) => ({ kind: 'block', type: 'math_number', fields: { NUM: v } });
  const blk = (type, inputs = {}) => ({ kind: 'block', type, inputs: Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, { shadow: n(v) }])) });
  return {
    kind: 'categoryToolbox',
    contents: [
      { kind: 'category', name: '%{BKY_SB_CAT_FLIGHT}', colour: C.flight, contents: [...(swarm ? [blk('sb_start')] : []), blk('sb_takeoff'), blk('sb_takeoff_after', { S: 3 }), blk('sb_land'), blk('sb_land_takeoff', { S: 3 })] },
      { kind: 'category', name: '%{BKY_SB_CAT_MOVE}', colour: C.move, contents: [
        blk('sb_forward', { D: 50 }), blk('sb_back', { D: 50 }), blk('sb_left', { D: 50 }), blk('sb_right', { D: 50 }),
        blk('sb_up', { D: 50 }), blk('sb_down', { D: 50 }), blk('sb_go', { X: 100, Y: 0, Z: 0 }),
        blk('sb_curve', { X1: 50, Y1: 50, Z1: 0, X2: 100, Y2: 0, Z2: 0 }), blk('sb_hover', { S: 2 }), blk('sb_speed', { V: 50 })] },
      { kind: 'category', name: '%{BKY_SB_CAT_TURN}', colour: C.turn, contents: [blk('sb_cw', { A: 90 }), blk('sb_ccw', { A: 90 })] },
      { kind: 'category', name: '%{BKY_SB_CAT_CAMERA}', colour: C.camera, contents: [blk('sb_photo')] },
      { kind: 'category', name: '%{BKY_SB_CAT_FLIP}', colour: C.flip, contents: [blk('sb_flip')] },
      { kind: 'category', name: '%{BKY_SB_CAT_LIGHTS}', colour: C.lights, contents: [blk('sb_light'), blk('sb_light_off'), blk('sb_blink', { N: 3 })] },
      ...(swarm ? [{ kind: 'category', name: '%{BKY_SB_CAT_SWARM}', colour: C.swarm, contents: [blk('sb_start'), blk('sb_sync'), blk('sb_id')] }] : []),
      { kind: 'category', name: '%{BKY_SB_CAT_SENSORS}', colour: C.sensors, contents: [blk('sb_battery'), blk('sb_height'), blk('sb_yaw'), blk('sb_x'), blk('sb_y')] },
      { kind: 'sep' },
      { kind: 'category', name: '%{BKY_SB_CAT_LOOPS}', colour: '%{BKY_LOOPS_HUE}', contents: [
        { kind: 'block', type: 'controls_repeat_ext', inputs: { TIMES: { shadow: n(4) } } },
        { kind: 'block', type: 'controls_whileUntil' },
        { kind: 'block', type: 'controls_for', inputs: { FROM: { shadow: n(1) }, TO: { shadow: n(4) }, BY: { shadow: n(1) } } }] },
      { kind: 'category', name: '%{BKY_SB_CAT_LOGIC}', colour: '%{BKY_LOGIC_HUE}', contents: ['controls_if', 'logic_compare', 'logic_operation', 'logic_negate', 'logic_boolean'].map((type) => ({ kind: 'block', type })) },
      { kind: 'category', name: '%{BKY_SB_CAT_MATH}', colour: '%{BKY_MATH_HUE}', contents: [
        n(0), { kind: 'block', type: 'math_arithmetic', inputs: { A: { shadow: n(1) }, B: { shadow: n(1) } } },
        { kind: 'block', type: 'math_single' }, { kind: 'block', type: 'math_trig' }, { kind: 'block', type: 'math_constant' },
        { kind: 'block', type: 'math_number_property' }, { kind: 'block', type: 'math_round' }, { kind: 'block', type: 'math_modulo' },
        { kind: 'block', type: 'math_random_int', inputs: { FROM: { shadow: n(20) }, TO: { shadow: n(100) } } }] },
      { kind: 'category', name: '%{BKY_SB_CAT_VARS}', colour: '%{BKY_VARIABLES_HUE}', custom: 'VARIABLE' },
      { kind: 'category', name: '%{BKY_SB_CAT_FUNCS}', colour: '%{BKY_PROCEDURES_HUE}', custom: 'PROCEDURE' },
    ],
  };
}

export const PY_HEADER = '# Dronaki: the same program for a real Tello (pip install djitellopy opencv-python)\nfrom djitellopy import Tello\nimport time\nimport cv2\n\ntello = Tello()\ntello.connect()\ntello.streamon()\nspeed = 50\n\n';
