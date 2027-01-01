/* Seeded orb-web builder for a worker. Same algorithm as the live toy. */
(function (root) {
  "use strict";

  var TAU = Math.PI * 2;

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hypot3(x, y, z) {
    return Math.hypot(x, y, z);
  }

  function normalize(x, y, z) {
    var L = Math.hypot(x, y, z) || 1;
    return [x / L, y / L, z / L];
  }

  function paramsFromTarget(target, is3d) {
    target = Math.max(80, target);
    var n, rings;
    if (!is3d) {
      n = Math.round(8 + Math.log(target) * 1.15);
      if (n < 8) n = 8;
      if (n > 22) n = 22;
      rings = Math.round(target / (2.15 * n));
      if (rings < 8) rings = 8;
      if (rings > 100) rings = 100;
    } else {
      n = Math.round(7 * Math.pow(target / 220, 0.36));
      if (n < 8) n = 8;
      if (n > 220) n = 220;
      rings = Math.round(target / (1.95 * n));
      if (rings < 6) rings = 6;
      if (rings > 8000) rings = 8000;
    }
    return { n: n, rings: rings };
  }

  function buildMesh(opts, onProgress) {
    var seed = opts.seed >>> 0;
    var rng = mulberry32(seed);
    var is3d = !!opts.is3d;
    var n = opts.n;
    var rings = opts.rings;
    var progress = onProgress || function () {};

    var dirs = [];
    var i, k, t, a, y, r, th, d, j;
    if (!is3d) {
      var base = rng() * TAU;
      for (i = 0; i < n; i++) {
        a = base + (i / n) * TAU + (rng() - 0.5) * 0.22;
        dirs.push([Math.cos(a), Math.sin(a), 0]);
      }
    } else {
      var ga = Math.PI * (3 - Math.sqrt(5));
      var rot = rng() * TAU;
      for (i = 0; i < n; i++) {
        y = 1 - ((i + 0.5) / n) * 2;
        r = Math.sqrt(Math.max(0, 1 - y * y));
        th = ga * i + rot;
        d = normalize(
          Math.cos(th) * r + (rng() - 0.5) * 0.22,
          y + (rng() - 0.5) * 0.22,
          Math.sin(th) * r + (rng() - 0.5) * 0.22
        );
        dirs.push(d);
      }
    }

    var order = [];
    if (!is3d) {
      for (i = 0; i < n; i++) order.push(i);
      order.sort(function (A, B) {
        return Math.atan2(dirs[A][1], dirs[A][0]) - Math.atan2(dirs[B][1], dirs[B][0]);
      });
    } else {
      var used = new Uint8Array(n);
      var cur = 0;
      var bestY = dirs[0][1];
      for (i = 1; i < n; i++) {
        if (dirs[i][1] > bestY) {
          bestY = dirs[i][1];
          cur = i;
        }
      }
      order.push(cur);
      used[cur] = 1;
      for (k = 1; k < n; k++) {
        var last = dirs[order[k - 1]];
        var best = -1;
        var bestD = -2;
        for (i = 0; i < n; i++) {
          if (used[i]) continue;
          d = last[0] * dirs[i][0] + last[1] * dirs[i][1] + last[2] * dirs[i][2];
          if (d > bestD) {
            bestD = d;
            best = i;
          }
        }
        used[best] = 1;
        order.push(best);
      }
    }

    var od = [];
    for (i = 0; i < n; i++) od.push(dirs[order[i]]);

    var hx = (rng() - 0.5) * (is3d ? 0.1 : 0.045);
    var hy = (rng() - 0.5) * (is3d ? 0.1 : 0.045);
    var hz = is3d ? (rng() - 0.5) * 0.1 : 0;

    var rimScale = new Float32Array(n);
    var twigScale = new Float32Array(n);
    for (i = 0; i < n; i++) {
      if (is3d) {
        rimScale[i] = 0.72 + rng() * 0.38;
        twigScale[i] = rimScale[i] * (1.16 + rng() * 0.1);
      } else {
        a = Math.atan2(od[i][1], od[i][0]);
        rimScale[i] = 1.0 * (1 + 0.12 * Math.sin(2.1 * a + seed) + (rng() - 0.5) * 0.08);
        twigScale[i] = rimScale[i] * (1.18 + rng() * 0.07);
      }
    }

    var vCount = 1 + n + n * rings;
    var positions = new Float32Array(vCount * 3);
    positions[0] = hx;
    positions[1] = hy;
    positions[2] = hz;
    function setV(id, x, y, z) {
      var o = id * 3;
      positions[o] = x;
      positions[o + 1] = y;
      positions[o + 2] = z;
    }
    function twigId(i) {
      return 1 + i;
    }
    function gridId(i, k) {
      return 1 + n + i * rings + k;
    }

    for (i = 0; i < n; i++) {
      d = od[i];
      setV(twigId(i), d[0] * twigScale[i], d[1] * twigScale[i], d[2] * twigScale[i]);
    }

    var ringT = new Float32Array(rings);
    for (k = 0; k < rings; k++) {
      var u = (k + 1) / rings;
      ringT[k] = 0.055 + 0.9 * Math.pow(u, 0.88) * (1 + (rng() - 0.5) * 0.05);
    }

    for (i = 0; i < n; i++) {
      d = od[i];
      for (k = 0; k < rings; k++) {
        t = ringT[k] * rimScale[i];
        j = 1 + (rng() - 0.5) * (is3d ? 0.04 : 0.03);
        setV(gridId(i, k), hx + d[0] * t * j, hy + d[1] * t * j, hz + d[2] * t * j);
      }
      if ((i & 15) === 0) progress(0.08 + 0.2 * (i / n), "anchors");
    }

    var est = n * rings * 3 + n * 8;
    var indices = new Uint32Array(Math.max(est, 32) * 2);
    var ic = 0;
    function addLine(a, b) {
      if (a === b || a < 0 || b < 0) return;
      if (ic + 2 >= indices.length) {
        var grown = new Uint32Array(indices.length * 2);
        grown.set(indices);
        indices = grown;
      }
      indices[ic++] = a;
      indices[ic++] = b;
    }

    var ranges = [];
    function mark(kind, from) {
      ranges.push({ kind: kind, start: from, count: ic - from });
    }

    var start = ic;
    var bestA = 0;
    var bestB = 1;
    var bestDist = -1;
    for (i = 0; i < n; i++) {
      var ax = positions[twigId(i) * 3];
      var ay = positions[twigId(i) * 3 + 1];
      var az = positions[twigId(i) * 3 + 2];
      for (j = i + 1; j < n; j++) {
        var bx = positions[twigId(j) * 3];
        var by = positions[twigId(j) * 3 + 1];
        var bz = positions[twigId(j) * 3 + 2];
        d = hypot3(bx - ax, by - ay, bz - az);
        if (d > bestDist) {
          bestDist = d;
          bestA = i;
          bestB = j;
        }
      }
    }
    addLine(twigId(bestA), twigId(bestB));
    mark(0, start);

    start = ic;
    var frameK = is3d ? 3 : 2;
    var seen = {};
    for (i = 0; i < n; i++) {
      var dist = [];
      ax = positions[twigId(i) * 3];
      ay = positions[twigId(i) * 3 + 1];
      az = positions[twigId(i) * 3 + 2];
      for (j = 0; j < n; j++) {
        if (i === j) continue;
        bx = positions[twigId(j) * 3];
        by = positions[twigId(j) * 3 + 1];
        bz = positions[twigId(j) * 3 + 2];
        dist.push({ j: j, d: hypot3(bx - ax, by - ay, bz - az) });
      }
      dist.sort(function (p, q) {
        return p.d - q.d;
      });
      var take = Math.min(frameK, dist.length);
      for (t = 0; t < take; t++) {
        var lo = Math.min(i, dist[t].j);
        var hi = Math.max(i, dist[t].j);
        var key = lo + ":" + hi;
        if (seen[key]) continue;
        seen[key] = 1;
        addLine(twigId(lo), twigId(hi));
      }
    }
    for (i = 0; i < n; i++) {
      addLine(gridId(i, rings - 1), gridId((i + 1) % n, rings - 1));
    }
    mark(1, start);

    start = ic;
    for (i = 0; i < n; i++) {
      addLine(0, gridId(i, 0));
      for (k = 1; k < rings; k++) addLine(gridId(i, k - 1), gridId(i, k));
      addLine(gridId(i, rings - 1), twigId(i));
      if ((i & 7) === 0) progress(0.32 + 0.28 * (i / n), "radials");
    }
    mark(2, start);

    start = ic;
    var inner = is3d ? 1 : 2;
    var skipChance = 0.07 + rng() * 0.05;
    var extra = is3d && n < 80;
    for (k = inner; k < rings; k++) {
      var kindNow = k < inner + (is3d ? 2 : 3) ? 3 : 4;
      for (i = 0; i < n; i++) {
        if (rng() < skipChance) continue;
        j = (i + 1) % n;
        if (i === n - 1 && k < rings - 1) addLine(gridId(i, k), gridId(0, k + 1));
        else addLine(gridId(i, k), gridId(j, k));
        if (extra && rng() < 0.18) addLine(gridId(i, k), gridId((i + 2) % n, k));
      }
      if ((k & 31) === 0) progress(0.62 + 0.34 * ((k - inner) / Math.max(1, rings - inner)), "spiral");
    }
    mark(4, start);

    start = ic;
    var p2 = new Float32Array(positions.length + n * 3);
    p2.set(positions);
    positions = p2;
    for (i = 0; i < n; i++) {
      ax = positions[twigId(i) * 3];
      ay = positions[twigId(i) * 3 + 1];
      az = positions[twigId(i) * 3 + 2];
      var L = hypot3(ax, ay, az) || 1;
      var tid = vCount;
      setV(tid, ax * 1.38, ay * 1.38, az * 1.38);
      vCount += 1;
      addLine(twigId(i), tid);
    }
    mark(0, start);

    progress(1, "done");
    return {
      positions: positions.subarray(0, vCount * 3),
      indices: indices.subarray(0, ic),
      ranges: ranges,
      hub: [hx, hy, hz],
      vertexCount: vCount,
      segmentCount: ic / 2,
      n: n,
      rings: rings,
    };
  }

  function onMessage(e) {
    var msg = e.data || {};
    if (msg.type !== "build") return;
    var gen = msg.gen || 0;
    try {
      if (!msg.n || !msg.rings) {
        var p = paramsFromTarget(msg.target || 400, !!msg.is3d);
        msg.n = p.n;
        msg.rings = p.rings;
      }
      var mesh = buildMesh(msg, function (frac, stage) {
        root.postMessage({ type: "progress", gen: gen, p: frac, stage: stage });
      });
      root.postMessage(
        {
          type: "done",
          gen: gen,
          positions: mesh.positions,
          indices: mesh.indices,
          ranges: mesh.ranges,
          hub: mesh.hub,
          vertexCount: mesh.vertexCount,
          segmentCount: mesh.segmentCount,
          n: mesh.n,
          rings: mesh.rings,
        },
        [mesh.positions.buffer, mesh.indices.buffer]
      );
    } catch (err) {
      root.postMessage({
        type: "error",
        gen: gen,
        message: String(err && err.message ? err.message : err),
      });
    }
  }

  if (typeof self !== "undefined" && typeof document === "undefined") {
    self.onmessage = onMessage;
  }

  root.GrowWeb = { buildMesh: buildMesh, paramsFromTarget: paramsFromTarget };
})(typeof self !== "undefined" ? self : window);
