// Example programs, stored as Blockly JSON so they load in any language.
const N = (v) => ({ shadow: { type: 'math_number', fields: { NUM: v } } });
const chain = (blocks) => {
  // link a list of blocks with "next"
  for (let i = blocks.length - 2; i >= 0; i--) blocks[i].next = { block: blocks[i + 1] };
  return blocks[0];
};
const top = (b) => ({ blocks: { languageVersion: 0, blocks: [{ ...b, x: 30, y: 30 }] } });

const RAW = {
  square: top(chain([
    { type: 'sb_takeoff' },
    { type: 'controls_repeat_ext', inputs: { TIMES: N(4), DO: { block: chain([
      { type: 'sb_forward', inputs: { D: N(100) } },
      { type: 'sb_cw', inputs: { A: N(90) } },
    ]) } } },
    { type: 'sb_land' },
  ])),
  stairs: top(chain([
    { type: 'sb_takeoff' },
    { type: 'sb_speed', inputs: { V: N(60) } },
    { type: 'controls_repeat_ext', inputs: { TIMES: N(3), DO: { block: chain([
      { type: 'sb_forward', inputs: { D: N(50) } },
      { type: 'sb_up', inputs: { D: N(40) } },
      { type: 'sb_photo' },
    ]) } } },
    { type: 'sb_flip', fields: { DIR: 'f' } },
    { type: 'sb_land' },
  ])),
  star: (() => {
    const v = { id: 'sides_var', name: 'sides' };
    const prog = top(chain([
      { type: 'variables_set', fields: { VAR: { id: v.id } }, inputs: { VALUE: { block: { type: 'math_number', fields: { NUM: 6 } } } } },
      { type: 'sb_takeoff' },
      { type: 'controls_repeat_ext', inputs: { TIMES: { block: { type: 'variables_get', fields: { VAR: { id: v.id } } } }, DO: { block: chain([
        { type: 'sb_forward', inputs: { D: N(80) } },
        { type: 'sb_cw', inputs: { A: { shadow: { type: 'math_number', fields: { NUM: 60 } }, block: {
          type: 'math_arithmetic', fields: { OP: 'DIVIDE' },
          inputs: { A: N(360), B: { block: { type: 'variables_get', fields: { VAR: { id: v.id } } } } },
        } } } },
      ]) } } },
      { type: 'sb_land' },
    ]));
    prog.variables = [v];
    return prog;
  })(),
};

const B = (type, extra = {}) => ({ type, ...extra });
const mul = (a, b) => ({ block: { type: 'math_arithmetic', fields: { OP: 'MULTIPLY' }, inputs: { A: { block: a }, B: N(b) } } });

RAW.swarm = top(chain([
  B('sb_start', { fields: { N: 'all' } }),
  B('sb_takeoff'),
  B('sb_light', { fields: { COL: 'own' } }),
  B('sb_up', { inputs: { D: { shadow: { type: 'math_number', fields: { NUM: 30 } }, ...mul({ type: 'sb_id' }, 30) } } }),
  B('sb_sync'),
  B('sb_forward', { inputs: { D: N(100) } }),
  B('sb_sync'),
  B('sb_blink', { fields: { COL: 'white' }, inputs: { N: N(3) } }),
  B('sb_cw', { inputs: { A: N(360) } }),
  B('sb_sync'),
  B('sb_back', { inputs: { D: N(100) } }),
  B('sb_light_off'),
  B('sb_land'),
]));

RAW.rings = top(chain([
  B('sb_takeoff'),
  B('sb_up', { inputs: { D: N(20) } }),
  B('sb_forward', { inputs: { D: N(200) } }),
  B('sb_cw', { inputs: { A: N(90) } }),
  B('sb_forward', { inputs: { D: N(150) } }),
  B('sb_cw', { inputs: { A: N(90) } }),
  B('sb_up', { inputs: { D: N(40) } }),
  B('sb_forward', { inputs: { D: N(200) } }),
  B('sb_land'),
]));

// two drones, mirror choreography: drone 1 draws a square low turning right,
// drone 2 draws the same square higher up turning left; they start and finish together
const hat = (n, blocks) => ({ ...chain([B('sb_start', { fields: { N: n } }), ...blocks]) });
const square = (turn) => B('controls_repeat_ext', { inputs: { TIMES: N(4), DO: { block: chain([
  B('sb_forward', { inputs: { D: N(80) } }), B(turn, { inputs: { A: N(90) } })]) } } });
RAW.formation = { blocks: { languageVersion: 0, blocks: [
  { ...hat('1', [B('sb_takeoff'), B('sb_light', { fields: { COL: 'red' } }), B('sb_sync'),
    square('sb_cw'),
    B('sb_sync'), B('sb_blink', { fields: { COL: 'red' }, inputs: { N: N(3) } }), B('sb_land')]), x: 20, y: 20 },
  { ...hat('2', [B('sb_takeoff'), B('sb_light', { fields: { COL: 'green' } }), B('sb_up', { inputs: { D: N(80) } }), B('sb_sync'),
    square('sb_ccw'),
    B('sb_sync'), B('sb_blink', { fields: { COL: 'green' }, inputs: { N: N(3) } }), B('sb_down', { inputs: { D: N(80) } }), B('sb_land')]), x: 400, y: 20 },
] } };

export const EXAMPLES = {
  square: { program: RAW.square, mode: 'single' },
  stairs: { program: RAW.stairs, mode: 'single' },
  star: { program: RAW.star, mode: 'single' },
  rings: { program: RAW.rings, mode: 'single', course: 'rings' },
  swarm: { program: RAW.swarm, mode: 'swarm', drones: 4 },
  formation: { program: RAW.formation, mode: 'swarm', drones: 2 },
};
