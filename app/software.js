// Perspective-correct triangle rasterizer for browsers without WebGL.
import { Matrix4, Vector3 } from "./three.js";
export function software(canvas) {
  const ctx = canvas.getContext("2d", { alpha: false }),
    textures = new WeakMap(),
    models = new WeakMap();
  const buffers = [],
    proj = new Matrix4(),
    m = new Matrix4();
  let frame,
    zbuf,
    W,
    H,
    stop = false,
    finish = 0,
    prev = 0;
  function init(w, h) {
    let cache = buffers.find((item) => item.w === w && item.h === h);
    if (!cache) {
      cache = {
        w,
        h,
        image: ctx.createImageData(w, h),
        depth: new Float32Array(w * h),
      };
      buffers.push(cache);
      if (buffers.length > 2) buffers.shift();
    }
    W = w;
    H = h;
    frame = cache.image;
    zbuf = cache.depth;
    zbuf.fill(0);
    new Uint32Array(frame.data.buffer).fill(0xff8275a1);
  }
  function pixels(map) {
    if (!map?.image) return null;
    if (!textures.has(map)) {
      const c = document.createElement("canvas"),
        g = c.getContext("2d"),
        im = map.image;
      c.width = im.width;
      c.height = im.height;
      g.drawImage(im, 0, 0);
      textures.set(map, {
        data: g.getImageData(0, 0, c.width, c.height).data,
        w: c.width,
        h: c.height,
        repeat: map.repeat.x,
        ry: map.repeat.y,
      });
    }
    return textures.get(map);
  }
  const srgb = (x) =>
    x <= 0.00313 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
  function prepare(o) {
    if (models.has(o)) return models.get(o);
    const g = o.geometry,
      a = g.attributes,
      p = a.position.array,
      n = p.length / 3,
      uv = a.uv?.array,
      col = a.color?.array;
    const buf = new Float32Array(8 * n);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 3; j++)
        buf[i * 8 + 3 + j] = col ? srgb(col[3 * i + j]) : 1;
      if (uv) {
        buf[i * 8 + 6] = uv[i * 2];
        buf[i * 8 + 7] = 1 - uv[i * 2 + 1];
      }
    }
    const data = { p, buf, idx: g.index.array };
    models.set(o, data);
    return data;
  }
  function triangle(buf, a, b, c, tex, transparent) {
    const za = 1 / buf[a + 2],
      zb = 1 / buf[b + 2],
      zc = 1 / buf[c + 2];
    const x = buf[a] * za + W / 2,
      y = buf[a + 1] * za + H / 2,
      u = buf[b] * zb + W / 2,
      v = buf[b + 1] * zb + H / 2,
      l = buf[c] * zc + W / 2,
      k = buf[c + 1] * zc + H / 2;
    const left = Math.max(0, Math.ceil(Math.min(x, u, l))),
      right = Math.min(W - 1, Math.floor(Math.max(x, u, l))),
      top = Math.max(0, Math.ceil(Math.min(y, v, k))),
      bottom = Math.min(H - 1, Math.floor(Math.max(y, v, k)));
    if (right < left || bottom < top) return;
    const det = (v - k) * (x - l) + (l - u) * (y - k);
    if (Math.abs(det) < 0.0001) return;
    const ax = (v - k) / det,
      ay = (l - u) / det,
      bx = (k - y) / det,
      by = (x - l) / det,
      data = frame.data;
    for (let j = top; j <= bottom; j++) {
      let a1 = ax * (left - l) + ay * (j - k),
        b1 = bx * (left - l) + by * (j - k);
      for (
        let i = left, offset = left + j * W;
        i <= right;
        i++, a1 += ax, b1 += bx, offset++
      ) {
        const c1 = 1 - a1 - b1;
        if (a1 < -0.00001 || b1 < -0.00001 || c1 < -0.00001) continue;
        const z = a1 * za + b1 * zb + c1 * zc;
        if (z < zbuf[offset]) continue;
        if (!transparent) zbuf[offset] = z;
        const aa = (a1 * za) / z,
          bb = (b1 * zb) / z,
          cc = 1 - aa - bb,
          id = offset * 4;
        let r = 255,
          g = 255,
          bl = 255,
          alpha = 1;
        if (tex) {
          let s =
              (aa * buf[a + 6] + bb * buf[b + 6] + cc * buf[c + 6]) *
              tex.repeat,
            t = (aa * buf[a + 7] + bb * buf[b + 7] + cc * buf[c + 7]) * tex.ry;
          if (tex.w !== tex.h) {
            s = 1 - Math.abs((s % 2) - 1);
            t = Math.max(0, Math.min(1, t));
          } else {
            s -= Math.floor(s);
            t -= Math.floor(t);
          }
          const idx =
            4 *
            (Math.min(tex.w - 1, (s * tex.w) | 0) +
              Math.min(tex.h - 1, (t * tex.h) | 0) * tex.w);
          r = tex.data[idx];
          g = tex.data[idx + 1];
          bl = tex.data[idx + 2];
          alpha = tex.data[idx + 3] / 255;
        }
        data[id] =
          data[id] * (1 - alpha) +
          alpha * r * (aa * buf[a + 3] + bb * buf[b + 3] + cc * buf[c + 3]);
        data[id + 1] =
          data[id + 1] * (1 - alpha) +
          alpha * g * (aa * buf[a + 4] + bb * buf[b + 4] + cc * buf[c + 4]);
        data[id + 2] =
          data[id + 2] * (1 - alpha) +
          alpha * bl * (aa * buf[a + 5] + bb * buf[b + 5] + cc * buf[c + 5]);
      }
    }
  }
  const clipped = new Float32Array(40),
    near = 0.035;
  function draw(o) {
    const { buf, p, idx } = prepare(o),
      tex = pixels(o.material.map),
      alpha = o.material.transparent;
    const f = m.multiplyMatrices(proj, o.matrixWorld).elements;
    for (let i = 0, j = 0; i < p.length; i += 3, j += 8) {
      const x = p[i],
        y = p[i + 1],
        z = p[i + 2];
      buf[j] = (f[0] * x + f[4] * y + f[8] * z + f[12]) * W * 0.5;
      buf[j + 1] = -(f[1] * x + f[5] * y + f[9] * z + f[13]) * H * 0.5;
      buf[j + 2] = f[3] * x + f[7] * y + f[11] * z + f[15];
    }
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 8,
        b = idx[i + 1] * 8,
        c = idx[i + 2] * 8;
      const za = buf[a + 2],
        zb = buf[b + 2],
        zc = buf[c + 2];
      if (za < near && zb < near && zc < near) continue;
      if (za >= near && zb >= near && zc >= near) {
        triangle(buf, a, b, c, tex, alpha);
        continue;
      }
      let d = 0,
        prev = c;
      for (let j = i; j < i + 3; j++) {
        const u = idx[j] * 8,
          h = buf[u + 2],
          v = buf[prev + 2];
        if (v < near !== h < near) {
          const t = (near - v) / (h - v);
          for (let k = 0; k < 8; k++)
            clipped[d++] = buf[prev + k] * (1 - t) + buf[u + k] * t;
        }
        if (h >= near) for (let k = 0; k < 8; k++) clipped[d++] = buf[u + k];
        prev = u;
      }
      triangle(clipped, 0, 8, 16, tex, alpha);
      if (d > 24) triangle(clipped, 0, 16, 24, tex, alpha);
    }
  }
  const point = new Vector3();
  function paint(scene, cam, fast) {
    if (stop) return;
    cam.updateMatrixWorld();
    scene.updateMatrixWorld();
    proj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const ratio = Math.min(
      fast ? 0.6 : 1.4,
      Math.sqrt(
        (fast ? 280000 : 2400000) / (canvas.clientWidth * canvas.clientHeight),
      ),
    );
    init(
      Math.max(1, Math.round(canvas.clientWidth * ratio)),
      Math.max(1, Math.round(canvas.clientHeight * ratio)),
    );
    for (const o of scene.children)
      if (o.isMesh && !o.material.transparent) draw(o);
    for (const o of scene.children)
      if (o.isMesh && o.material.transparent) draw(o);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    ctx.putImageData(frame, 0, 0);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.62;
    for (const o of scene.children)
      if (o.isSprite) {
        point.copy(o.position).applyMatrix4(cam.matrixWorldInverse);
        if (point.z > -0.05) continue;
        const z = -1 / point.z,
          size = o.scale.x * z * H * cam.projectionMatrix.elements[5] * 0.5;
        point.applyMatrix4(cam.projectionMatrix);
        const x = Math.round((1 + point.x) * W * 0.5),
          y = Math.round((1 - point.y) * H * 0.5);
        if (x < 0 || x >= W || y < 0 || y >= H || z < zbuf[x + y * W] * 0.92)
          continue;
        ctx.drawImage(
          o.material.map.image,
          x - size / 2,
          y - size / 2,
          size,
          size,
        );
      }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }
  return {
    setSize() {},
    setPixelRatio() {},
    render(scene, cam) {
      clearTimeout(finish);
      const fast = performance.now() - prev < 400;
      paint(scene, cam, fast);
      prev = performance.now();
      if (fast) finish = setTimeout(() => paint(scene, cam, false), 320);
    },
    dispose() {
      stop = true;
      clearTimeout(finish);
    },
  };
}
