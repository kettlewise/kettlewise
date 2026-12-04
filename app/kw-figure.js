
/*
 * Athlete renderer for the baked clips, ported from the Android Figure.kt (itself a mirror of the rig's render.py):
 * project -> convex hull of each part's spheres -> depth sort -> gradient shading -> working-muscle regions clipped to
 * the part -> outline. Kettlebells are a sphere with a flat base; props are boxes.
 */
(function (root) {
  'use strict';

  // ------------------------------------------------------------------ clip library
  function ClipLibrary(json) {
    this.version = json.version || 2;
    this.names = json.names;
    this.index = {}; json.names.forEach((n, i) => { this.index[n] = i; });
    this.steps = json.steps;
    this.light = json.light || [-0.55, 0.835];
    this.views = json.views;
    this.parts = json.parts.map((p) => ({
      id: p.id, role: p.role, side: p.side, kind: p.kind, shade: p.shade || 'cyl', bias: p.bias,
      circles: p.c.map(circ), overlays: (p.o || []).map((o) => ({ muscle: o.m || null, side: o.s || '', circles: o.c.map(circ), n0: o.n[0], n1: o.n[1] })),
      refs: p.refs || [],
      isBell: p.kind === 'bell', isSeg: p.kind === 'seg', isBox: p.kind === 'box', isClothing: p.role === 'shirt' || p.role === 'shorts',
    }));
    this.raw = json.clips;
    this.cache = {};
    const n = this.steps;
    this.cosT = new Float32Array(n); this.sinT = new Float32Array(n);
    for (let k = 0; k < n; k++) { this.cosT[k] = Math.cos(2 * Math.PI * k / n); this.sinT[k] = Math.sin(2 * Math.PI * k / n); }
  }
  function circ(a) { return { a: a[0], b: a[1], t: a[2], r: a[3] }; }
  ClipLibrary.prototype.clip = function (id) {
    if (this.cache[id]) return this.cache[id];
    const o = this.raw[id]; if (!o) return null;
    return (this.cache[id] = new Clip(id, o, this));
  };

  function b64bytes(s) {
    const bin = atob(s); const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function decode(b64, n, nl) {
    const bytes = b64bytes(b64);
    const per = nl * 3;
    const acc = new Int32Array(per);
    const frames = [];
    for (let f = 0; f < n; f++) {
      const fr = new Float32Array(per);
      for (let i = 0; i < per; i++) {
        const o = (f * per + i) * 2;
        let v = bytes[o] | (bytes[o + 1] << 8);
        if (v & 0x8000) v -= 0x10000;
        acc[i] += v;
        fr[i] = acc[i] * 0.1;
      }
      frames.push(fr);
    }
    return frames;
  }

  function Clip(id, o, lib) {
    this.id = id; this.lib = lib;
    this.view = o.view || 'THREEQ';
    this.threeq = o.threeq || [32, 7];
    this.cycle = o.cycle;
    this.frameCount = o.n;
    this.keys = o.keys.map((k) => ({ phase: k[0], caption: k[1] }));
    this.trace = o.trace;
    this.rhythm = (o.rhythm || []).map((r) => ({ phase: r[0], en: r[1], es: r[2] || r[1] }));
    this.angles = o.angles || [];
    this.propRoles = o.props || [];
    this.bounds = o.bounds;
    this.primary = parseHl(o.prim); this.secondary = parseHl(o.sec);
    const lm = o.lm;
    this.landmarkCount = lm.length;
    this.local = new Int32Array(lib.names.length).fill(-1);
    lm.forEach((g, i) => { this.local[g] = i; });
    this.bellCount = o.bells;
    this.raw = o.data;
    this.rawFaults = {};
    for (const k of Object.keys(o.faults || {})) this.rawFaults[+k] = { key: o.faults[k].key, data: o.faults[k].data };
    const nb = this.bellCount;
    this.partIndices = [];
    lib.parts.forEach((p, i) => {
      const present = p.circles.every((c) => this.local[c.a] >= 0 && this.local[c.b] >= 0) && p.refs.every((r) => this.local[r] >= 0);
      let ok;
      if (p.id.startsWith('bell')) ok = parseInt(p.id.slice(4), 10) < nb && present;
      else if (p.isBox) ok = parseInt(p.id.slice(4), 10) < this.propRoles.length && present;
      else ok = present;
      if (ok) this.partIndices.push(i);
    });
    this._frames = null;
  }
  function parseHl(arr) {
    return (arr || []).map((s) => { const i = s.indexOf(':'); return { muscle: i < 0 ? s : s.slice(0, i), side: i < 0 ? null : s.slice(i + 1) }; });
  }
  Clip.prototype.frames = function () {
    if (!this._frames) { this._frames = decode(this.raw, this.frameCount, this.landmarkCount); this.raw = null; }
    return this._frames;
  };
  Clip.prototype.roleOf = function (p) { return p.isBox ? (this.propRoles[parseInt(p.id.slice(4), 10)] || 'prop') : p.role; };
  Clip.prototype.landmarks = function (phase, out) {
    const fr = this.frames();
    const p = (((phase % 1) + 1) % 1) * fr.length;
    const i0 = Math.floor(p) % fr.length, i1 = (i0 + 1) % fr.length, t = p - Math.floor(p);
    const a = fr[i0], b = fr[i1];
    out = out && out.length === a.length ? out : new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) out[i] = a[i] + (b[i] - a[i]) * t;
    return out;
  };
  Clip.prototype.keyPhase = function (i) { return this.keys.length ? this.keys[Math.max(0, Math.min(this.keys.length - 1, i))].phase : 0; };
  Clip.prototype.nearestKey = function (phase) {
    let best = 0, bd = 9;
    this.keys.forEach((k, i) => { const d0 = Math.abs(k.phase - phase); const d = Math.min(d0, 1 - d0); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  Clip.prototype.bellPath = function () {
    if (this._bellPath !== undefined) return this._bellPath;
    const g = this.lib.index.b0_c;
    if (g == null || !this.trace || this.local[g] < 0) return (this._bellPath = []);
    const j = this.local[g] * 3;
    return (this._bellPath = this.frames().map((f) => [f[j], f[j + 1], f[j + 2]]));
  };
  Clip.prototype.hasFault = function (m) { return !!this.rawFaults[m]; };
  Clip.prototype.faultKey = function (m) { return this.rawFaults[m] ? this.rawFaults[m].key : 0; };
  Clip.prototype.faultLandmarks = function (m) { const f = this.rawFaults[m]; return f ? decode(f.data, 1, this.landmarkCount)[0] : null; };

  // ------------------------------------------------------------------ palettes
  const T = (d, m, l) => ({ d, m, l });
  const LIGHT = {
    roles: {
      skin: T([92, 100, 116], [146, 154, 168], [206, 211, 219]), hand: T([92, 100, 116], [146, 154, 168], [206, 211, 219]),
      shirt: T([22, 30, 48], [42, 56, 84], [88, 106, 142]), shorts: T([14, 16, 21], [30, 33, 42], [60, 65, 78]),
      shoe: T([14, 15, 18], [34, 36, 42], [96, 100, 110]), bell: T([10, 11, 13], [34, 36, 41], [128, 134, 146]),
      iron: T([10, 11, 13], [34, 36, 41], [120, 126, 138]), mat: T([40, 70, 78], [58, 96, 106], [88, 130, 140]),
      prop: T([150, 138, 120], [196, 184, 164], [224, 214, 196]),
    },
    muscle: [226, 88, 34], muscle2: [240, 146, 96], bg: [243, 241, 237], ground: [206, 202, 194], shadow: 0.09, trace: [226, 88, 34],
  };
  const DARK = {
    roles: {
      skin: T([110, 118, 134], [168, 176, 190], [222, 227, 235]), hand: T([110, 118, 134], [168, 176, 190], [222, 227, 235]),
      shirt: T([40, 56, 88], [66, 88, 128], [112, 136, 180]), shorts: T([28, 32, 42], [50, 56, 70], [86, 94, 112]),
      shoe: T([30, 32, 38], [60, 64, 72], [130, 136, 148]), bell: T([20, 22, 26], [64, 68, 78], [170, 176, 190]),
      iron: T([20, 22, 26], [64, 68, 78], [160, 166, 180]), mat: T([30, 56, 64], [46, 82, 92], [76, 116, 126]),
      prop: T([96, 88, 76], [140, 130, 114], [176, 166, 150]),
    },
    muscle: [255, 112, 50], muscle2: [255, 160, 110], bg: [26, 29, 34], ground: [70, 74, 82], shadow: 0.28, trace: [255, 112, 50],
  };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const tmix = (tn, o, t) => T(mix(tn.d, o, t), mix(tn.m, o, t), mix(tn.l, o, t));
  const css = (c, a) => 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (a == null ? 1 : Math.max(0, Math.min(1, a))) + ')';

  // ------------------------------------------------------------------ geometry
  function Projector(theta, elev) {
    const t = theta * Math.PI / 180, e = elev * Math.PI / 180;
    this.ct = Math.cos(t); this.st = Math.sin(t); this.ce = Math.cos(e); this.se = Math.sin(e);
    this.cam = [this.st * this.ce, this.se, this.ct * this.ce];
  }
  Projector.prototype.sx = function (x, z) { return -x * this.ct + z * this.st; };
  Projector.prototype.sy = function (x, y, z) { return y * this.ce - (x * this.st + z * this.ct) * this.se; };
  Projector.prototype.depth = function (x, y, z) { return (x * this.st + z * this.ct) * this.ce + y * this.se; };

  // monotone-chain hull over flat buffers
  const HB = { xs: new Float64Array(2048), ys: new Float64Array(2048), n: 0, hx: new Float64Array(4100), hy: new Float64Array(4100), count: 0, minX: 0, maxX: 0, minY: 0, maxY: 0, idx: new Int32Array(2048) };
  function hbClear() { HB.n = 0; }
  function hbAdd(x, y) {
    if (HB.n === HB.xs.length) {
      const nx = new Float64Array(HB.n * 2), ny = new Float64Array(HB.n * 2); nx.set(HB.xs); ny.set(HB.ys); HB.xs = nx; HB.ys = ny;
      HB.idx = new Int32Array(HB.n * 2); HB.hx = new Float64Array(HB.n * 4 + 4); HB.hy = new Float64Array(HB.n * 4 + 4);
    }
    HB.xs[HB.n] = x; HB.ys[HB.n] = y; HB.n++;
  }
  function hbBuild() {
    const n = HB.n; HB.count = 0;
    if (n === 0) return 0;
    const xs = HB.xs, ys = HB.ys, idx = HB.idx;
    for (let i = 0; i < n; i++) idx[i] = i;
    const sub = Array.prototype.slice.call(idx.subarray(0, n));
    sub.sort((a, b) => (xs[a] - xs[b]) || (ys[a] - ys[b]));
    const hx = HB.hx, hy = HB.hy;
    let k = 0;
    const cross = (o, a, bx, by) => (hx[a] - hx[o]) * (by - hy[o]) - (hy[a] - hy[o]) * (bx - hx[o]);
    for (let ii = 0; ii < n; ii++) { const i = sub[ii]; while (k >= 2 && cross(k - 2, k - 1, xs[i], ys[i]) <= 0) k--; hx[k] = xs[i]; hy[k] = ys[i]; k++; }
    const lower = k + 1;
    for (let ii = n - 2; ii >= 0; ii--) { const i = sub[ii]; while (k >= lower && cross(k - 2, k - 1, xs[i], ys[i]) <= 0) k--; hx[k] = xs[i]; hy[k] = ys[i]; k++; }
    HB.count = n <= 2 ? n : k - 1;
    let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
    for (let i = 0; i < HB.count; i++) { a = Math.min(a, hx[i]); b = Math.max(b, hx[i]); c = Math.min(c, hy[i]); d = Math.max(d, hy[i]); }
    HB.minX = a; HB.maxX = b; HB.minY = c; HB.maxY = d;
    return HB.count;
  }
  function hbPath(path) {
    path = path || new Path2D();
    if (!HB.count) return path;
    path.moveTo(HB.hx[0], HB.hy[0]);
    for (let i = 1; i < HB.count; i++) path.lineTo(HB.hx[i], HB.hy[i]);
    path.closePath();
    return path;
  }
  function hullPts(pts) {
    hbClear(); for (const p of pts) hbAdd(p[0], p[1]); hbBuild(); return hbPath();
  }

  const BELL_R = 10.5, BASE_DROP = 8.6, GRIP_TO_C = 18;
  function bellOutline(c, top, bar, cam) {
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const norm = (a) => { const l = Math.max(1e-6, Math.sqrt(dot(a, a))); return [a[0] / l, a[1] / l, a[2] / l]; };
    const u = norm(sub(top, c));
    let e1 = cross(cam, u);
    if (Math.sqrt(dot(e1, e1)) < 1e-4) e1 = cross(cam, [1, 0, 0]);
    e1 = norm(e1);
    const e2 = cross(cam, e1);
    const out = [];
    for (let k = 0; k < 36; k++) {
      const t = 2 * Math.PI * k / 36, ct = Math.cos(t), st = Math.sin(t);
      const q = [c[0] + BELL_R * (ct * e1[0] + st * e2[0]), c[1] + BELL_R * (ct * e1[1] + st * e2[1]), c[2] + BELL_R * (ct * e1[2] + st * e2[2])];
      if (-dot(sub(q, c), u) <= BASE_DROP) out.push(q);
    }
    const barC = [c[0] + u[0] * GRIP_TO_C, c[1] + u[1] * GRIP_TO_C, c[2] + u[2] * GRIP_TO_C];
    let a = sub(bar, barC); const au = dot(a, u);
    a = norm([a[0] - au * u[0], a[1] - au * u[1], a[2] - au * u[2]]);
    const w = cross(a, u);
    const rb = Math.sqrt(BELL_R * BELL_R - BASE_DROP * BASE_DROP);
    const base = [c[0] - u[0] * BASE_DROP, c[1] - u[1] * BASE_DROP, c[2] - u[2] * BASE_DROP];
    for (let k = 0; k < 24; k++) {
      const t = 2 * Math.PI * k / 24, ct = Math.cos(t), st = Math.sin(t);
      out.push([base[0] + rb * (ct * a[0] + st * w[0]), base[1] + rb * (ct * a[1] + st * w[1]), base[2] + rb * (ct * a[2] + st * w[2])]);
    }
    return out;
  }

  const isOn = (hl, m, side) => hl.some((h) => h.muscle === m && (h.side == null || side === '' || h.side === side));

  /**
   * Paints one frame. opts: {view, dark, prim, sec, tint:[r,g,b]|null, trace:bool, angles:bool, guide:'css color'}
   */
  function paint(ctx, W, H, L, clip, opts) {
    const lib = clip.lib;
    const pal = opts.dark ? DARK : LIGHT;
    const view = opts.view || clip.view;
    const cam = view === 'THREEQ' ? clip.threeq : (lib.views[view] || [32, 7]);
    const pr = new Projector(cam[0], cam[1]);
    const bnd = clip.bounds[view] || [-60, 60, 0, 200];
    const pad = Math.max(4, Math.min(W, H) * 0.05);
    const scale = Math.min((W - 2 * pad) / Math.max(1, bnd[1] - bnd[0]), (H - 2 * pad) / Math.max(1, bnd[3] - bnd[2]));
    const ox = W / 2 - (bnd[0] + bnd[1]) / 2 * scale;
    const oy = H - pad + bnd[2] * scale;
    const SX = (x) => ox + x * scale, SY = (y) => oy - y * scale;
    const loc = clip.local;
    const px = (g) => L[loc[g] * 3], py = (g) => L[loc[g] * 3 + 1], pz = (g) => L[loc[g] * 3 + 2];
    const steps = lib.steps, cosT = lib.cosT, sinT = lib.sinT;
    const lx = lib.light[0], ly = lib.light[1];
    const th = cam[0];
    const farSide = Math.abs(th) < 15 ? null : th > 0 ? 'l' : 'r';
    const cx3 = (c) => (c.a === c.b || c.t === 0 ? px(c.a) : px(c.a) + (px(c.b) - px(c.a)) * c.t);
    const cy3 = (c) => (c.a === c.b || c.t === 0 ? py(c.a) : py(c.a) + (py(c.b) - py(c.a)) * c.t);
    const cz3 = (c) => (c.a === c.b || c.t === 0 ? pz(c.a) : pz(c.a) + (pz(c.b) - pz(c.a)) * c.t);
    const hullOf = (circles) => {
      hbClear();
      for (const c of circles) {
        const x = cx3(c), y = cy3(c), z = cz3(c);
        const sx = pr.sx(x, z), sy = pr.sy(x, y, z);
        for (let k = 0; k < steps; k++) hbAdd(ox + (sx + c.r * cosT[k]) * scale, oy - (sy + c.r * sinT[k]) * scale);
      }
      return hbBuild();
    };

    // floor band and line
    const gy = SY(pr.sy(0, 0, 0));
    if (gy < H) {
      const end = Math.min(H, gy + 26 * scale);
      const g = ctx.createLinearGradient(0, gy, 0, end);
      g.addColorStop(0, css(pal.ground, 0.35)); g.addColorStop(1, css(pal.ground, 0));
      ctx.fillStyle = g; ctx.fillRect(0, gy, W, end - gy);
    }
    ctx.strokeStyle = css(pal.ground); ctx.lineWidth = Math.max(1, scale * 0.35);
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();

    // contact shadows
    const sh = Math.max(pr.se, 0.07);
    const shadow = new Path2D();
    for (const pi of clip.partIndices) {
      const part = lib.parts[pi];
      if (part.role === 'iron' || part.isBox) continue;
      hbClear();
      for (const c of part.circles) {
        const x = cx3(c), y = cy3(c), z = cz3(c);
        if (y - c.r > 60) continue;
        const sx = pr.sx(x, z), sy = pr.sy(x, 0, z);
        for (let k = 0; k < steps; k++) hbAdd(ox + (sx + c.r * cosT[k]) * scale, oy - (sy + c.r * sh * sinT[k]) * scale);
      }
      if (hbBuild() >= 3) hbPath(shadow);
    }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,' + pal.shadow * 0.25 + ')'; ctx.lineWidth = scale * 3.2; ctx.stroke(shadow);
    ctx.strokeStyle = 'rgba(0,0,0,' + pal.shadow * 0.35 + ')'; ctx.lineWidth = scale * 1.6; ctx.stroke(shadow);
    ctx.fillStyle = 'rgba(0,0,0,' + pal.shadow + ')'; ctx.fill(shadow);

    // bell path as dots
    if (opts.trace && clip.trace) {
      const path = clip.bellPath();
      if (path.length > 3) {
        const pts = path.map((q) => [pr.sx(q[0], q[2]), pr.sy(q[0], q[1], q[2])]);
        pts.push(pts[0]);
        ctx.fillStyle = css(pal.trace, 0.6);
        let acc = 0; const step = 3.2;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1];
          const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
          let d = step - acc;
          while (d <= seg) {
            const f = d / seg;
            ctx.beginPath(); ctx.arc(SX(a[0] + (b[0] - a[0]) * f), SY(a[1] + (b[1] - a[1]) * f), 0.55 * scale, 0, Math.PI * 2); ctx.fill();
            d += step;
          }
          acc = (acc + seg) % step;
        }
      }
    }

    const items = clip.partIndices.map((pi) => {
      const part = lib.parts[pi];
      let ds = 0; for (const c of part.circles) ds += pr.depth(cx3(c), cy3(c), cz3(c));
      return { depth: ds / Math.max(1, part.circles.length) + part.bias, part };
    }).sort((a, b) => a.depth - b.depth);
    const lw = Math.max(1, scale * 0.26);
    const camv = pr.cam;
    const tint = opts.tint || null;
    const prim = opts.prim || [], sec = opts.sec || [];
    for (const it of items) {
      const part = it.part;
      const role = clip.roleOf(part);
      let tn = pal.roles[role] || pal.roles.skin;
      const far = farSide != null && part.side === farSide;
      if (far) tn = tmix(tn, pal.bg, role === 'shirt' || role === 'shorts' || role === 'shoe' ? 0.2 : 0.36);
      if (tint && role !== 'bell' && role !== 'iron') tn = tmix(tn, tint, 0.55);

      if (part.isBox) {
        const c = part.refs;
        const corner = (k) => [px(c[k]), py(c[k]), pz(c[k])];
        const p0 = corner(0), p1 = corner(1), p2 = corner(2), p4 = corner(4);
        const ex = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], ey = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]], ez = [p4[0] - p0[0], p4[1] - p0[1], p4[2] - p0[2]];
        const faces = [[0, 2, 6, 4], [1, 5, 7, 3], [0, 4, 5, 1], [2, 3, 7, 6], [0, 1, 3, 2], [4, 6, 7, 5]];
        const neg = (v) => [-v[0], -v[1], -v[2]];
        const normals = [neg(ex), ex, neg(ey), ey, neg(ez), ez];
        for (let fi = 0; fi < 6; fi++) {
          const n = normals[fi];
          if (n[0] * camv[0] + n[1] * camv[1] + n[2] * camv[2] <= 1e-6) continue;
          const path = new Path2D();
          faces[fi].forEach((k, j) => { const q = corner(k); const X = SX(pr.sx(q[0], q[2])), Y = SY(pr.sy(q[0], q[1], q[2])); if (j) path.lineTo(X, Y); else path.moveTo(X, Y); });
          path.closePath();
          const nl = Math.max(1e-6, Math.sqrt(n[0] * n[0] + n[2] * n[2]));
          const tone = fi === 3 ? tn.l : (n[0] / nl) * -lx + (n[2] / nl) > 0 ? tn.m : tn.d;
          ctx.fillStyle = css(tone); ctx.fill(path);
          ctx.strokeStyle = css(mix(tn.d, [0, 0, 0], 0.3)); ctx.lineWidth = lw * 0.6; ctx.stroke(path);
        }
        continue;
      }
      if (part.isBell) {
        const gc = part.refs[0], gt = part.refs[1], gb = part.refs[2];
        const c = [px(gc), py(gc), pz(gc)], top = [px(gt), py(gt), pz(gt)], bar = [px(gb), py(gb), pz(gb)];
        const pts = bellOutline(c, top, bar, camv).map((q) => [SX(pr.sx(q[0], q[2])), SY(pr.sy(q[0], q[1], q[2]))]);
        const path = hullPts(pts);
        if (HB.count < 3) continue;
        const ccx = SX(pr.sx(c[0], c[2])), ccy = SY(pr.sy(c[0], c[1], c[2]));
        const R = BELL_R * scale;
        const gx = ccx + lx * R * 0.38, gyy = ccy - ly * R * 0.38;
        const g = ctx.createRadialGradient(gx, gyy, 0, gx, gyy, R * 1.25);
        g.addColorStop(0, css(tn.l)); g.addColorStop(0.28, css(tn.m)); g.addColorStop(0.75, css(tn.d)); g.addColorStop(1, css(tn.d));
        ctx.fillStyle = g; ctx.fill(path);
        ctx.strokeStyle = css(mix(tn.d, [0, 0, 0], 0.4)); ctx.lineWidth = lw; ctx.stroke(path);
        continue;
      }
      if (hullOf(part.circles) < 3) continue;
      const path = hbPath();
      const bx0 = HB.minX, bx1 = HB.maxX, by0 = HB.minY, by1 = HB.maxY;
      if (part.isSeg || part.shade === 'cyl') {
        const a = part.circles[0], b = part.circles[part.circles.length - 1];
        const x0 = pr.sx(cx3(a), cz3(a)), y0 = pr.sy(cx3(a), cy3(a), cz3(a));
        const x1 = pr.sx(cx3(b), cz3(b)), y1 = pr.sy(cx3(b), cy3(b), cz3(b));
        let axx = x1 - x0, axy = y1 - y0; const al = Math.hypot(axx, axy);
        if (al < 1e-6) { axx = 0; axy = 1; } else { axx /= al; axy /= al; }
        let nx = -axy, ny = axx;
        if (nx * lx + ny * ly < 0) { nx = -nx; ny = -ny; }
        let rmax = 0; for (const c of part.circles) rmax = Math.max(rmax, c.r);
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
        const g = ctx.createLinearGradient(SX(mx - nx * rmax), SY(my - ny * rmax), SX(mx + nx * rmax), SY(my + ny * rmax));
        g.addColorStop(0, css(tn.d)); g.addColorStop(0.4, css(tn.m)); g.addColorStop(0.76, css(tn.l)); g.addColorStop(1, css(mix(tn.m, tn.l, 0.5)));
        ctx.fillStyle = g;
      } else {
        const rb = Math.max(1, Math.max(bx1 - bx0, by1 - by0) / 2);
        const cxx = (bx0 + bx1) / 2 + lx * rb * 0.32, cyy = (by0 + by1) / 2 - ly * rb * 0.32;
        const g = ctx.createRadialGradient(cxx, cyy, 0, cxx, cyy, rb * 1.2);
        g.addColorStop(0, css(tn.l)); g.addColorStop(0.45, css(tn.m)); g.addColorStop(1, css(tn.d));
        ctx.fillStyle = g;
      }
      ctx.fill(path);
      if (!tint) {
        for (const o of part.overlays) {
          const m = o.muscle; if (!m) continue;
          const strong = isOn(prim, m, o.side);
          const weak = !strong && isOn(sec, m, o.side) && !part.isClothing;
          if (!strong && !weak) continue;
          const nx = px(o.n1) - px(o.n0), ny = py(o.n1) - py(o.n0), nz = pz(o.n1) - pz(o.n0);
          const nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
          const facing = nl > 1e-6 ? (nx * camv[0] + ny * camv[1] + nz * camv[2]) / nl : 1;
          if (facing < -0.5) continue;
          const fade = Math.min(1, (facing + 0.5) / 0.45);
          const col = strong ? pal.muscle : pal.muscle2;
          const a = (strong ? 0.92 : 0.38) * fade * (far ? 0.7 : 1);
          if (hullOf(o.circles) < 3) continue;
          const x0 = HB.minX, x1 = HB.maxX, y0 = HB.minY, y1 = HB.maxY;
          const rad = Math.max(1, Math.max(x1 - x0, y1 - y0) / 2);
          const opath = hbPath();
          ctx.save(); ctx.clip(path);
          const g = ctx.createRadialGradient((x0 + x1) / 2, (y0 + y1) / 2, 0, (x0 + x1) / 2, (y0 + y1) / 2, rad);
          g.addColorStop(0, css(col, a)); g.addColorStop(0.62, css(col, a * 0.9)); g.addColorStop(1, css(col, a * 0.18));
          ctx.fillStyle = g; ctx.fill(opath);
          ctx.restore();
        }
      }
      if (!part.isClothing && !part.isSeg) {
        ctx.strokeStyle = css(mix(tn.d, [0, 0, 0], 0.22), 0.85); ctx.lineWidth = role === 'hand' ? lw * 0.55 : lw * 0.7; ctx.stroke(path);
      }
    }

    // joint angle guides on the near side
    if (opts.angles && clip.angles.length) {
      const sd = farSide === 'r' ? 'l' : 'r';
      ctx.font = '700 ' + Math.round(13 * (opts.dpr || 1)) + 'px system-ui, -apple-system, sans-serif';
      for (const gname of clip.angles) {
        const tri = gname === 'KNEE' ? ['hip_' + sd, 'knee_' + sd, 'ankle_' + sd] : gname === 'HIP' ? ['sh_' + sd, 'hip_' + sd, 'knee_' + sd] : gname === 'ELBOW' ? ['sh_' + sd, 'el_' + sd, 'wr_' + sd] : null;
        if (!tri) continue;
        const ia = lib.index[tri[0]], ib = lib.index[tri[1]], ic = lib.index[tri[2]];
        if (ia == null || ib == null || ic == null || loc[ia] < 0 || loc[ib] < 0 || loc[ic] < 0) continue;
        const ux = px(ia) - px(ib), uy = py(ia) - py(ib), uz = pz(ia) - pz(ib);
        const vx = px(ic) - px(ib), vy = py(ic) - py(ib), vz = pz(ic) - pz(ib);
        const lu = Math.sqrt(ux * ux + uy * uy + uz * uz), lv = Math.sqrt(vx * vx + vy * vy + vz * vz);
        const cosA = Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / Math.max(1e-6, lu * lv)));
        const deg = Math.round(Math.acos(cosA) * 180 / Math.PI);
        const X = SX(pr.sx(px(ib), pz(ib))), Y = SY(pr.sy(px(ib), py(ib), pz(ib)));
        const d = opts.dpr || 1;
        ctx.fillStyle = opts.guide || '#2EC4B6';
        ctx.beginPath(); ctx.arc(X, Y, 3.5 * d, 0, Math.PI * 2); ctx.fill();
        ctx.fillText(deg + '°', X + 8 * d, Y - 6 * d);
      }
    }
  }

  // ------------------------------------------------------------------ a playing figure on a canvas
  /**
   * new Figure(canvas, {clip, view, dark, prim, sec, trace, angles, still, phase, speed, playing, tint})
   * Call .set({...}) to change options; .destroy() to stop.
   */
  function Figure(canvas, opts) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.o = Object.assign({ speed: 1, playing: true, trace: true, angles: false, phase: null, still: null, tint: null }, opts);
    this.p = 0; this.last = 0; this.L = null; this.alive = true;
    this._tick = this.tick.bind(this);
    this.raf = requestAnimationFrame(this._tick);
  }
  Figure.prototype.set = function (o) { Object.assign(this.o, o); this.dirty = true; };
  Figure.prototype.destroy = function () { this.alive = false; cancelAnimationFrame(this.raf); };
  Figure.prototype.tick = function (now) {
    if (!this.alive) return;
    if (!this.canvas.isConnected) { this.alive = false; return; }
    const o = this.o, c = o.clip;
    const playing = c && o.playing && o.phase == null && !o.still;
    if (playing && this.last) this.p = (this.p + (now - this.last) / 1000 / c.cycle * o.speed) % 1;
    this.last = now;
    if (playing || this.dirty || o.phase != null || !this.drawn) this.draw();
    this.raf = requestAnimationFrame(this._tick);
  };
  Figure.prototype.draw = function () {
    const o = this.o, c = o.clip;
    const cv = this.canvas;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);
    this.dirty = false; this.drawn = true;
    if (!c) return;
    const L = o.still || c.landmarks(o.phase != null ? o.phase : this.p, this.L);
    if (!o.still) this.L = L;
    paint(ctx, w, h, L, c, { view: o.view, dark: o.dark, prim: c.primary.length ? c.primary : (o.prim || []), sec: c.secondary.length ? c.secondary : (o.sec || []), tint: o.tint, trace: o.trace, angles: o.angles, guide: o.guide, dpr });
  };
  Figure.prototype.phase = function () { return this.o.phase != null ? this.o.phase : this.p; };

  root.KWFig = { ClipLibrary, Figure, paint, Projector };
})(typeof window !== 'undefined' ? window : globalThis);

