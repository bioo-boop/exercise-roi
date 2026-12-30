// 단면을 쌓아 만든 캐릭터를 원하는 각도로 돌려 그린다. 라이브러리 없이 캔버스 픽셀을 직접 칠한다.
const Avatar = (() => {
  const { sqrt, max, min, abs, cos, sin, ceil, floor } = Math, { curve, clamp, ARM } = Body;
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const N = 200, table = (f, a, b) => { const v = new Float32Array(N + 2); for (let i = 0; i <= N + 1; i++) v[i] = f(a + (b - a) * min(i, N) / N); return y => { const q = clamp((y - a) / (b - a), 0, 1) * N, i = q | 0; return v[i] + (v[i + 1] - v[i]) * (q - i); }; };
  // 재질: 밝은색, 그늘색
  const PAL = {
    M: [[[246, 205, 174], [205, 138, 112]], [[74, 52, 44], [38, 26, 26]], [[38, 128, 138], [20, 78, 92]], [[255, 255, 255], [178, 186, 200]], [[45, 34, 34], [45, 34, 34]], [[214, 110, 96], [190, 90, 80]]],
    F: [[[250, 212, 184], [212, 146, 122]], [[106, 60, 42], [62, 32, 28]], [[255, 98, 74], [196, 54, 54]], [[255, 255, 255], [178, 186, 200]], [[52, 34, 34], [52, 34, 34]], [[222, 98, 96], [196, 80, 82]]],
  };
  const SKIN = 0, HAIR = 1, CLOTH = 2, SHOE = 3, INK = 4, LIP = 5;
  const footB = curve([[0, .060], [.012, .066], [.028, .052], [.05, .030], [.07, .025]]), footZ = curve([[0, .024], [.012, .024], [.028, .010], [.05, -.010], [.07, -.013]]), footA = curve([[0, .021], [.012, .027], [.03, .025], [.07, .0225]]);

  // 부위 목록: y 범위와, 높이 y에서의 타원 [중심x, 중심z, 반폭, 반두께]
  function parts(B) {
    const F = B.o.sex === 'F', a = table(B.a, .47, .845), b = table(B.b, .47, .845), c = table(B.c, .44, .845), rl = table(B.rl, .035, .47), ra = table(B.ra, 0, 1);
    const P = [], ball = (kind, x, y, z, rx, ry, rz) => P.push({ kind, y0: y - ry, y1: y + ry, at: h => { const q = sqrt(max(0, 1 - ((h - y) / ry) ** 2)); return [x, z, rx * q, rz * q]; } });
    P.push({ kind: 'torso', y0: .435, y1: .845, at: y => { const q = y < .47 ? sqrt(max(0, 1 - ((.47 - y) / .035) ** 2)) : 1; return [0, c(y), a(y) * q, b(y) * q]; } });
    P.push({ kind: 'neck', y0: .815, y1: .89, at: y => [0, -.007 + (y - .815) * .12, B.nk, B.nk * 1.04] });
    const jaw = y => 1 - .24 * ss(.925, .868, y), hy = .934, hr = .070;
    P.push({ kind: 'head', y0: hy - hr, y1: hy + hr, at: y => { const q = sqrt(max(0, 1 - (abs(y - hy) / hr) ** 2.3)); return [0, .008 + .006 * ss(.92, .87, y), .0525 * q * jaw(y), .060 * q * (1 - .1 * ss(.92, .87, y))]; } });
    ball('nose', 0, .918, .0665, .0065, .009, .008);
    for (const s of [-1, 1]) ball('ear', s * .0525, .925, .002, .007, .013, .010);
    ball('hair', 0, .947, F ? -.007 : -.005, .0585, .066, .0605);
    if (F) P.push({ kind: 'hair', y0: .812, y1: .96, at: y => { const q = sqrt(max(0, 1 - max(0, (.850 - y) / .038) ** 2)); return [0, -.024, .060 * q, .041 * q]; } });
    const cb = curve([[.035, .046], [.21, .050], [.285, .049], [.40, .050], [.47, .050]]), hip = max(B.a(.52), B.a(.56), B.a(.60)), ex = max(B.xs + .050, hip + B.ra(.75) + .016);
    const az = curve([[0, 0], [.48, -.008], [1, .022]]), sz = B.c(.79) - .002;
    const handA = curve([[0, .0135], [.03, .0135], [.07, .010], [.092, .007]]), handB = curve([[0, .0145], [.03, .022], [.06, .020], [.092, .010]]);
    for (const s of [-1, 1]) {
      P.push({ kind: 'leg', s, y0: .05, y1: .54, at: y => { const q = y > .46 ? sqrt(max(0, 1 - ((y - .46) / .08) ** 2)) : 1, r = rl(y), w = ss(.40, .475, y), out = (max(.0025, cb(y) - r) + 2 * r) * (1 - w) + a(max(y, .47)) * w; return [s * (out - r), B.cl(y), r * q, r * B.legK(y) * q]; } });
      P.push({ kind: 'shoe', s, y0: 0, y1: .068, at: y => [s * (.049 + .004 * ss(.05, 0, y)), footZ(y), footA(y), footB(y)] });
      const r0 = B.ra(0), Y = .790;
      P.push({ kind: 'arm', s, y0: Y - ARM, y1: Y + r0 * .95, at: y => { const t = (Y - y) / ARM, r = t < 0 ? sqrt(max(0, r0 * r0 * .9 - (y - Y) ** 2)) : ra(t); return [s * (B.xs + (ex - B.xs) * max(t, 0)), sz + az(max(t, 0)), r, r * 1.04]; } });
      P.push({ kind: 'hand', s, y0: Y - ARM - .092, y1: Y - ARM + .006, at: y => { const d = max(0, Y - ARM - y), q = d > .075 ? sqrt(max(0, 1 - ((d - .075) / .017) ** 2)) : 1; return [s * (ex + d * .05), sz + .022 + d * .06, handA(d) * q, handB(d) * q]; } });
      const g = B.rl(.45) / .0485; ball('blob', s * .042 * g, .500, B.c(.507) - B.b(.507) * .50, .046 * g, .056, .036 * g);
      ball('cap', s * (B.xs - .036), .795, sz - .006, .048, .0265, .022);   // 어깨선만 채우고 앞면에는 드러나지 않게
      if (F) { const k = clamp(.86 + 1.1 * (B.bf - .22), .75, 1.25); ball('blob', s * .040 * k, .722, B.c(.722) + B.b(.722) * .60, .037 * k, .036 * k, .036 * k); }
      else { const k = clamp(.9 + B.dLkg * .012, .8, 1.2); const u = clamp((B.dLkg + 4) / 14, 0, 1); ball('blob', s * .043 * k, .744, B.c(.744) + B.b(.744) * (.46 + .10 * u), .052 * k, .040 * k, .022 * k); }
    }
    return P;
  }

  // 표면 위치(몸 기준 x, y, z)로 재질과 그늘 선을 정한다. 반환: 재질 + 어둡기(0~.99)
  function material(kind, F, x, y, z, lean, mus) {
    if (kind === 'blob' || kind === 'cap') kind = 'torso';
    const X = abs(x);
    if (kind === 'hair') return HAIR; if (kind === 'shoe') return y < .009 ? HAIR : SHOE;
    if (kind === 'head') {
      if (y > (F ? .966 + .10 * X : .974 - .25 * X)) return HAIR;
      if (z > .02) {
        if (((X - .0205) / .0062) ** 2 + ((y - .9285) / .0085) ** 2 < 1) return ((x - Math.sign(x) * .0205 + .002) / .0022) ** 2 + ((y - .9318) / .0028) ** 2 < 1 ? SHOE : INK;
        if (X > .012 && X < .030 && abs(y - .9465 + (X - .021) ** 2 * 18) < (F ? .0013 : .002)) return HAIR;
        if (X < .0125 && abs(y - .8965 - X * X * 22) < .0016) return LIP;
        if (((X - .031) / .009) ** 2 + ((y - .910) / .006) ** 2 < 1) return .16;
      }
      return SKIN;
    }
    if ((kind === 'torso' || kind === 'leg') && y < .596 && y > .39) return y > .584 ? CLOTH + .25 : CLOTH;
    if (kind === 'torso' && F && ((y < .752 && y > .655) || (y >= .752 && y < .85 && X > .036 && X < .060 - (z < 0 ? .008 : 0)))) return y < .663 ? CLOTH + .25 : CLOTH;
    if (kind === 'torso' && z > 0) {
      let d = 0; const line = (v, w) => max(0, 1 - abs(v) / w);
      d = max(d, .5 * (max(0, 1 - ((x / .0035) ** 2 + ((y - .611) / .005) ** 2))));
      if (y > .60 && y < .715) { const on = lean * ss(.60, .62, y) * ss(.715, .70, y); d = max(d, .38 * on * line(x, .003)); if (X < .032) for (const h of [.690, .664, .638]) d = max(d, .30 * on * mus * line(y - h - X * X * 3, .0028)); d = max(d, .25 * on * mus * line(X - .034, .004)); }
      return d;
    }
    return SKIN;
  }

  const isLimb = k => k === 'arm' || k === 'hand';
  // cvs에 몸 B를 theta(라디안)만큼 돌려 그린다. ghost: 뒤에 비칠 이전 몸
  function draw(cvs, B, theta, ghost) {
    const dpr = min(2, window.devicePixelRatio || 1), cw = cvs.clientWidth, ch = cvs.clientHeight; if (!cw || !ch) return;
    const W = Math.round(cw * dpr), H = Math.round(ch * dpr); if (cvs.width !== W || cvs.height !== H) { cvs.width = W; cvs.height = H; }
    const g = cvs.getContext('2d'); g.clearRect(0, 0, W, H);
    const S = min(H / 1.075, W / .44), base = H - (H - S * 1.075) / 2 - S * .035;
    g.fillStyle = 'rgba(31,36,48,.14)'; g.beginPath(); g.ellipse(W / 2, base, S * .13, S * .02, 0, 0, 7); g.fill();
    if (ghost) g.drawImage(raster(ghost, theta, S, true), W / 2 - S * .23 | 0, base - S * 1.03 | 0);
    g.drawImage(raster(B, theta, S, false), W / 2 - S * .23 | 0, base - S * 1.03 | 0);
  }

  const pool = {};
  function raster(B, theta, S, flat) {
    const W = ceil(S * .46), H = ceil(S * 1.045), key = flat ? 'g' : 'b';
    let M = pool[key]; if (!M || M.W !== W || M.H !== H) { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'); M = pool[key] = { W, H, cv, cx, img: cx.createImageData(W, H), z: new Float32Array(W * H), m: new Float32Array(W * H), al: new Float32Array(W * H) }; }
    const { z, m, al, img } = M; z.fill(-9); al.fill(0);
    const F = B.o.sex === 'F', C = cos(theta), D = sin(theta), ox = W / 2, top = 1.03;
    const lean = clamp((.24 + (F ? .08 : 0) - B.bf) / .14, 0, 1), mus = clamp((B.dLkg + 4) / 14, 0, 1);
    for (const p of parts(B)) {
      const r0 = max(0, ceil((top - p.y1) * S)), r1 = min(H - 1, floor((top - p.y0) * S)), limb = isLimb(p.kind);
      for (let r = r0; r <= r1; r++) {
        const y = top - r / S, [px, pz, a, b] = p.at(y); if (a < .0008 || b < .0008) continue;
        const mx = px * C + pz * D, mz = -px * D + pz * C, hw = sqrt(a * a * C * C + b * b * D * D);
        const ia = 1 / (a * a), ib = 1 / (b * b), A = D * D * ia + C * C * ib, Q = D * C * (ib - ia), E = C * C * ia + D * D * ib;
        const x0 = max(0, floor(ox + (mx - hw) * S)), x1 = min(W - 1, ceil(ox + (mx + hw) * S));
        const k = p.kind === 'blob' ? .045 : p.kind === 'cap' ? .012 : limb ? (y > .74 ? .034 * ss(.72, .78, y) : .0001) : p.kind === 'nose' ? .004 : p.kind === 'hair' || p.kind === 'head' || p.kind === 'shoe' ? .0001 : .014;
        for (let i = x0; i <= x1; i++) {
          let u = (i - ox) / S - mx; const cov = clamp((hw - abs(u)) * S + .5, 0, 1); if (cov <= 0) continue;
          u = clamp(u, -hw * .9995, hw * .9995);
          const v = (-u * Q + sqrt(max(0, u * u * Q * Q - A * (u * u * E - 1)))) / A, d = mz + v, j = r * W + i, o = z[j];
          if (cov > al[j]) al[j] = cov;
          if (flat) continue;
          if (cov < 1 && o > -8) { if (d <= o || cov < .5) continue; }
          if (d > o) { m[j] = material(p.kind, F, px + u * C - v * D, y, pz + u * D + v * C, lean, mus); }
          const h = o > -8 ? max(0, k - abs(d - o)) / k : 0; z[j] = max(d, o) + h * h * k * .25;
        }
      }
    }
    const px = img.data;
    if (flat) { for (let j = 0, q = 0; j < W * H; j++, q += 4) { px[q] = 37; px[q + 1] = 125; px[q + 2] = 224; px[q + 3] = al[j] * 150; } M.cx.putImageData(img, 0, 0); return M.cv; }
    const pal = PAL[B.o.sex], lx = -.42, ly = .50, lz = .757;
    for (let r = 0, j = 0; r < H; r++) for (let i = 0; i < W; i++, j++) {
      const q = j * 4; if (al[j] <= 0) { px[q + 3] = 0; continue; }
      const c = z[j], L = i > 0 && z[j - 1] > -8 ? c - z[j - 1] : 9, R = i < W - 1 && z[j + 1] > -8 ? z[j + 1] - c : 9, U = r > 0 && z[j - W] > -8 ? z[j - W] - c : 9, V = r < H - 1 && z[j + W] > -8 ? c - z[j + W] : 9;
      const zx = (abs(L) < abs(R) ? L : R) * S, zy = (abs(U) < abs(V) ? U : V) * S, nx = abs(zx) > 8 ? -Math.sign(zx) * 3 : -zx, ny = clamp(-zy, -2, 2), n = 1 / sqrt(nx * nx + ny * ny + 1);
      const lam = max(0, (nx * lx + ny * ly + lz) * n), id = m[j] | 0, dark = m[j] - id, t = clamp(.72 * ss(.22, .60, lam) + .30 * lam, 0, 1) * (1 - dark), rim = .14 * ss(.55, .2, n) * (nx > 0 ? 1 : .3);
      const [hi, lo] = pal[id];
      for (let e = 0; e < 3; e++) px[q + e] = lo[e] + (hi[e] - lo[e]) * t + (255 - lo[e]) * rim;
      px[q + 3] = al[j] * 255;
    }
    M.cx.putImageData(img, 0, 0); return M.cv;
  }
  return { draw };
})();
