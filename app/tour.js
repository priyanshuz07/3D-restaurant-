import * as T from "./three.js";
import { software } from "./software.js";
const pi = Math.PI,
  tau = 2 * pi,
  V = T.Vector3;
export function tour(canvas, change, show) {
  const context = canvas.getContext("webgl2", {
    antialias: true,
    alpha: false,
  });
  const renderer = context
    ? new T.WebGLRenderer({ canvas, context })
    : software(canvas);
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(65, 1, 0.034, 180);
  scene.background = new T.Color(0x515887);
  let seed = 216;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function texture(n, paint) {
    const c = document.createElement("canvas");
    c.width = c.height = n;
    paint(c.getContext("2d"), n);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }
  const grain = texture(512, (g, n) => {
    g.fillStyle = "#ebdcca";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = "rgba(73,25,5," + rand() * 0.2 + ")";
      g.fillRect(rand() * n, rand() * n, rand() * 240 - 120, 0.8 * rand());
    }
  });
  const plaster = texture(256, (g, n) => {
    g.fillStyle = "#ebdfd0";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 37000; i++) {
      g.fillStyle = rand() < 0.5 ? "#ffffff32" : "#501e0522";
      g.fillRect(rand() * n, rand() * n, 1.7, 1.7);
    }
  });
  const shadow = texture(128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "#170800ca");
    grad.addColorStop(0.52, "#1c090064");
    grad.addColorStop(1, "#1a080000");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
  const glow = texture(128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    ["#fff7cbec", "#ffb43f81", "#ff8e2040", "#ff740018", "#ff720000"].forEach(
      (c, i) => grad.addColorStop([0, 0.09, 0.24, 0.52, 1][i], c),
    );
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
  const tile = texture(1024, (g, n) => {
    g.fillStyle = "#907965";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        g.fillStyle = ["#ebdbc3", "#deceb6", "#dfcbb5", "#eedfca"][
          Math.floor(rand() * 4)
        ];
        g.fillRect(i * 256 + 1, j * 256 + 1, 254, 254);
        g.save();
        g.translate(128 + i * 256, 128 + j * 256);
        g.rotate(pi / 4);
        g.fillStyle = "#514032";
        g.fillRect(-29, -29, 58, 58);
        g.strokeStyle = "#af9063";
        g.lineWidth = 2;
        g.strokeRect(-24, -24, 48, 48);
        g.restore();
      }
    for (let i = 0; i < 125000; i++) {
      g.fillStyle = rand() < 0.5 ? "#fff2" : "#75533715";
      g.fillRect(rand() * n, rand() * n, rand() * 6, rand() * 4);
    }
  });
  tile.repeat.set(6, 7);
  const mats = { grain, plaster, shadow, tile },
    batches = new Map(),
    los = [];
  const wood = 0x65351f,
    dark = 0x351d16,
    brass = 0xd89c52,
    cream = 0xffe5be,
    red = 0xb45732,
    white = 0xfff4de;
  const unit = new T.BoxGeometry(),
    flat = new T.PlaneGeometry(),
    ball = new T.SphereGeometry(1, 12, 8),
    leaf = new T.OctahedronGeometry(1, 0);
  const matrix = new T.Matrix4(),
    mx = new T.Matrix4(),
    normal = new T.Matrix3(),
    vec = new V(),
    norm = new V(),
    q = new T.Quaternion();
  let base = new T.Matrix4();
  function group(x, y, z, a, f) {
    const before = base;
    base = before
      .clone()
      .multiply(new T.Matrix4().makeRotationY(a).setPosition(x, y, z));
    f();
    base = before;
  }
  function put(geo, x, y, z, w, h, d, color, m = "", rot = null) {
    if (!batches.has(m)) batches.set(m, { p: [], c: [], u: [], i: [] });
    const b = batches.get(m),
      start = b.p.length / 3,
      attr = geo.attributes;
    if (rot?.isQuaternion) q.copy(rot);
    else q.setFromEuler(new T.Euler(...(rot || [0, 0, 0])));
    matrix.multiplyMatrices(
      base,
      mx.compose(vec.set(x, y, z), q, new V(w, h, d)),
    );
    normal.getNormalMatrix(matrix);
    const col = new T.Color(color);
    for (let i = 0; i < attr.position.count; i++) {
      vec.fromBufferAttribute(attr.position, i).applyMatrix4(matrix);
      norm.fromBufferAttribute(attr.normal, i).applyMatrix3(normal).normalize();
      const { x: X, y: Y, z: Z } = vec;
      let l = 0.54 + 0.26 * norm.y - 0.12 * norm.x - 0.16 * norm.z;
      l *= 0.65 + Math.min(0.44, Y * 0.94);
      l += 0.28 * Math.max(0, 1 - (Z + 5) * 0.32);
      l += 0.18 * Math.max(0, Math.sin(X * 2 + Y) * Math.cos(Z * 1.6));
      if (m === "lit" || m === "shadow") l = 1;
      if (m === "gold")
        l =
          0.29 +
          Math.pow(Math.abs(norm.x * 0.88 + norm.z * 0.475), 14) * 1.4 +
          0.78 * Math.max(0, norm.y);
      if (m === "tile")
        l =
          0.29 +
          0.2 * Math.cos(X * 2.4) * Math.cos(Z * 1.4) +
          0.23 * Math.exp(-X * X * 0.7) +
          0.3 * Math.max(0, 1 - (Z + 5) * 0.35);
      b.p.push(X, Y, Z);
      b.c.push(
        col.r * l,
        col.g * l * (m === "lit" ? 1 : 0.9),
        col.b * l * (m === "lit" ? 1 : 0.8),
      );
      if (mats[m]) b.u.push(attr.uv.getX(i), attr.uv.getY(i));
    }
    if (geo.index)
      for (let i = 0; i < geo.index.count; i++)
        b.i.push(start + geo.index.getX(i));
    else for (let i = 0; i < attr.position.count; i++) b.i.push(start + i);
  }
  const box = (x, y, z, w, h, d, c = wood, m = "grain", r) =>
    put(unit, x, y, z, w, h, d, c, m, r);
  const orb = (x, y, z, w, h, d, c, m = "", r) =>
    put(ball, x, y, z, w, h, d, c, m, r);
  const cylCache = new Map();
  function cyl(x, y, z, r, h, c, m = "", top = r, n = 24, rot) {
    const k = [top / r, n].join();
    if (!cylCache.has(k))
      cylCache.set(k, new T.CylinderGeometry(top / r, 1, 1, n));
    put(cylCache.get(k), x, y, z, r, h, r, c, m, rot);
  }
  function rod(a, b, r, c, m = "", end = r) {
    const p = new V(...a),
      v = new V(...b).sub(p),
      len = v.length();
    p.addScaledVector(v, 0.5);
    cyl(
      p.x,
      p.y,
      p.z,
      r,
      len,
      c,
      m,
      end,
      7,
      new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), v.normalize()),
    );
  }
  function shade(x, z, w, d, y = 0.007) {
    put(flat, x, y, z, w, d, 1, 0xffffff, "shadow", [-pi / 2, 0, 0]);
  }
  const lights = new T.SpriteMaterial({
    map: glow,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.63,
  });
  function halo(x, y, z, s) {
    const light = new T.Sprite(lights);
    light.position.set(x, y, z).applyMatrix4(base);
    light.scale.setScalar(s);
    scene.add(light);
  }
  const barrier = (x, z, w, d) => los.push([x, z, w, d]);
  // Stone floor, loggia, timber ceiling
  put(
    new T.PlaneGeometry(1, 1, 100, 116),
    0,
    0,
    -1.5,
    15,
    17,
    1,
    0xffffff,
    "tile",
    [-pi / 2, 0, 0],
  );
  box(0, 4.54, 1, 15, 0.16, 12, 0x683619);
  for (let i = -37; i <= 37; i++)
    box(i * 0.2, 4.447, 1, 0.19, 0.04, 12, 0x70442c);
  for (let i = -2; i <= 2; i++) {
    box(i * 3, 4.27, 1, 0.22, 0.37, 12, dark);
    box(i * 3, 4.07, 1, 0.24, 0.025, 12, brass, "gold");
  }
  for (const z of [-4.8, -1.1, 2.8, 6.7]) box(0, 4.19, z, 15, 0.27, 0.23, dark);
  function arch(x, z, angle, width) {
    group(x, 0, z, angle, () => {
      const r = width / 2 - 0.31,
        h = 4.06 - r;
      const s = new T.Shape();
      s.moveTo(-r, h);
      s.absarc(0, h, r, pi, 0, true);
      s.lineTo(r, 4.55);
      s.lineTo(-r, 4.55);
      s.closePath();
      put(
        new T.ExtrudeGeometry(s, {
          depth: 0.5,
          bevelEnabled: false,
          curveSegments: 24,
        }),
        0,
        0,
        -0.25,
        1,
        1,
        1,
        0xe0ae7b,
        "plaster",
      );
      const trim = new T.TorusGeometry(r + 0.065, 0.067, 8, 52, pi);
      for (const a of [-1, 1]) {
        box(a * (r + 0.155), 2.26, 0, 0.31, 4.52, 0.5, 0xe0ae7b, "plaster");
        box(a * (r + 0.16), 0.21, 0, 0.38, 0.42, 0.61, dark);
        box(a * (r + 0.16), h, 0, 0.39, 0.11, 0.64, brass, "gold");
        put(trim, 0, h, a * 0.25, 1, 1, 1, 0xbd7643);
        box(a * (r + 0.052), h / 2, 0, 0.1, h, 0.58, 0xc99565, "plaster");
      }
    });
  }
  for (const x of [-5, 0, 5]) arch(x, -4.8, 0, 5);
  for (const x of [-7.5, 7.5]) {
    for (const z of [-2.8, 1.2, 5.2]) arch(x, z, pi / 2, 4);
    for (let z = -4.8; z < 7.5; z += 4) barrier(x, z, 0.58, 0.61);
  }
  for (const x of [-7.5, -2.5, 2.5, 7.5]) barrier(x, -4.8, 0.62, 0.6);
  box(0, 2.22, 7, 15, 4.55, 0.28, 0xb97348, "plaster");
  for (let x = -7.4; x <= 7.41; x += 0.145)
    box(x, 0.58, 6.79, 0.113, 1.16, 0.14, dark);
  box(0, 1.17, 6.75, 15, 0.075, 0.13, brass, "gold");
  function railing(x, z, a, w) {
    group(x, 0, z, a, () => {
      box(0, 1, 0, w, 0.063, 0.058, 0x44271c);
      box(0, 0.12, 0, w, 0.04, 0.04, dark);
      for (let i = -w / 2; i <= w / 2; i += 0.2)
        cyl(i, 0.55, 0, 0.014, 0.88, 0x432f26, "", 0.014, 6);
    });
  }
  railing(0, -9.93, 0, 15);
  for (const a of [-1, 1]) {
    railing(a * 7.44, -7.4, pi / 2, 5.1);
    railing(a * 7.44, 1, pi / 2, 12);
  }
  // Linen pendant shades and ribbing
  function lamp(x, z, y, r) {
    cyl(x, (4.4 + y) / 2, z, 0.012, 4.4 - y, dark);
    cyl(x, y + 0.54 * r, z, 0.057, 0.19, brass, "gold");
    const geo = new T.SphereGeometry(1, 40, 18);
    put(geo, x, y, z, r, r * 0.64, r, 0xffce80, "lit");
    for (let i = 0; i < 24; i++) {
      const a = (i * tau) / 24;
      put(
        new T.TorusGeometry(1, 0.012, 3, 16, pi).rotateZ(-pi / 2),
        x,
        y,
        z,
        r * 1.009,
        r * 0.648,
        r * 1.009,
        0xa65b1c,
        "lit",
        [0, a, 0],
      );
    }
    cyl(x, y - r * 0.602, z, r * 0.36, 0.04, dark);
    cyl(x, y - r * 0.64, z, r * 0.31, 0.025, 0xfff2c2, "lit");
    halo(x, y - 0.4 * r, z + r * 0.76, 1.6 * r);
  }
  function candle(x, y, z) {
    cyl(x, y + 0.02, z, 0.075, 0.04, brass, "gold");
    cyl(x, y + 0.107, z, 0.061, 0.15, 0xffcd72, "lit");
    orb(x, y + 0.21, z, 0.018, 0.048, 0.018, 0xfffae6, "lit");
    halo(x, y + 0.22, z, 0.63);
  }
  function glass(x, y, z) {
    cyl(x, y, z, 0.038, 0.006, 0xe2bb8e, "gold");
    cyl(x, y + 0.052, z, 0.005, 0.105, white, "gold", 0.005, 6);
    cyl(x, y + 0.124, z, 0.014, 0.054, 0x711b19, "", 0.047, 12);
    cyl(x, y + 0.153, z, 0.048, 0.005, 0xb35a38, "gold", 0.048, 12);
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      rod(
        [x + 0.047 * Math.cos(a), y + 0.147, z + 0.047 * Math.sin(a)],
        [x + 0.038 * Math.cos(a), y + 0.21, z + 0.038 * Math.sin(a)],
        0.0017,
        white,
        "gold",
      );
    }
    put(
      new T.TorusGeometry(0.038, 0.0023, 4, 16),
      x,
      y + 0.21,
      z,
      1,
      1,
      1,
      white,
      "gold",
      [pi / 2, 0, 0],
    );
  }
  function chair(x, z, a) {
    group(x, 0, z, a, () => {
      shade(0, 0, 0.85, 0.85);
      for (const k of [-1, 1])
        for (const j of [-1, 1])
          rod(
            [k * 0.196, 0, j * 0.2],
            [k * 0.16, 0.46, j * 0.15],
            0.018,
            dark,
            "",
            0.032,
          );
      cyl(0, 0.43, 0, 0.242, 0.085, dark);
      cyl(0, 0.485, 0, 0.248, 0.084, red, "", 0.242);
      for (const j of [-1, 1])
        rod([j * 0.18, 0.44, 0.14], [j * 0.214, 0.89, 0.165], 0.025, wood);
      const back = new T.CylinderGeometry(
        0.29,
        0.26,
        0.22,
        24,
        1,
        true,
        -1.32,
        2.64,
      );
      put(back, 0, 0.793, 0, 1, 1, 1, 0xb96337, "plaster");
      for (const k of [-1, 1])
        put(
          new T.TorusGeometry(k === 1 ? 0.29 : 0.26, 0.024, 6, 24, 2.64),
          0,
          0.793 + k * 0.112,
          0,
          1,
          1,
          1,
          wood,
          "",
          [pi / 2, 0, 0.25],
        );
    });
  }
  function table(x, z, n = 4, r = 0.77) {
    barrier(x, z, 1.04, 1.04);
    group(x, 0, z, 0, () => {
      shade(0, 0, 3.7, 3.7);
      shade(0, 0, 1.5, 1.5, 0.01);
      cyl(0, 0.05, 0, 0.36, 0.09, brass, "gold", 0.32);
      cyl(0, 0.392, 0, 0.225, 0.66, dark, "grain", 0.143);
      for (let i = 0; i < 24; i++)
        rod(
          [
            0.21 * Math.sin((i * pi) / 12),
            0.08,
            0.21 * Math.cos((i * pi) / 12),
          ],
          [
            0.143 * Math.sin((i * pi) / 12),
            0.715,
            0.143 * Math.cos((i * pi) / 12),
          ],
          0.012,
          wood,
        );
      cyl(0, 0.719, 0, r, 0.067, brass, "gold", r, 48);
      cyl(0, 0.765, 0, r + 0.01, 0.064, 0xffdeb5, "plaster", r, 48);
      for (let i = 0; i < n; i++) {
        const a = (i * tau) / n + (n === 2 ? pi * 0.5 : 0.68);
        group(0, 0, 0, a, () => {
          chair(0, r + 0.18, 0);
          const u = r - 0.228;
          cyl(0, 0.804, u, 0.165, 0.012, 0x885126, "gold");
          cyl(0, 0.815, u, 0.135, 0.018, white, "", 0.15);
          cyl(0, 0.826, u, 0.114, 0.008, cream);
          box(
            0,
            0.84,
            u,
            0.091,
            0.019,
            0.223,
            0x9b532f,
            "plaster",
            [0, -0.22, 0],
          );
          for (const k of [-1, 1])
            box(k * 0.19, 0.815, u, 0.014, 0.01, 0.186, brass, "gold");
          glass(0.168, 0.806, u - 0.16);
        });
      }
      candle(0.095, 0.8, 0);
      candle(-0.07, 0.8, 0.083);
      cyl(-0.09, 0.9, -0.084, 0.071, 0.2, 0x374932, "", 0.041);
      for (let i = 0; i < 7; i++) {
        const a = (i * tau) / 7,
          v = [
            -0.09 + 0.13 * Math.sin(a),
            1.11 + rand() * 0.12,
            -0.084 + 0.12 * Math.cos(a),
          ];
        rod([-0.09, 0.97, -0.084], v, 0.004, 0x384f21);
        orb(...v, 0.045, 0.037, 0.045, i % 2 ? 0xffb782 : cream);
      }
    });
  }
  for (const x of [-2.37, 2.37])
    for (const z of [-2.03, 2.1]) {
      table(x, z);
      lamp(x, z, 2.65, 0.65);
    }
  for (const x of [-5, -2.54, 2.54, 5]) table(x, -7.68, 2, 0.55);
  for (const z of [-2.1, 1.85]) {
    table(5.93, z, 2, 0.6);
    lamp(5.93, z, 2.44, 0.41);
  }
  for (const z of [-2, 1.4, 4.8]) lamp(0, z, 3.44, 0.45);
  // Copper bar and illuminated bottle shelves on the west side
  group(-6.95, 0, 0, pi / 2, () => {
    box(0, 2, -0.24, 7.1, 4, 0.23, dark);
    for (const x of [-2.28, 0, 2.28]) {
      box(x, 1.89, -0.08, 2.1, 2.89, 0.12, 0xb55e24, "lit");
      for (let k = 0; k < 4; k++) {
        const y = 1 + k * 0.56;
        box(x, y, 0.12, 2.17, 0.055, 0.35, wood);
        box(x, y + 0.042, 0.075, 2.04, 0.037, 0.14, 0xffdb8f, "lit");
        for (let j = 0; j < 10; j++) {
          const bx = x - 0.913 + 0.199 * j,
            h = 0.186 + 0.125 * rand(),
            r = 0.048 + 0.025 * rand();
          const c = [0x465326, 0x41251a, 0x844017, 0x172a20, 0x472621][
            Math.floor(rand() * 5)
          ];
          cyl(bx, y + h / 2 + 0.037, 0.145, r, h, c, "", r, 10);
          cyl(bx, y + h + 0.067, 0.145, r, 0.06, c, "", r * 0.39, 10);
          cyl(bx, y + h + 0.142, 0.145, r * 0.39, 0.105, c, "", r * 0.39, 8);
          cyl(
            bx,
            y + h + 0.2,
            0.145,
            r * 0.45,
            0.04,
            brass,
            "gold",
            r * 0.45,
            8,
          );
          cyl(
            bx,
            y + h / 2 + 0.033,
            0.145,
            r + 0.001,
            h * 0.48,
            j % 3 ? cream : red,
            "",
            r + 0.001,
            10,
          );
        }
      }
    }
    box(0, 0.53, 1.38, 7, 1.06, 0.78, dark);
    for (let i = -45; i <= 45; i++)
      cyl(i * 0.076, 0.53, 1.784, 0.035, 1.04, 0xb06230, "grain", 0.035, 8);
    box(0, 1.08, 1.38, 7.18, 0.109, 1, 0xf1c998, "plaster");
    box(0, 1.008, 1.81, 7.06, 0.039, 0.047, 0xffba52, "lit");
    box(0, 0.086, 1.789, 7.06, 0.142, 0.06, brass, "gold");
    for (const x of [-2.6, -1.3, 0, 1.3, 2.6]) {
      candle(x, 1.14, 1.54);
      lamp(x, 1.34, 2.48, 0.25);
      cyl(x, 0.04, 2.28, 0.24, 0.069, brass, "gold");
      cyl(x, 0.39, 2.28, 0.055, 0.7, brass, "gold");
      cyl(x, 0.742, 2.28, 0.24, 0.11, 0x4b6148);
      shade(x, 2.28, 0.99, 0.99);
    }
  });
  barrier(-5.98, 0, 1.66, 3.74);
  function tree(x, z, height) {
    barrier(x, z, 0.53, 0.53);
    group(x, 0, z, 0, () => {
      shade(0, 0, 2, 2);
      cyl(0, 0.39, 0, 0.31, 0.76, 0xaf5932, "plaster", 0.457);
      cyl(0, 0.74, 0, 0.478, 0.115, 0xc87047, "plaster");
      cyl(0, 0.8, 0, 0.426, 0.03, dark);
      const h = height * 0.66;
      rod([0, 0.7, 0], [-0.12, 1.34, 0], 0.113, dark, "", 0.087);
      rod([-0.12, 1.34, 0], [0, h, 0.07], 0.092, wood, "", 0.048);
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4,
          r = 0.34 + rand() * 0.64,
          b = [Math.cos(a) * r, h + 0.8 * rand(), Math.sin(a) * r];
        rod([-0.1, 1.29 + rand() * 0.57, 0], b, 0.04, wood, "", 0.008);
        for (let j = 0; j < 6; j++) {
          const v = [
            b[0] + rand() * 0.59 - 0.3,
            b[1] + rand() * 0.52,
            b[2] + rand() * 0.59 - 0.3,
          ];
          rod(b, v, 0.012, dark, "", 0.003);
          for (let l = 0; l < 8; l++)
            put(
              leaf,
              v[0] + rand() * 0.35 - 0.17,
              v[1] + rand() * 0.35 - 0.18,
              v[2] + rand() * 0.35 - 0.17,
              0.045,
              0.147,
              0.025,
              [0x99a457, 0xa9ad5c, 0x5d8738, 0x39532b, 0x74893b][l % 5],
              "",
              [rand() * 4, rand() * 4, rand() * 4],
            );
        }
      }
    });
  }
  for (const k of [-1, 1]) {
    tree(k * 2.58, -4.17, 3.12);
    tree(k * 5.85, 5.14, 3.64);
    tree(k * 6.79, -8.85, 2.77);
    for (let i = 0; i < 20; i++) {
      const x = k * (0.1 + i * 0.366),
        y = 3.2 + 0.72 * Math.pow(i <= 10 ? i / 10 : (i - 15) / 5, 2);
      rod(
        [x, y, -9.55],
        [
          x + k * 0.366,
          3.2 + 0.72 * Math.pow(i < 10 ? (i + 1) / 10 : (i - 14) / 5, 2),
          -9.55,
        ],
        0.01,
        dark,
      );
      orb(x, y - 0.064, -9.55, 0.044, 0.063, 0.044, 0xffefba, "lit");
      halo(x, y - 0.069, -9.5, 0.4);
    }
  }
  for (const x of [-7.35, -3.75, 3.75, 7.35])
    cyl(x, 1.98, -9.55, 0.037, 3.96, dark);
  // Host station
  barrier(0, 6.02, 1.41, 0.48);
  box(0, 0.58, 6.02, 2.7, 1.16, 0.78, dark);
  for (let i = -18; i <= 18; i++) cyl(i * 0.072, 0.55, 5.621, 0.032, 1.1, wood);
  box(0, 1.14, 6.02, 2.82, 0.085, 0.89, cream, "plaster");
  candle(-1, 1.19, 5.91);
  candle(1, 1.19, 5.91);
  const sign = texture(512, (g) => {
    g.fillStyle = "#ffdf9d";
    g.textAlign = "center";
    g.font = "73px Georgia";
    g.fillText("A M B R A", 256, 260);
    g.font = "24px Georgia";
    g.fillText("R I S T O R A N T E", 256, 310);
  });
  const logo = new T.Mesh(
    new T.PlaneGeometry(4.2, 4.2),
    new T.MeshBasicMaterial({ map: sign, transparent: true }),
  );
  logo.position.set(0, 2.72, 6.82);
  logo.rotation.y = pi;
  scene.add(logo);
  // Static geometry is combined by surface type for mobile GPUs.
  for (const [key, b] of batches) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(b.p, 3));
    g.setIndex(b.i);
    g.setAttribute("color", new T.Float32BufferAttribute(b.c, 3));
    if (b.u.length) g.setAttribute("uv", new T.Float32BufferAttribute(b.u, 2));
    const mat = new T.MeshBasicMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      map: mats[key] || null,
      transparent: key === "shadow",
      depthWrite: key !== "shadow",
    });
    scene.add(new T.Mesh(g, mat));
  }
  batches.clear();
  let dirty = true,
    dead = false;
  const lake = new T.TextureLoader().load("/lake.png", () => {
    dirty = true;
  });
  lake.colorSpace = T.SRGBColorSpace;
  lake.wrapS = T.MirroredRepeatWrapping;
  lake.repeat.set(4, 1);
  const view = new T.Mesh(
    new T.CylinderGeometry(67, 67, 39, 90, 96, true),
    new T.MeshBasicMaterial({ map: lake, side: T.BackSide }),
  );
  const uv = view.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setY(i, 0.5 + 0.498 * Math.tanh((uv.getY(i) - 0.5) * 10.8));
  view.scale.y = 6;
  view.scale.x = -1;
  view.position.y = 4.7;
  view.rotation.y = 0.86;
  scene.add(view);
  const spots = [
    [0, 5.13, 0, -0.119],
    [-3.15, -0.1, pi / 2, -0.1],
    [0, -5.69, -0.426, -0.115],
    [4.31, 4.6, 0.38, -0.15],
  ];
  const keys = new Set(),
    ray = new T.Raycaster(),
    floor = new T.Plane(new V(0, 1, 0), 0);
  let [x, z, yaw, pitch] = spots[0],
    route = [],
    aim = null,
    down = null,
    walk = [0, 0],
    previous = 0,
    loop = 0,
    paused = false;
  const clear = (a, b) =>
    a > -7.11 &&
    a < 7.11 &&
    b > -9.37 &&
    b < 6.47 &&
    !los.some(
      ([cx, cz, w, h]) =>
        Math.abs(cx - a) < w + 0.163 && Math.abs(cz - b) < h + 0.163,
    );
  function visible(a, b, u, v) {
    const n = Math.ceil(Math.hypot(a - u, b - v) / 0.09);
    for (let i = 1; i <= n; i++)
      if (!clear(a + ((u - a) * i) / n, b + ((v - b) * i) / n)) return false;
    return true;
  }
  function path(tx, tz) {
    if (!clear(tx, tz)) return [];
    if (visible(x, z, tx, tz)) return [[tx, tz]];
    const queue = [[x, z, -1]],
      seen = new Set();
    for (let i = 0; i < queue.length && i < 6500; i++) {
      const [a, b] = queue[i];
      if (visible(a, b, tx, tz)) {
        const p = [[tx, tz]];
        for (let j = i; j > 0; j = queue[j][2]) p.unshift(queue[j].slice(0, 2));
        const out = [];
        let p1 = x,
          p2 = z;
        while (p.length) {
          let t = p.length - 1;
          while (t > 0 && !visible(p1, p2, ...p[t])) t--;
          [p1, p2] = p[t];
          out.push([p1, p2]);
          p.splice(0, t + 1);
        }
        return out;
      }
      for (const [da, db] of [
        [0.22, 0],
        [-0.22, 0],
        [0, 0.22],
        [0, -0.22],
      ]) {
        const u = a + da,
          v = b + db,
          k = Math.round(u / 0.22) + 100 * Math.round(v / 0.22);
        if (!seen.has(k) && clear(u, v)) {
          queue.push([u, v, i]);
          seen.add(k);
        }
      }
    }
    return [];
  }
  function go(i) {
    const [u, v, a, b] = spots[i];
    route = path(u, v);
    aim = [a, b];
    change(i);
    dirty = true;
    if (
      !context ||
      !route.length ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      x = u;
      z = v;
      yaw = a;
      pitch = b;
      route = [];
      aim = null;
    }
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.6, Math.sqrt(2300000 / (w * h))),
    );
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.fov = w < h ? 79 : 64;
    cam.updateProjectionMatrix();
    dirty = true;
  }
  const abort = new AbortController();
  const on = (obj, event, fn) =>
    obj.addEventListener(event, fn, { signal: abort.signal });
  on(window, "resize", resize);
  resize();
  on(canvas, "pointerdown", (e) => {
    if (paused) return;
    canvas.setPointerCapture(e.pointerId);
    down = [e.clientX, e.clientY, yaw, pitch, e.pointerId];
  });
  on(canvas, "pointermove", (e) => {
    if (!down || e.pointerId !== down[4]) return;
    const dx = e.clientX - down[0],
      dy = e.clientY - down[1];
    if (Math.hypot(dx, dy) < 4) return;
    aim = null;
    yaw = down[2] + dx * 0.005;
    pitch = Math.min(1.2, Math.max(-1.4, down[3] + dy * 0.004));
    dirty = true;
  });
  on(canvas, "pointercancel", () => (down = null));
  on(canvas, "pointerup", (e) => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) {
      ray.setFromCamera(
        {
          x: (e.clientX / innerWidth) * 2 - 1,
          y: 1 - (e.clientY / innerHeight) * 2,
        },
        cam,
      );
      const p = ray.ray.intersectPlane(floor, new V());
      if (p) {
        const tx = Math.min(7, Math.max(-7, p.x)),
          tz = Math.min(6.3, Math.max(-9.28, p.z));
        const surface = ray.ray.intersectPlane(
          new T.Plane(new V(0, 1, 0), -0.8),
          new V(),
        );
        const table =
          surface &&
          los.find(
            ([a, b, w]) =>
              w === 1.04 && Math.hypot(surface.x - a, surface.z - b) < 0.77,
          );
        if (table) show("menu");
        else {
          route = path(tx, tz);
          aim = null;
          if (route.length && !context) {
            x = tx;
            z = tz;
            route = [];
            dirty = true;
            change(z < -4.9 ? 2 : x < -3.35 ? 1 : x > 3.35 ? 3 : 0);
          }
        }
      }
    }
    down = null;
  });
  on(window, "keydown", (e) => {
    if (
      !paused &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      /^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code)
    ) {
      e.preventDefault();
      keys.add(e.code);
    }
  });
  on(window, "keyup", (e) => keys.delete(e.code));
  on(window, "blur", () => {
    keys.clear();
    walk = [0, 0];
    down = null;
  });
  const held = (k) => (keys.has(k) ? 1 : 0);
  function tick(t) {
    if (dead) return;
    loop = requestAnimationFrame(tick);
    const dt = Math.min(
      context ? 0.075 : 0.22,
      Math.max(0.001, (t - previous) / 1000),
    );
    previous = t;
    if (paused) return;
    const f =
        held("KeyW") +
        held("ArrowUp") -
        held("KeyS") -
        held("ArrowDown") +
        walk[1],
      r = held("KeyD") - held("KeyA") + walk[0],
      a = held("ArrowLeft") - held("ArrowRight");
    if (f || r || a) {
      route = [];
      aim = null;
      yaw += a * dt * 1.84;
      const s = (dt * 2.7) / Math.max(1, Math.hypot(f, r)),
        u = x + (r * Math.cos(yaw) - f * Math.sin(yaw)) * s,
        v = z - (r * Math.sin(yaw) + f * Math.cos(yaw)) * s;
      if (clear(u, z)) x = u;
      if (clear(x, v)) z = v;
      dirty = true;
      change(z < -4.9 ? 2 : x < -3.35 ? 1 : x > 3.35 ? 3 : 0);
    }
    if (route.length) {
      const [u, v] = route[0],
        d = Math.hypot(u - x, v - z),
        s = Math.min(1, (dt * (aim ? 4.1 : 2.7)) / Math.max(0.001, d));
      x += (u - x) * s;
      z += (v - z) * s;
      if (s === 1) route.shift();
      if (!aim) change(z < -4.9 ? 2 : x < -3.35 ? 1 : x > 3.35 ? 3 : 0);
      dirty = true;
    }
    if (aim) {
      const diff = aim[0] - yaw,
        turn = Math.atan2(Math.sin(diff), Math.cos(diff)),
        q = 1 - Math.exp(-4 * dt);
      yaw += turn * q;
      pitch += (aim[1] - pitch) * q;
      dirty = true;
      if (!route.length && Math.abs(turn) + Math.abs(aim[1] - pitch) < 0.002)
        aim = null;
    }
    if (dirty) {
      cam.position.set(x, 1.54, z);
      cam.rotation.set(pitch, yaw, 0, "YXZ");
      renderer.render(scene, cam);
      dirty = false;
    }
  }
  tick(performance.now());
  return {
    go,
    move: (u, v) => (walk = [u, v]),
    pause: (b) => {
      paused = b;
      keys.clear();
      walk = [0, 0];
      down = null;
      dirty = true;
    },
    destroy: () => {
      dead = true;
      cancelAnimationFrame(loop);
      abort.abort();
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      renderer.dispose();
    },
  };
}
