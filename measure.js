/* Fit Scan measuring engine.
   Reads a 3D body scan (OBJ, GLB/GLTF, PLY, STL), finds the floor and the body,
   slices it like a tape measure and finds chest, waist, hip, neck base and crotch.
   Works in the browser (window.FitMeasure) and in Node (module.exports). */
(function (root) {
  'use strict';

  /* ---------------- file readers ---------------- */

  function parseOBJ(text) {
    const pos = [], idx = [];
    const lines = text.split(/\r?\n/);
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const c0 = line.charCodeAt(0), c1 = line.charCodeAt(1);
      if (c0 === 118 && (c1 === 32 || c1 === 9)) { /* v */
        const p = line.trim().split(/\s+/);
        pos.push(+p[1], +p[2], +p[3]);
      } else if (c0 === 102 && (c1 === 32 || c1 === 9)) { /* f */
        const p = line.trim().split(/\s+/);
        const nv = pos.length / 3, f = [];
        for (let k = 1; k < p.length; k++) {
          let v = parseInt(p[k], 10);
          if (isNaN(v)) continue;
          v = v < 0 ? nv + v : v - 1;
          f.push(v);
        }
        for (let k = 1; k + 1 < f.length; k++) idx.push(f[0], f[k], f[k + 1]);
      }
    }
    return { pos: new Float32Array(pos), idx: idx.length ? new Uint32Array(idx) : null };
  }

  const PLY_SIZE = { char: 1, int8: 1, uchar: 1, uint8: 1, short: 2, int16: 2, ushort: 2, uint16: 2,
    int: 4, int32: 4, uint: 4, uint32: 4, float: 4, float32: 4, double: 8, float64: 8 };

  function plyRead(dv, off, type, le) {
    switch (type) {
      case 'char': case 'int8': return dv.getInt8(off);
      case 'uchar': case 'uint8': return dv.getUint8(off);
      case 'short': case 'int16': return dv.getInt16(off, le);
      case 'ushort': case 'uint16': return dv.getUint16(off, le);
      case 'int': case 'int32': return dv.getInt32(off, le);
      case 'uint': case 'uint32': return dv.getUint32(off, le);
      case 'float': case 'float32': return dv.getFloat32(off, le);
      case 'double': case 'float64': return dv.getFloat64(off, le);
    }
    throw new Error('Unknown PLY type ' + type);
  }

  function parsePLY(buf) {
    const bytes = new Uint8Array(buf);
    const headTxt = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 200000)));
    const m = headTxt.indexOf('end_header');
    if (headTxt.slice(0, 3) !== 'ply' || m < 0) throw new Error('This PLY file has no readable header.');
    let start = m + 10;
    if (headTxt[start] === '\r') start++;
    if (headTxt[start] === '\n') start++;
    let format = 'ascii', cur = null;
    const elements = [];
    headTxt.slice(0, m).split(/\r?\n/).forEach(l => {
      const p = l.trim().split(/\s+/);
      if (p[0] === 'format') format = p[1];
      else if (p[0] === 'element') { cur = { name: p[1], count: +p[2], props: [] }; elements.push(cur); }
      else if (p[0] === 'property' && cur) {
        if (p[1] === 'list') cur.props.push({ list: true, ct: p[2], it: p[3], name: p[4] });
        else cur.props.push({ type: p[1], name: p[2] });
      }
    });
    const pos = [], idx = [];
    if (format === 'ascii') {
      const toks = new TextDecoder('latin1').decode(bytes.subarray(start)).trim().split(/\s+/);
      let t = 0;
      for (const el of elements) {
        for (let i = 0; i < el.count; i++) {
          const v = {};
          for (const pr of el.props) {
            if (pr.list) { const n = +toks[t++]; const a = []; for (let k = 0; k < n; k++) a.push(+toks[t++]); v[pr.name] = a; }
            else v[pr.name] = +toks[t++];
          }
          plyTake(el, v, pos, idx);
        }
      }
    } else {
      const le = format === 'binary_little_endian';
      const dv = new DataView(buf);
      let off = start;
      for (const el of elements) {
        /* fast path: vertex element with only scalar properties */
        const scalar = el.props.every(p => !p.list);
        if (scalar && el.name === 'vertex') {
          let stride = 0; const offs = {};
          for (const pr of el.props) { offs[pr.name] = [stride, pr.type]; stride += PLY_SIZE[pr.type]; }
          const ox = offs.x, oy = offs.y, oz = offs.z;
          if (!ox || !oy || !oz) throw new Error('PLY vertices have no x, y, z.');
          for (let i = 0; i < el.count; i++) {
            const b = off + i * stride;
            pos.push(plyRead(dv, b + ox[0], ox[1], le), plyRead(dv, b + oy[0], oy[1], le), plyRead(dv, b + oz[0], oz[1], le));
          }
          off += el.count * stride;
          continue;
        }
        for (let i = 0; i < el.count; i++) {
          const v = {};
          for (const pr of el.props) {
            if (pr.list) {
              const n = plyRead(dv, off, pr.ct, le); off += PLY_SIZE[pr.ct];
              const a = new Array(n);
              for (let k = 0; k < n; k++) { a[k] = plyRead(dv, off, pr.it, le); off += PLY_SIZE[pr.it]; }
              v[pr.name] = a;
            } else { v[pr.name] = plyRead(dv, off, pr.type, le); off += PLY_SIZE[pr.type]; }
          }
          plyTake(el, v, pos, idx);
        }
      }
    }
    return { pos: new Float32Array(pos), idx: idx.length ? new Uint32Array(idx) : null };
  }

  function plyTake(el, v, pos, idx) {
    if (el.name === 'vertex') pos.push(v.x, v.y, v.z);
    else if (el.name === 'face') {
      const f = v.vertex_indices || v.vertex_index;
      if (f) for (let k = 1; k + 1 < f.length; k++) idx.push(f[0], f[k], f[k + 1]);
    }
  }

  function parseSTL(buf) {
    const dv = new DataView(buf);
    if (buf.byteLength >= 84) {
      const n = dv.getUint32(80, true);
      if (84 + n * 50 === buf.byteLength) {
        const pos = new Float32Array(n * 9);
        for (let i = 0; i < n; i++) {
          const b = 84 + i * 50 + 12;
          for (let k = 0; k < 9; k++) pos[i * 9 + k] = dv.getFloat32(b + k * 4, true);
        }
        return { pos, idx: seq(n * 3) };
      }
    }
    const text = new TextDecoder().decode(new Uint8Array(buf));
    const re = /vertex\s+([-+\d.eE]+)\s+([-+\d.eE]+)\s+([-+\d.eE]+)/g;
    const pos = []; let mm;
    while ((mm = re.exec(text))) pos.push(+mm[1], +mm[2], +mm[3]);
    if (!pos.length) throw new Error('This STL file has no triangles.');
    return { pos: new Float32Array(pos), idx: seq(pos.length / 3) };
  }

  function seq(n) { const a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; return a; }

  function parseGLB(buf) {
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('This is not a GLB file.');
    let off = 12, json = null, bin = null;
    while (off + 8 <= buf.byteLength) {
      const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
      if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off + 8, len)));
      else if (type === 0x004E4942) bin = buf.slice(off + 8, off + 8 + len);
      off += 8 + len;
    }
    return gltfToMesh(json, bin);
  }

  function parseGLTF(text) {
    const json = JSON.parse(text);
    return gltfToMesh(json, null);
  }

  function dataUri(uri) {
    const b64 = uri.slice(uri.indexOf(',') + 1);
    const bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
    const a = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a.buffer;
  }

  function mat4mul(a, b) {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
    return o;
  }

  function nodeMatrix(n) {
    if (n.matrix) return n.matrix.slice();
    const t = n.translation || [0, 0, 0], q = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1];
    const [x, y, z, w] = q;
    const xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
    return [
      (1 - 2 * (yy + zz)) * s[0], 2 * (xy + wz) * s[0], 2 * (xz - wy) * s[0], 0,
      2 * (xy - wz) * s[1], (1 - 2 * (xx + zz)) * s[1], 2 * (yz + wx) * s[1], 0,
      2 * (xz + wy) * s[2], 2 * (yz - wx) * s[2], (1 - 2 * (xx + yy)) * s[2], 0,
      t[0], t[1], t[2], 1];
  }

  function gltfToMesh(json, bin) {
    if (!json) throw new Error('This GLB file has no scene data.');
    const buffers = (json.buffers || []).map((b, i) => {
      if (b.uri && b.uri.startsWith('data:')) return dataUri(b.uri);
      if (b.uri) throw new Error('This .gltf needs a separate .bin file. Export GLB or OBJ instead.');
      return bin;
    });
    const used = json.extensionsUsed || [];
    if (used.includes('KHR_draco_mesh_compression') || used.includes('EXT_meshopt_compression'))
      throw new Error('This GLB is compressed. Turn compression off when exporting, or export OBJ.');
    const ncomp = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
    function readAcc(ai) {
      const a = json.accessors[ai];
      const n = ncomp[a.type], out = new Float64Array(a.count * n);
      if (a.bufferView === undefined) return out;
      const bv = json.bufferViews[a.bufferView];
      const dv = new DataView(buffers[bv.buffer]);
      const csz = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
      const stride = bv.byteStride || csz * n;
      const base = (bv.byteOffset || 0) + (a.byteOffset || 0);
      const norm = a.normalized;
      for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) {
        const o = base + i * stride + k * csz;
        let v;
        switch (a.componentType) {
          case 5126: v = dv.getFloat32(o, true); break;
          case 5125: v = dv.getUint32(o, true); break;
          case 5123: v = dv.getUint16(o, true); if (norm) v /= 65535; break;
          case 5122: v = dv.getInt16(o, true); if (norm) v = Math.max(v / 32767, -1); break;
          case 5121: v = dv.getUint8(o); if (norm) v /= 255; break;
          case 5120: v = dv.getInt8(o); if (norm) v = Math.max(v / 127, -1); break;
        }
        out[i * n + k] = v;
      }
      return out;
    }
    const pos = [], idx = [];
    let points = true;
    function addMesh(mi, M) {
      const mesh = json.meshes[mi];
      for (const pr of mesh.primitives) {
        const mode = pr.mode === undefined ? 4 : pr.mode;
        if (pr.attributes.POSITION === undefined) continue;
        if (mode !== 4 && mode !== 0) continue;
        const P = readAcc(pr.attributes.POSITION);
        const base = pos.length / 3, nv = P.length / 3;
        for (let i = 0; i < nv; i++) {
          const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
          pos.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]);
        }
        if (mode === 4) {
          points = false;
          if (pr.indices !== undefined) { const I = readAcc(pr.indices); for (let i = 0; i < I.length; i++) idx.push(base + I[i]); }
          else for (let i = 0; i < nv; i++) idx.push(base + i);
        }
      }
    }
    function walk(ni, parent) {
      const n = json.nodes[ni];
      const M = mat4mul(parent, nodeMatrix(n));
      if (n.mesh !== undefined) addMesh(n.mesh, M);
      (n.children || []).forEach(c => walk(c, M));
    }
    const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const scene = json.scenes ? json.scenes[json.scene || 0] : null;
    if (scene) scene.nodes.forEach(n => walk(n, I4));
    else (json.meshes || []).forEach((m, i) => addMesh(i, I4));
    if (!pos.length) throw new Error('No 3D shape found in this file.');
    return { pos: new Float32Array(pos), idx: points || !idx.length ? null : new Uint32Array(idx) };
  }

  function parseFile(name, buf) {
    const ext = (name.split('.').pop() || '').toLowerCase();
    const head = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
    const magic = String.fromCharCode.apply(null, head);
    if (magic === 'glTF') return parseGLB(buf);
    if (magic.slice(0, 3) === 'ply') return parsePLY(buf);
    if (magic.slice(0, 2) === 'PK' || ext === 'usdz') throw new Error('USDZ files cannot be read here. Export the scan as OBJ, GLB, STL or PLY.');
    if (ext === 'stl') return parseSTL(buf);
    if (ext === 'gltf') return parseGLTF(new TextDecoder().decode(new Uint8Array(buf)));
    if (ext === 'obj') return parseOBJ(new TextDecoder().decode(new Uint8Array(buf)));
    if (ext === 'ply') return parsePLY(buf);
    if (ext === 'glb') return parseGLB(buf);
    /* last try: text OBJ */
    const txt = new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(buf.byteLength, 4000)));
    if (/^\s*solid/.test(txt)) return parseSTL(buf);
    if (/^v\s/m.test(txt)) return parseOBJ(new TextDecoder().decode(new Uint8Array(buf)));
    throw new Error('Unknown file type. Use OBJ, GLB, STL or PLY.');
  }

  /* ---------------- geometry helpers ---------------- */

  function hull(pts) { /* pts: array of [x,z]; returns convex hull counter-clockwise */
    if (pts.length < 3) return pts.slice();
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    lo.pop(); up.pop();
    return lo.concat(up);
  }

  function perim(h) { let s = 0; for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length]; s += Math.hypot(a[0] - b[0], a[1] - b[1]); } return s; }
  function area(h) { let s = 0; for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; }
  function inside(h, x, z) {
    if (h.length < 3) return false;
    for (let i = 0; i < h.length; i++) {
      const a = h[i], b = h[(i + 1) % h.length];
      if ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) return false;
    }
    return true;
  }

  /* Scanner noise pushes a tape-style hull outwards. In each 4 degree wedge around the
     centre keep the point at the 85th percentile of distance instead of the farthest one. */
  function trimNoise(g, cx, cz) {
    const NB = 90, bins = [];
    for (let i = 0; i < NB; i++) bins.push([]);
    for (const p of g) {
      const a = Math.atan2(p[1] - cz, p[0] - cx);
      bins[Math.min(NB - 1, Math.floor((a + Math.PI) / (2 * Math.PI) * NB))].push(p);
    }
    const out = [];
    for (const b of bins) {
      if (!b.length) continue;
      if (b.length < 4) { for (const p of b) out.push(p); continue; }
      b.sort((p, q) => Math.hypot(p[0] - cx, p[1] - cz) - Math.hypot(q[0] - cx, q[1] - cz));
      out.push(b[Math.floor(0.85 * (b.length - 1))]);
    }
    return out;
  }

  /* ---------------- preparing the body ---------------- */

  /* Put the scan in working coordinates: metres, y up. */
  function orient(mesh, opt) {
    const P = mesh.pos, n = P.length / 3;
    const up = opt.up || 'y';
    const out = new Float32Array(n * 3);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) {
      let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], X, Y, Z;
      if (up === 'y') { X = x; Y = y; Z = z; }
      else if (up === 'z') { X = x; Y = z; Z = -y; }
      else { X = y; Y = x; Z = z; }
      if (opt.flip) { Y = -Y; Z = -Z; }
      out[i * 3] = X; out[i * 3 + 1] = Y; out[i * 3 + 2] = Z;
      if (Y === Y) { if (Y < lo) lo = Y; if (Y > hi) hi = Y; }
    }
    const ext = hi - lo;
    let unit = opt.unit && opt.unit !== 'auto' ? opt.unit : (ext < 6 ? 'm' : ext < 600 ? 'cm' : 'mm');
    const s = { m: 1, cm: 0.01, mm: 0.001 }[unit];
    if (s !== 1) for (let i = 0; i < out.length; i++) out[i] *= s;
    return { pos: out, idx: mesh.idx, unit };
  }

  function pctl(sorted, q) { return sorted.length ? sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))))] : 0; }

  /* Find the person: the tallest compact standing shape. Returns crop {cx, cz, r, floor, top}. */
  function findBody(w) {
    const P = w.pos, n = P.length / 3;
    const ys = new Float32Array(n);
    let k = 0;
    for (let i = 0; i < n; i++) { const y = P[i * 3 + 1]; if (y === y) ys[k++] = y; }
    const sy = ys.subarray(0, k).sort();
    const y0 = pctl(sy, 0.0005), y1 = pctl(sy, 0.9995), range = Math.max(0.2, y1 - y0);
    let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = P[i * 3], z = P[i * 3 + 2];
      if (x < minx) minx = x; if (x > maxx) maxx = x; if (z < minz) minz = z; if (z > maxz) maxz = z;
    }
    let cell = 0.03;
    while ((maxx - minx) / cell > 300 || (maxz - minz) / cell > 300) cell *= 1.5;
    const gx = Math.floor((maxx - minx) / cell) + 1, gz = Math.floor((maxz - minz) / cell) + 1;
    const NB = 40, cnt = new Uint32Array(gx * gz), bins = new Uint8Array(gx * gz * NB);
    const ya = y0 + 0.12 * range, yb = y1;
    for (let i = 0; i < n; i++) {
      const y = P[i * 3 + 1];
      if (!(y >= ya && y <= yb)) continue;
      const c = Math.floor((P[i * 3] - minx) / cell) * gz + Math.floor((P[i * 3 + 2] - minz) / cell);
      cnt[c]++;
      bins[c * NB + Math.min(NB - 1, Math.floor((y - y0) / range * NB))] = 1;
    }
    const occ = new Uint8Array(gx * gz);
    for (let c = 0; c < gx * gz; c++) { let s = 0; for (let b = 0; b < NB; b++) s += bins[c * NB + b]; occ[c] = (s >= 2 && cnt[c] >= 3) ? 1 : 0; }
    const lab = new Int32Array(gx * gz).fill(-1);
    let best = null;
    for (let c0 = 0; c0 < gx * gz; c0++) {
      if (!occ[c0] || lab[c0] >= 0) continue;
      const stack = [c0], cells = []; lab[c0] = c0;
      while (stack.length) {
        const c = stack.pop(); cells.push(c);
        const ix = Math.floor(c / gz), iz = c % gz;
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
          const jx = ix + dx, jz = iz + dz;
          if (jx < 0 || jz < 0 || jx >= gx || jz >= gz) continue;
          const j = jx * gz + jz;
          if (occ[j] && lab[j] < 0) { lab[j] = c0; stack.push(j); }
        }
      }
      const span = new Uint8Array(NB); let pts = 0, sx = 0, sz = 0;
      let ax = Infinity, bx = -Infinity, az = Infinity, bz = -Infinity;
      for (const c of cells) {
        for (let b = 0; b < NB; b++) if (bins[c * NB + b]) span[b] = 1;
        const ix = Math.floor(c / gz), iz = c % gz;
        pts += cnt[c]; sx += cnt[c] * ix; sz += cnt[c] * iz;
        if (ix < ax) ax = ix; if (ix > bx) bx = ix; if (iz < az) az = iz; if (iz > bz) bz = iz;
      }
      let sp = 0; for (let b = 0; b < NB; b++) sp += span[b];
      const dim = Math.max(bx - ax + 1, bz - az + 1) * cell;
      const score = sp * Math.sqrt(pts) * (dim < 1.5 ? 1 : 0.15);
      if (!best || score > best.score) best = { score, cells, cx: minx + (sx / pts + 0.5) * cell, cz: minz + (sz / pts + 0.5) * cell };
    }
    if (!best) return { cx: (minx + maxx) / 2, cz: (minz + maxz) / 2, r: 0.8, floor: y0, top: y1 };
    let r = 0;
    for (const c of best.cells) {
      const x = minx + (Math.floor(c / gz) + 0.5) * cell, z = minz + (c % gz + 0.5) * cell;
      r = Math.max(r, Math.hypot(x - best.cx, z - best.cz));
    }
    r = Math.min(1.1, Math.max(0.3, r + 0.08));
    const fl = floorAndTop(w, best.cx, best.cz, r);
    return { cx: best.cx, cz: best.cz, r, floor: fl.floor, top: fl.top };
  }

  function floorAndTop(w, cx, cz, r) {
    const P = w.pos, n = P.length / 3, hs = [];
    for (let i = 0; i < n; i++) {
      const dx = P[i * 3] - cx, dz = P[i * 3 + 2] - cz, y = P[i * 3 + 1];
      if (dx * dx + dz * dz <= r * r && y === y) hs.push(y);
    }
    hs.sort((a, b) => a - b);
    if (!hs.length) return { floor: 0, top: 1 };
    const lo = hs[0], step = 0.005, nb = Math.floor((hs[hs.length - 1] - lo) / step) + 1;
    const hist = new Uint32Array(nb);
    for (const y of hs) hist[Math.floor((y - lo) / step)]++;
    /* floor: the busiest 5 mm band in the lowest 15 cm, if it is clearly busier than the feet */
    let fb = 0, fc = 0;
    for (let b = 0; b < Math.min(nb, 30); b++) if (hist[b] > fc) { fc = hist[b]; fb = b; }
    const med = hs.length / nb;
    const floor = fc > med * 4 ? lo + (fb + 0.5) * step : pctl(hs, 0.001);
    const lim = Math.max(3, Math.floor(hs.length * 0.0002));
    let top = hs[hs.length - 1 - lim];
    return { floor, top };
  }

  /* ---------------- the body model ---------------- */

  function Body(w, crop, opt) {
    opt = opt || {};
    const P = w.pos, n = P.length / 3;
    const cut = crop.floor + (opt.floorGap === undefined ? 0.012 : opt.floorGap);
    const r2 = crop.r * crop.r;
    const keep = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const dx = P[i * 3] - crop.cx, dz = P[i * 3 + 2] - crop.cz, y = P[i * 3 + 1];
      keep[i] = (dx * dx + dz * dz <= r2 && y > cut && y <= crop.top + 0.02) ? 1 : 0;
    }
    /* body coordinates: floor at 0, centre at 0 */
    let scale = 1;
    const H0 = crop.top - crop.floor;
    if (opt.knownHeight > 30) scale = (opt.knownHeight / 100) / H0;
    this.scale = scale;
    const map = new Int32Array(n).fill(-1);
    const v = [];
    for (let i = 0; i < n; i++) if (keep[i]) {
      map[i] = v.length / 3;
      v.push((P[i * 3] - crop.cx) * scale, (P[i * 3 + 1] - crop.floor) * scale, (P[i * 3 + 2] - crop.cz) * scale);
    }
    this.v = new Float32Array(v);
    this.H = H0 * scale;
    this.points = !w.idx;
    if (w.idx) {
      const t = [];
      const I = w.idx;
      for (let i = 0; i + 2 < I.length; i += 3) {
        const a = map[I[i]], b = map[I[i + 1]], c = map[I[i + 2]];
        if (a >= 0 && b >= 0 && c >= 0) t.push(a, b, c);
      }
      this.t = new Uint32Array(t);
      if (this.t.length < 300) { this.points = true; this.t = null; }
    } else this.t = null;
    this.bucket();
  }

  Body.prototype.bucket = function () {
    const BIN = 0.01, nb = Math.ceil(this.H / BIN) + 3;
    this.nb = nb;
    const V = this.v;
    const start = new Uint32Array(nb + 1);
    const binOf = y => Math.max(0, Math.min(nb - 1, Math.floor(y / BIN)));
    if (!this.points) {
      const T = this.t, nt = T.length / 3;
      for (let i = 0; i < nt; i++) {
        let lo = Infinity, hi = -Infinity;
        for (let k = 0; k < 3; k++) { const y = V[T[i * 3 + k] * 3 + 1]; if (y < lo) lo = y; if (y > hi) hi = y; }
        for (let b = binOf(lo); b <= binOf(hi); b++) start[b + 1]++;
      }
      for (let b = 0; b < nb; b++) start[b + 1] += start[b];
      const fill = start.slice(0, nb), list = new Uint32Array(start[nb]);
      for (let i = 0; i < nt; i++) {
        let lo = Infinity, hi = -Infinity;
        for (let k = 0; k < 3; k++) { const y = V[T[i * 3 + k] * 3 + 1]; if (y < lo) lo = y; if (y > hi) hi = y; }
        for (let b = binOf(lo); b <= binOf(hi); b++) list[fill[b]++] = i;
      }
      this.start = start; this.list = list;
    } else {
      const nv = V.length / 3;
      for (let i = 0; i < nv; i++) start[binOf(V[i * 3 + 1]) + 1]++;
      for (let b = 0; b < nb; b++) start[b + 1] += start[b];
      const fill = start.slice(0, nb), list = new Uint32Array(nv);
      for (let i = 0; i < nv; i++) list[fill[binOf(V[i * 3 + 1])]++] = i;
      this.start = start; this.list = list;
      /* slice band from point spacing */
      this.band = 0.006;
    }
  };

  /* Cut the body at height h. Returns pieces with their convex hulls. */
  Body.prototype.slice = function (h) {
    const BIN = 0.01, V = this.v, pts = [], segs = [];
    if (!this.points) {
      const b = Math.floor(h / BIN);
      if (b < 0 || b >= this.nb) return [];
      const T = this.t;
      for (let k = this.start[b]; k < this.start[b + 1]; k++) {
        const i = this.list[k];
        const ia = T[i * 3] * 3, ib = T[i * 3 + 1] * 3, ic = T[i * 3 + 2] * 3;
        const e = [];
        const pr = [[ia, ib], [ib, ic], [ic, ia]];
        for (const [p, q] of pr) {
          const yp = V[p + 1] - h, yq = V[q + 1] - h;
          if ((yp < 0) !== (yq < 0)) {
            const t = yp / (yp - yq);
            e.push([V[p] + (V[q] - V[p]) * t, V[p + 2] + (V[q + 2] - V[p + 2]) * t]);
          }
        }
        if (e.length === 2) { segs.push(pts.length); pts.push(e[0], e[1]); }
      }
    } else {
      const band = this.band;
      for (let b = Math.floor((h - band) / BIN); b <= Math.floor((h + band) / BIN); b++) {
        if (b < 0 || b >= this.nb) continue;
        for (let k = this.start[b]; k < this.start[b + 1]; k++) {
          const i = this.list[k];
          if (Math.abs(V[i * 3 + 1] - h) <= band) pts.push([V[i * 3], V[i * 3 + 2]]);
        }
      }
    }
    return cluster(pts, segs, this.points ? 0.02 : 0.015);
  };

  function cluster(pts, segs, cell) {
    if (!pts.length) return [];
    const key = new Map(), cid = new Int32Array(pts.length), cells = [];
    for (let i = 0; i < pts.length; i++) {
      const ix = Math.floor(pts[i][0] / cell) + 50000, iz = Math.floor(pts[i][1] / cell) + 50000;
      const kk = ix * 100003 + iz;
      let c = key.get(kk);
      if (c === undefined) { c = cells.length; key.set(kk, c); cells.push([ix, iz]); }
      cid[i] = c;
    }
    const par = new Int32Array(cells.length);
    for (let i = 0; i < par.length; i++) par[i] = i;
    const find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
    const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
    for (let c = 0; c < cells.length; c++) {
      const [ix, iz] = cells[c];
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const o = key.get((ix + dx) * 100003 + iz + dz);
        if (o !== undefined) uni(c, o);
      }
    }
    for (const s of segs) uni(cid[s], cid[s + 1]);
    const groups = new Map();
    for (let i = 0; i < pts.length; i++) {
      const r = find(cid[i]);
      let g = groups.get(r); if (!g) { g = []; groups.set(r, g); }
      g.push(pts[i]);
    }
    const out = [];
    for (const g of groups.values()) {
      if (g.length < 6) continue;
      let sx = 0, sz = 0; for (const p of g) { sx += p[0]; sz += p[1]; }
      const cx = sx / g.length, cz = sz / g.length;
      const hl = hull(g.length > 60 ? trimNoise(g, cx, cz) : g);
      out.push({ n: g.length, cx, cz, hull: hl, per: perim(hl), area: area(hl) });
    }
    return out.sort((a, b) => b.area - a.area);
  }

  /* The torso piece at this height: the piece around the body axis. */
  Body.prototype.centre = function (pieces) {
    let best = null, bd = Infinity;
    for (const p of pieces) {
      if (inside(p.hull, this.ax, this.az)) return { piece: p, inside: true };
      const d = Math.hypot(p.cx - this.ax, p.cz - this.az);
      if (d < bd) { bd = d; best = p; }
    }
    return best ? { piece: best, inside: false } : null;
  };

  function width(h, ux, uz) { let lo = Infinity, hi = -Infinity; for (const p of h) { const s = p[0] * ux + p[1] * uz; if (s < lo) lo = s; if (s > hi) hi = s; } return h.length ? hi - lo : 0; }

  Body.prototype.analyze = function () {
    const H = this.H, step = 0.01, N = Math.floor(H / step);
    /* body axis: middle of the belly area */
    let sx = 0, sz = 0, sw = 0;
    for (let h = 0.5 * H; h <= 0.65 * H; h += 0.02) {
      const ps = this.slice(h);
      if (ps.length) { sx += ps[0].cx * ps[0].area; sz += ps[0].cz * ps[0].area; sw += ps[0].area; }
    }
    this.ax = sw ? sx / sw : 0; this.az = sw ? sz / sw : 0;
    /* left-right direction from the belly slice */
    const mid = this.slice(0.6 * H)[0];
    let ux = 1, uz = 0;
    if (mid) {
      let cxx = 0, czz = 0, cxz = 0;
      for (const p of mid.hull) { const dx = p[0] - mid.cx, dz = p[1] - mid.cz; cxx += dx * dx; czz += dz * dz; cxz += dx * dz; }
      const ang = 0.5 * Math.atan2(2 * cxz, cxx - czz);
      ux = Math.cos(ang); uz = Math.sin(ang);
    }
    this.ux = ux; this.uz = uz;
    const prof = [];
    for (let i = 1; i <= N; i++) {
      const h = i * step, ps = this.slice(h), c = this.centre(ps);
      const row = { h, pieces: ps, c: c ? c.piece : null, in: c ? c.inside : false };
      if (row.c) {
        row.per = row.c.per;
        row.w = width(row.c.hull, ux, uz);
        row.d = width(row.c.hull, -uz, ux);
        /* other pieces on each side (arms or hands) */
        let L = 0, R = 0;
        for (const p of ps) {
          if (p === row.c || p.n < 10 || p.area < 0.0004) continue;
          const s = (p.cx - this.ax) * ux + (p.cz - this.az) * uz;
          if (s < 0) L++; else R++;
        }
        row.L = L; row.R = R;
      }
      prof.push(row);
    }
    this.prof = prof;
    const at = h => prof[Math.max(0, Math.min(prof.length - 1, Math.round(h / step) - 1))];
    const range = (a, b) => prof.filter(r => r.h >= a - 1e-9 && r.h <= b + 1e-9 && r.c);
    const flags = [];

    /* crotch: lowest height where the body axis is inside one piece (legs have joined) */
    let crotch = null;
    for (let i = 0; i < prof.length - 3; i++) {
      const r = prof[i];
      if (r.h < 0.28 * H || r.h > 0.62 * H) continue;
      if (r.in && prof[i + 1].in && prof[i + 2].in && prof[i + 3].in) { crotch = r.h; break; }
    }
    if (crotch === null || crotch < 0.34 * H) { flags.push('legs'); crotch = 0.45 * H; }

    /* armpit: highest height where both arms are still separate from the body */
    function topRun(side) {
      let best = null, run = 0;
      for (const r of prof) {
        if (r.h < 0.58 * H || r.h > 0.9 * H || !r.c) { run = 0; continue; }
        if (r[side] > 0) { run++; if (run >= 3) best = r.h; } else run = 0;
      }
      return best;
    }
    const aL = topRun('L'), aR = topRun('R');
    let armpit;
    if (aL !== null && aR !== null) armpit = Math.min(aL, aR);
    else if (aL !== null || aR !== null) { armpit = aL !== null ? aL : aR; flags.push('onearm'); }
    else { armpit = 0.73 * H; flags.push('arms'); }
    if (armpit < 0.62 * H || armpit > 0.86 * H) { flags.push('arms'); armpit = 0.73 * H; }

    /* neck: thinnest point above the shoulders */
    let neck = null;
    for (const r of range(Math.max(armpit + 0.04, 0.76 * H), 0.93 * H)) if (!neck || r.per < neck.per) neck = r;
    if (!neck) neck = at(0.85 * H);
    /* neck base: going down from the neck, where the shoulders start */
    let neckBase = armpit + 0.6 * (neck.h - armpit);
    for (let h = neck.h; h > armpit + 0.03; h -= step) {
      const r = at(h);
      if (r.c && r.per > neck.per * 1.4) { neckBase = h + step; break; }
    }
    /* chest: fullest torso just below the armpit */
    let chest = null;
    for (const r of range(armpit - 0.05, armpit - 0.015)) if (!chest || r.per > chest.per) chest = r;
    if (!chest) chest = at(armpit - 0.025);
    /* waist: narrowest between hips and chest */
    let waist = null;
    for (const r of range(crotch + 0.3 * (armpit - crotch), crotch + 0.72 * (armpit - crotch))) if (!waist || r.per < waist.per) waist = r;
    if (!waist) waist = at(crotch + 0.5 * (armpit - crotch));
    /* hip: fullest between crotch and waist */
    let hip = null;
    for (const r of range(crotch + 0.02, crotch + 0.3 * (armpit - crotch))) if (!hip || r.per > hip.per) hip = r;
    if (!hip) hip = at(crotch + 0.15 * (armpit - crotch));
    /* shoulder width, across the shoulders a little below the neck base */
    const sh = at(neckBase - 0.3 * (neckBase - armpit));

    this.lm = {
      height: H, crotch, armpit, neck: neck.h, neckBase,
      chestH: chest.h, waistH: waist.h, hipH: hip.h, shoulderH: sh.h,
      chest: chest.per, waist: waist.per, hip: hip.per, neckGirth: neck.per,
      shoulder: sh.w || 0, chestWidth: chest.w, chestDepth: chest.d,
      torso: neckBase - crotch, flags
    };
    return this.lm;
  };

  /* Tape measure at any height: the torso piece there. */
  Body.prototype.girthAt = function (h) {
    const ps = this.slice(h), c = this.centre(ps);
    if (!c) return null;
    return { per: c.piece.per, hull: c.piece.hull, w: width(c.piece.hull, this.ux, this.uz) };
  };

  /* ---------------- one call for everything ---------------- */
  function measure(mesh, opt) {
    opt = opt || {};
    const w = orient(mesh, opt);
    const auto = findBody(w);
    const crop = Object.assign({}, auto, opt.crop || {});
    if (opt.crop && opt.crop.r && !opt.crop.floor) {
      const ft = floorAndTop(w, crop.cx, crop.cz, crop.r);
      crop.floor = ft.floor; crop.top = ft.top;
    }
    if (opt.floorNudge) crop.floor += opt.floorNudge;
    const body = new Body(w, crop, opt);
    body.analyze();
    body.crop = crop; body.unit = w.unit; body.auto = auto;
    return body;
  }

  const api = { parseFile, parseOBJ, parsePLY, parseSTL, parseGLB, measure, hull, perim };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FitMeasure = api;
})(typeof self !== 'undefined' ? self : this);
