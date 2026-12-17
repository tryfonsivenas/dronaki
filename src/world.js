// Outdoor scene: a park with the Acropolis hill in the distance.
// Built from simple shapes at real-world scale (metres): the Parthenon stylobate is
// about 69.5 x 30.9 m with 8 x 17 Doric columns about 10.4 m tall. It is a model,
// not a photograph, so it carries no image rights.

export function buildOutdoor(THREE) {
  const group = new THREE.Group();
  const rnd = mulberry(7);

  // ---------------- sky dome
  const skyU = { top: { value: new THREE.Color(0x3d8fd9) }, bottom: { value: new THREE.Color(0xdbe9f4) }, flash: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3800, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; uniform float flash; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y * 2.2, 0.0, 1.0); vec3 c = mix(bottom, top, pow(h, 0.7)); gl_FragColor = vec4(mix(c, vec3(0.92,0.94,1.0), flash), 1.0); }',
  }));
  sky.renderOrder = -1; group.add(sky);

  // ---------------- ground
  const ground = new THREE.Mesh(new THREE.CircleGeometry(3600, 64), new THREE.MeshStandardMaterial({ color: 0x8e9466, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; group.add(ground);
  const lawn = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: 0x7fa25a, roughness: 1 }));
  lawn.rotation.x = -Math.PI / 2; lawn.position.y = -0.01; group.add(lawn);
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshStandardMaterial({ color: 0xd2c8b0, roughness: 0.9 }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = -0.005; group.add(plaza);

  // ---------------- trees around the park (outside the 5 x 5 m flying area)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x6f7f4a, flatShading: true });
  const cypMat = new THREE.MeshStandardMaterial({ color: 0x2f4a2a, flatShading: true });
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, r = 9 + rnd() * 18;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(Math.atan2(-z, x) - Math.PI * 0.23) < 0.75) continue; // keep the view to the Acropolis open
    if (Math.hypot(x + 3.2, z - 3.2) < 7) continue;                     // and the default camera clear
    const t = new THREE.Group();
    if (rnd() < 0.7) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.6, 6), trunkMat); trunk.position.y = 0.8; t.add(trunk);
      for (let k = 0; k < 3; k++) {
        const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1 + rnd() * 0.6, 0), oliveMat);
        c.position.set((rnd() - 0.5) * 1.2, 2 + rnd() * 0.8, (rnd() - 0.5) * 1.2); t.add(c);
      }
    } else {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.7, 7, 7), cypMat); c.position.y = 3.6; t.add(c);
    }
    t.position.set(x, 0, z); t.rotation.y = rnd() * 6; group.add(t);
  }

  // ---------------- windsock
  const sock = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 2.6, 8), new THREE.MeshStandardMaterial({ color: 0xbdc3c7 }));
  pole.position.y = 1.3; sock.add(pole);
  const sockArm = new THREE.Group(); sockArm.position.y = 2.55; sock.add(sockArm);
  const sockBody = new THREE.Group(); sockArm.add(sockBody);
  for (let k = 0; k < 5; k++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.17 - k * 0.02, 0.15 - k * 0.02, 0.18, 14, 1, true),
      new THREE.MeshStandardMaterial({ color: k % 2 ? 0xffffff : 0xff6b1a, side: THREE.DoubleSide }));
    seg.rotation.z = Math.PI / 2; seg.position.x = 0.1 + k * 0.18; sockBody.add(seg);
  }
  sock.position.set(-3.3, 0, 3.3); group.add(sock);

  // ---------------- Acropolis
  const acropolis = new THREE.Group();
  const hillTop = 62;
  acropolis.add(makeHill(THREE, rnd, hillTop));
  const marble = new THREE.MeshStandardMaterial({ color: 0xe3d7bd, roughness: 0.85 });
  const marbleDark = new THREE.MeshStandardMaterial({ color: 0xcfc1a2, roughness: 0.9 });
  const parthenon = makeParthenon(THREE, marble, marbleDark);
  parthenon.position.set(10, hillTop, 40); acropolis.add(parthenon);   // near the cliff edge that faces the park
  const erech = makeErechtheion(THREE, marble, marbleDark);
  erech.position.set(18, hillTop, -32); acropolis.add(erech);
  const propy = makePropylaea(THREE, marble, marbleDark);
  propy.position.set(-98, hillTop - 4, -6); acropolis.add(propy);
  // about 500 m from the park; the hill's local +z (the Parthenon's long south side) faces the park,
  // roughly the view from Filopappou hill
  acropolis.position.set(370, 0, -335);
  acropolis.rotation.y = Math.atan2(-370, 335);
  group.add(acropolis);

  // ---------------- the city around the hill and Hymettus behind
  const city = makeCity(THREE, rnd, acropolis.position);
  group.add(city);
  const mountMat = new THREE.MeshStandardMaterial({ color: 0x8f9cae, flatShading: true, roughness: 1 });
  for (let i = 0; i < 9; i++) { // a long, low ridge like Hymettus behind the city
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), mountMat);
    m.scale.set(480 + rnd() * 260, 70 + rnd() * 55, 240);
    m.position.set(1300 + i * 170, -10, -1900 + i * 260); m.rotation.y = 0.6 + rnd() * 0.3; group.add(m);
  }

  // ---------------- clouds
  const cloudTex = cloudTexture(THREE);
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
    const a = rnd() * Math.PI * 2, r = 500 + rnd() * 1800;
    s.position.set(Math.cos(a) * r, 280 + rnd() * 380, Math.sin(a) * r);
    const sc = 260 + rnd() * 340; s.scale.set(sc, sc * 0.45, 1);
    group.add(s); clouds.push(s);
  }

  let windAngle = 0, bf = 0;
  const SKIES = {
    clear: [0x3d8fd9, 0xdbe9f4, 0.75, 0xffffff],
    rain: [0x6c7a88, 0xb3bcc4, 1.0, 0xb9c0c8],
    storm: [0x262c35, 0x575f6a, 1.0, 0x6d737b],
  };
  return {
    group, acropolis,
    setSky(mode) {
      const [t, b, op, cc] = SKIES[mode];
      skyU.top.value.set(t); skyU.bottom.value.set(b);
      clouds.forEach((c, i) => { c.material.opacity = mode === 'clear' ? (i % 3 ? 0.75 : 0) : op; c.material.color.set(cc); });
    },
    setFlash(on) { skyU.flash.value = on ? 0.75 : 0; },
    setWind(angle, beaufort) { windAngle = angle; bf = beaufort; sock.rotation.y = angle; },
    step(t) {
      // windsock: hangs down in calm air, horizontal from about 5 Beaufort
      const lift = Math.min(1, bf / 5);
      const flutter = bf > 0 ? Math.sin(t * (3 + bf)) * 0.06 * (1 + bf * 0.2) : 0;
      sockArm.rotation.z = -(1 - lift) * 1.45 + flutter;
      sockBody.rotation.x = flutter * 0.8;
      clouds.forEach((c, i) => {
        c.position.x += Math.cos(windAngle) * (0.4 + bf * 0.3) * 0.02;
        c.position.z -= Math.sin(windAngle) * (0.4 + bf * 0.3) * 0.02;
        if (c.position.length() > 2600) c.position.multiplyScalar(-0.9);
      });
    },
  };
}

function makeHill(THREE, rnd, top) {
  // an elongated rock: a cliff near the top, gentler slopes below, a flat summit
  const geo = new THREE.CylinderGeometry(1, 1, 1, 96, 12, false);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  const prof = (h) => (h > 0.7 ? 1 + (1 - h) * 0.5 : 1.15 + (0.7 - h) * 0.6);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const h = v.y + 0.5, rr = Math.hypot(v.x, v.z), a = Math.atan2(v.z, v.x);
    const n = 1 + 0.07 * Math.sin(7 * a + 1 + 3 * h) + 0.05 * Math.sin(17 * a + 2 * h) + 0.03 * Math.sin(31 * a + 5 * h);
    const f = rr * prof(h) * n;
    const yn = rr > 0.99 && h > 0.02 && h < 0.98 ? Math.sin(a * 13 + h * 9) * 1.5 : 0;
    pos.setXYZ(i, Math.cos(a) * f * 150, h * top + yn, Math.sin(a) * f * 78);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x9d8b6c, flatShading: true, roughness: 1 }));
}

function makeParthenon(THREE, marble, dark) {
  const g = new THREE.Group();
  const L = 69.5, W = 30.9, colH = 10.4;
  // three steps of the crepidoma
  [[L + 4, 0.55, W + 4], [L + 2, 0.55, W + 2], [L, 0.55, W]].forEach(([l, h, w], i) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(l, h, w), i ? marble : dark); s.position.y = 0.275 + i * 0.55; g.add(s);
  });
  const base = 1.65;
  // columns: 8 on each end, 17 on each long side (corners shared); some middle columns are missing
  const spots = [];
  const sx = (L - 2) / 16, sz = (W - 2) / 7;
  for (let i = 0; i < 17; i++) { spots.push([-L / 2 + 1 + i * sx, W / 2 - 1, 'n', i]); spots.push([-L / 2 + 1 + i * sx, -W / 2 + 1, 's', i]); }
  for (let j = 1; j < 7; j++) { spots.push([-L / 2 + 1, -W / 2 + 1 + j * sz, 'w', j]); spots.push([L / 2 - 1, -W / 2 + 1 + j * sz, 'e', j]); }
  const keep = spots.filter(([, , side, i]) => !(side === 's' && i >= 6 && i <= 11) && !(side === 'n' && i >= 8 && i <= 10));
  const colGeo = new THREE.CylinderGeometry(0.82, 0.97, colH, 16);
  const cols = new THREE.InstancedMesh(colGeo, marble, keep.length);
  const m = new THREE.Matrix4();
  keep.forEach(([x, z], k) => { m.makeTranslation(x, base + colH / 2, z); cols.setMatrixAt(k, m); });
  g.add(cols);
  const capGeo = new THREE.BoxGeometry(2.0, 0.5, 2.0);
  const caps = new THREE.InstancedMesh(capGeo, marble, keep.length);
  keep.forEach(([x, z], k) => { m.makeTranslation(x, base + colH + 0.25, z); caps.setMatrixAt(k, m); });
  g.add(caps);
  // entablature: complete over the ends, broken in the middle of the long sides
  const top = base + colH + 0.5, eh = 3.3;
  const ends = [[-L / 2 + 9, 18], [L / 2 - 9, 18]];
  ends.forEach(([x, l]) => {
    const e = new THREE.Mesh(new THREE.BoxGeometry(l, eh, W - 0.4), dark); e.position.set(x, top + eh / 2, 0); g.add(e);
  });
  const n = new THREE.Mesh(new THREE.BoxGeometry(L - 36, eh * 0.7, 2), marble); n.position.set(-6, top + eh * 0.35, W / 2 - 1); g.add(n);
  // pediments: low triangles (about 13.5 degrees) at both ends, the eastern one more damaged
  const tri = new THREE.Shape(); tri.moveTo(-W / 2 + 0.2, 0); tri.lineTo(W / 2 - 0.2, 0); tri.lineTo(0, 3.7); tri.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(tri, { depth: 1.4, bevelEnabled: false });
  [[-L / 2 + 0.3, 1], [L / 2 - 1.7, 0.65]].forEach(([x, keepFrac]) => {
    const p = new THREE.Mesh(pedGeo, marble); p.rotation.y = Math.PI / 2; p.position.set(x, top + eh, 0); p.scale.y = keepFrac; g.add(p);
  });
  // remains of the inner chamber (cella) walls
  [[-14, 6], [10, 4], [22, 7]].forEach(([x, h]) => {
    for (const z of [-W / 2 + 6, W / 2 - 6]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(12, h, 1.1), dark); w.position.set(x, base + h / 2, z); g.add(w);
    }
  });
  return g;
}

function makeErechtheion(THREE, marble, dark) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(23, 8, 11.6), dark); body.position.y = 4; g.add(body);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(23.4, 1, 12), marble); roof.position.y = 8.5; g.add(roof);
  // porch of the maidens (Caryatids) on the south side
  const porch = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.8, 3.8), marble); porch.position.set(-6, 5.6, 7.2); g.add(porch);
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 2.3, 10), marble);
    c.position.set(-8.2 + (i % 4) * 1.45, 4.05, i < 4 ? 8.6 : 6.2 + (i - 4) * 0); if (i >= 4) c.position.x = -8.2 + (i - 4) * 4.35;
    g.add(c);
  }
  const podium = new THREE.Mesh(new THREE.BoxGeometry(6, 2.9, 4), dark); podium.position.set(-6, 1.45, 7.2); g.add(podium);
  // north porch columns
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 7.5, 12), marble); c.position.set(6 + i * 2.6, 3.75, -8.5); g.add(c);
  }
  const np = new THREE.Mesh(new THREE.BoxGeometry(10.6, 1, 4.2), marble); np.position.set(9.9, 8, -7.9); g.add(np);
  return g;
}

function makePropylaea(THREE, marble, dark) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.BoxGeometry(16, 11, 24), dark); core.position.set(4, 5.5, 0); g.add(core);
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 8.8, 14), marble); c.position.set(-5, 4.4, -9 + i * 3.6); g.add(c);
  }
  const ent = new THREE.Mesh(new THREE.BoxGeometry(3, 2.2, 21), marble); ent.position.set(-5, 9.9, 0); g.add(ent);
  for (const z of [-20, 20]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(12, 8, 10), dark); wing.position.set(-2, 4, z); g.add(wing);
  }
  // temple of Athena Nike on its bastion
  const bastion = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 9), new THREE.MeshStandardMaterial({ color: 0xa8977a, flatShading: true }));
  bastion.position.set(-10, -1, 26); g.add(bastion);
  const nike = new THREE.Mesh(new THREE.BoxGeometry(8, 4.5, 5.4), marble); nike.position.set(-10, 4.25, 26); g.add(nike);
  return g;
}

function makeCity(THREE, rnd, center) {
  const N = 1400;
  const mat = new THREE.MeshStandardMaterial({ color: 0xece5d8, roughness: 1 });
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const col = new THREE.Color();
  let k = 0;
  while (k < N) {
    const a = rnd() * Math.PI * 2, r = 240 + rnd() * 900;
    const x = center.x + Math.cos(a) * r * 1.2, z = center.z + Math.sin(a) * r;
    if (Math.hypot(x, z) < 220) continue;                       // keep the park open
    // open green ground (as around the Ancient Agora and Thiseio) between the park and the hill
    const toPark = Math.atan2(-center.z, -center.x), here = Math.atan2(z - center.z, x - center.x);
    if (Math.abs(Math.atan2(Math.sin(here - toPark), Math.cos(here - toPark))) < 0.9) continue;
    const h = 6 + rnd() * 12;
    s.set(14 + rnd() * 22, h, 12 + rnd() * 20); p.set(x, h / 2, z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 0.5);
    m.compose(p, q, s); mesh.setMatrixAt(k, m);
    col.setHSL(0.09, 0.15 + rnd() * 0.15, 0.78 + rnd() * 0.12); mesh.setColorAt(k, col);
    k++;
  }
  return mesh;
}

function cloudTexture(THREE) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  const r = mulberry(3);
  for (let i = 0; i < 14; i++) {
    const cx = 40 + r() * 176, cy = 50 + r() * 40, rad = 22 + r() * 30;
    const gr = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function mulberry(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
