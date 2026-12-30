// 2D 몸. 높이별 타원 단면을 쌓아 만들고 정면·측면 윤곽을 뽑는다.
// 지방 1kg, 제지방 1kg이 늘면 그 부피만큼 단면적이 늘어나므로 몸의 부피는 항상 체중과 맞는다.
// 길이 단위는 키(H)=1.
const Body = (() => {
  const RHO_F = 900, RHO_L = 1100;               // kg/m3. Siri 식과 같은 전제
  const { PI, sqrt, max, min } = Math;
  const clamp = (x, a, b) => min(b, max(a, x));

  // 부드러운 단조 보간표
  function curve(pts) {
    const n = pts.length, d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
    return x => {
      if (x <= pts[0][0]) return pts[0][1];
      if (x >= pts[n - 1][0]) return pts[n - 1][1];
      let i = 0; while (x > pts[i + 1][0]) i++;
      const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * pts[i + 1][1] + (t3 - t2) * h * m[i + 1];
    };
  }
  const integrate = (f, a, b, n = 120) => { let s = 0; const h = (b - a) / n; for (let i = 0; i < n; i++) s += f(a + (i + .5) * h); return s * h; };
  const normalized = (pts, a, b) => { const c = curve(pts), k = 1 / integrate(c, a, b); return x => c(x) * k; };

  const T0 = .47, T1 = .845, L0 = .035, ARM = .345;
  const REF = {
    M: { ffmi: 19, fmi: 4, xs: .108,
      a: curve([[.47, .090], [.52, .097], [.57, .090], [.62, .083], [.67, .085], [.72, .092], [.76, .097], [.79, .100], [.815, .085], [.83, .050], [.845, .035]]),
      k: curve([[.47, .74], [.52, .70], [.57, .68], [.62, .70], [.67, .71], [.72, .72], [.76, .68], [.79, .60], [.815, .62], [.83, .80], [.845, 1]]),
      leg: curve([[.035, .0205], [.06, .0195], [.10, .0220], [.16, .0305], [.21, .0335], [.26, .0305], [.285, .0315], [.33, .0375], [.40, .046], [.44, .0485], [.47, .0485]]),
      arm: curve([[0, .030], [.15, .0295], [.3, .0275], [.48, .0225], [.6, .0245], [.75, .0205], [.95, .0142], [1, .014]]),
      neck: .0335, gynoid: .08, fat: { trunk: .68, leg: .21, arm: .08, neck: .03 } },
    F: { ffmi: 15.5, fmi: 6, xs: .097,
      a: curve([[.47, .096], [.52, .104], [.57, .091], [.62, .0755], [.67, .0765], [.72, .084], [.76, .086], [.79, .088], [.815, .074], [.83, .044], [.845, .030]]),
      k: curve([[.47, .72], [.52, .70], [.57, .69], [.62, .71], [.67, .74], [.72, .86], [.76, .72], [.79, .60], [.815, .62], [.83, .80], [.845, 1]]),
      leg: curve([[.035, .0185], [.06, .0178], [.10, .0200], [.16, .0285], [.21, .0315], [.26, .0290], [.285, .0305], [.33, .0375], [.40, .0475], [.44, .0510], [.47, .0515]]),
      arm: curve([[0, .0245], [.15, .0245], [.3, .023], [.48, .0190], [.6, .0205], [.75, .0172], [.95, .0122], [1, .012]]),
      neck: .0285, gynoid: .38, fat: { trunk: .58, leg: .30, arm: .10, neck: .02 } },
  };
  const FIXED = .000712 + .00053;                // 머리·손·발 부피(변하지 않음)
  const gBelly = normalized([[.47, .6], [.52, .85], [.58, 1.7], [.62, 1.9], [.68, 1.35], [.74, .95], [.79, .5], [.82, .25], [.845, .12]], T0, T1);
  const gHip = normalized([[.47, 1.4], [.52, 1.8], [.56, 1.45], [.62, .85], [.68, .65], [.74, .8], [.79, .4], [.845, .1]], T0, T1);
  const gTrunkM = normalized([[.47, .9], [.52, 1], [.58, .42], [.62, .35], [.68, .75], [.74, 1.6], [.79, 1.7], [.82, 1.1], [.845, .5]], T0, T1);
  const gLegF = normalized([[.035, .08], [.1, .2], [.2, .5], [.285, .5], [.36, 1.1], [.44, 1.8], [.47, 1.9]], L0, T0);
  const gLegM = normalized([[.035, .05], [.12, .4], [.21, 1], [.285, .4], [.36, 1.2], [.44, 1.5], [.47, 1.5]], L0, T0);
  const gArmF = normalized([[0, 1.2], [.2, 1.6], [.45, .9], [.6, .8], [.8, .5], [1, .2]], 0, 1);
  const gArmM = normalized([[0, 1.7], [.2, 1.8], [.35, 1.5], [.5, .7], [.65, 1.1], [.9, .3], [1, .1]], 0, 1);
  const belly = curve([[.50, 0], [.55, .5], [.61, 1], [.66, .7], [.73, .2], [.78, 0]]);
  const glute = curve([[.46, .3], [.52, 1], [.56, .4], [.60, 0]]);
  const legK = curve([[.035, 1.25], [.1, 1.2], [.21, 1.15], [.285, 1.1], [.36, 1.12], [.47, 1.15]]);

  // o: {sex, h(cm), f(kg), l(kg), dist(-1 배 ~ 1 하체)}
  function build(o) {
    const R = REF[o.sex], H = o.h / 100, H3 = H ** 3;
    const refF = R.fmi * H * H / RHO_F / H3, refL = R.ffmi * H * H / RHO_L / H3;
    const dF = o.f / RHO_F / H3 - refF, dL = o.l / RHO_L / H3 - refL;
    const aTrunk = y => PI * R.a(y) ** 2 * R.k(y), aLeg = y => PI * R.leg(y) ** 2 * legK(y), aArm = t => PI * R.arm(t) ** 2;
    const geom = integrate(aTrunk, T0, T1) + 2 * integrate(aLeg, L0, T0) + 2 * ARM * integrate(aArm, 0, 1);
    const s = (refF + refL - FIXED) / geom;      // 기준 몸의 부피를 기준 체중에 맞춤
    const share = d => {
      const mv = .10 * d, g = clamp(R.gynoid + .4 * d, 0, 1), arm = R.fat.arm + R.fat.neck;
      return { trunk: R.fat.trunk - mv, leg: R.fat.leg + mv, arm, g: y => gBelly(y) * (1 - g) + gHip(y) * g };
    };
    const now = share(o.dist || 0), base = share(0), mus = { trunk: .42, leg: .38, arm: .20 };
    const F1 = refF + dF;
    const trunk = y => max(.4 * s * aTrunk(y), s * aTrunk(y) + F1 * now.trunk * now.g(y) - refF * base.trunk * base.g(y) + dL * mus.trunk * gTrunkM(y));
    const leg = y => max(.4 * s * aLeg(y), s * aLeg(y) + (F1 * now.leg - refF * base.leg) * gLegF(y) / 2 + dL * mus.leg * gLegM(y) / 2);
    const arm = t => max(.4 * s * aArm(t), s * aArm(t) + (dF * now.arm * gArmF(t) + dL * mus.arm * gArmM(t)) / 2 / ARM);
    const fatness = clamp(dF * H3 * 1000 / 35, -.12, 1);           // 배가 나올수록 앞뒤로 두꺼워짐
    const k = y => R.k(y) + .24 * fatness * belly(y);
    const a = y => sqrt(trunk(y) / PI / k(y)), b = y => a(y) * k(y);
    const rl = y => sqrt(leg(y) / PI / legK(y)), ra = t => sqrt(arm(t) / PI);
    const bRef = y => sqrt(s) * R.a(y) * R.k(y);
    const volume = (integrate(trunk, T0, T1) + 2 * integrate(leg, L0, T0) + 2 * ARM * integrate(arm, 0, 1) + FIXED) * H3;
    const wa = a(.615), wb = b(.615), hh = ((wa - wb) / (wa + wb)) ** 2;
    const waist = PI * (wa + wb) * (1 + 3 * hh / (10 + sqrt(4 - 3 * hh))) * o.h;
    return { o, R, a, b, k, rl, ra, bRef, dLkg: o.l - R.ffmi * H * H, bf: o.f / (o.f + o.l), volume, waist, wa: wa * o.h, wb: wb * o.h };
  }

  // ---- 윤곽선 ----
  const S = 600, px = x => (x * S).toFixed(1), py = y => ((1.012 - y) * S).toFixed(1);
  function smooth(p, t = 1 / 6) {                                  // 닫힌 Catmull-Rom
    const n = p.length; let d = `M${px(p[0][0])} ${py(p[0][1])}`;
    for (let i = 0; i < n; i++) {
      const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
      const seg = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      const lim = (v) => { const l = Math.hypot(v[0], v[1]) * t; const q = l > seg * .42 ? seg * .42 / l : 1; return [v[0] * t * q, v[1] * t * q]; };
      const u = lim([p2[0] - p0[0], p2[1] - p0[1]]), v = lim([p3[0] - p1[0], p3[1] - p1[1]]);
      d += `C${px(p1[0] + u[0])} ${py(p1[1] + u[1])} ${px(p2[0] - v[0])} ${py(p2[1] - v[1])} ${px(p2[0])} ${py(p2[1])}`;
    }
    return d + 'Z';
  }
  const range = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));

  function front(B) {
    const { R, a, rl, ra } = B, nk = R.neck * sqrt(clamp(1 + B.dLkg / 45 + (B.bf - .2) * .9, .85, 1.7));
    const xs = R.xs + clamp(B.dLkg, -10, 20) * .0007;
    const hipMax = max(a(.52), a(.56), a(.60), 2 * rl(.45) + .004);
    const S0 = [xs, .795], ex = max(xs + .050, hipMax + ra(.75) + .016), E = [ex, .795 - ARM];
    const len = Math.hypot(E[0] - S0[0], E[1] - S0[1]), ux = (E[0] - S0[0]) / len, uy = (E[1] - S0[1]) / len;
    const at = (t, side) => [S0[0] + ux * len * t - uy * side * ra(t), S0[1] + uy * len * t + ux * side * ra(t)];
    const pt = [[.0001, 1], [.024, .993], [.040, .972], [.0455, .942], [.0425, .908], [.033, .882], [max(nk, .02) , .866], [nk * 1.02, .848]];
    pt.push([nk * 1.35, .836], [xs * .62, .826], [xs * .92, .816], [xs + ra(.05) * .72, .800]);
    for (const t of [.13, .25, .38, .5, .62, .75, .88, 1]) pt.push(at(t, 1));
    const hand = (l, w) => [E[0] + ux * l - uy * w, E[1] + uy * l + ux * w];
    pt.push(hand(.028, .0175), hand(.058, .0165), hand(.088, .009), hand(.094, 0), hand(.084, -.009), hand(.05, -.0145), hand(.022, -.017));
    for (const t of [1, .88, .75, .62, .5, .38, .27]) { const q = at(t, -1); pt.push([max(q[0], q[1] > .5 ? a(q[1]) + .003 : 0), q[1]]); }
    const pitY = .748, side = a(pitY), inner = at(.17, -1);
    pt.push([max(side + .002, min(inner[0], side + .012)), pitY + .006]);
    const torso = [.725, .70, .675, .65, .625, .60, .575, .55, .525, .50];
    for (const y of torso) pt.push([a(y), y]);
    const cb = curve([[.035, .046], [.21, .050], [.285, .049], [.40, .050], [.47, .050]]);
    const inX = y => max(.0025, cb(y) - rl(y)), outX = y => inX(y) + 2 * rl(y);
    const blend = curve([[.40, 0], [.50, 1]]);
    for (const y of [.475, .45, .42, .385, .35, .315, .285, .255, .225, .195, .16, .12, .08, .05]) pt.push([y > .40 ? outX(min(y, .47)) * (1 - blend(y)) + a(max(y, .47)) * blend(y) : outX(y), y]);
    const fo = outX(.05), fi = inX(.05);
    pt.push([fo + .008, .022], [fo + .010, .006], [(fo + fi) / 2 + .004, .0005], [fi - .002, .006], [fi - .001, .024]);
    for (const y of [.05, .08, .12, .16, .195, .225, .255, .285, .315, .35, .385, .42, .445]) pt.push([inX(y), y]);
    pt.push([.0022, .461]);
    const all = pt.concat([[0, .466]], pt.slice(1).reverse().map(([x, y]) => [-x, y]));
    all[0] = [0, 1];
    const mir = q => q.concat(q.slice().reverse().map(([x, y]) => [-x, y]));
    const edge = y => (y >= .5 ? a(y) : y > .40 ? outX(min(y, .47)) * (1 - blend(y)) + a(max(y, .47)) * blend(y) : outX(y));
    const poly = q => 'M' + q.map(([x, y]) => px(x) + ' ' + py(y)).join('L') + 'Z';
    const shorts = poly(mir(range(.588, .395, 12).map(y => [edge(y) + .005, y]).concat([[.0, .395]])));
    const top = poly(mir([[0, .742], [.018, .744], [.034, .757], [.043, .80], [.045, .84], [.066, .84], [a(.76) * .80, .775], [a(.748) + .004, .75]].concat(range(.735, .652, 6).map(y => [a(y) + .004, y])).concat([[0, .650]])));
    return { d: smooth(all), shorts, top, a, xs };
  }

  function side(B) {
    const { R, b, bRef, rl } = B, female = B.o.sex === 'F';
    const c0 = curve([[.47, -.002], [.52, -.011], [.57, -.001], [.62, .006], [.67, .005], [.72, female ? .008 : .003], [.76, -.004], [.80, -.012], [.83, -.010], [.845, -.004]]);
    const c = y => c0(y) + (b(y) - bRef(y)) * (.55 * belly(y) - .35 * glute(y));
    const cl = curve([[.035, -.012], [.1, -.014], [.2, -.012], [.285, .002], [.38, .004], [.47, -.002]]);
    const bl = y => rl(y) * legK(y), nk = R.neck * 1.05 * sqrt(clamp(1 + B.dLkg / 45 + (B.bf - .2) * .9, .85, 1.7));
    const mixY = curve([[.42, 0], [.50, 1]]);
    const cx = y => y > .5 ? c(y) : y < .42 ? cl(y) : cl(min(y, .47)) * (1 - mixY(y)) + c(max(y, .47)) * mixY(y);
    const hb = y => y > .5 ? b(y) : y < .42 ? bl(y) : bl(min(y, .47)) * (1 - mixY(y)) + b(max(y, .47)) * mixY(y);
    const p = [[.008, 1], [.040, .990], [.060, .966], [.064, .940], [.068, .920], [.0625, .908], [.0615, .892], [.054, .878], [.043, .872], [nk + .001, .862], [nk - .003, .842], [nk - .002, .826]];
    p.push([c(.80) + b(.80) * .86, .806]);
    for (const y of [.775, .745, .72, .695, .67, .645, .62, .595, .57, .545, .52, .495, .46, .42, .38, .34, .30, .27, .235, .20, .16, .12, .08, .052]) p.push([cx(y) + hb(y), y]);
    p.push([.034, .036], [.072, .020], [.094, .012], [.096, .003], [.06, .0005], [-.02, .0005], [-.044, .004], [-.046, .018], [cl(.05) - bl(.05), .045]);
    for (const y of [.08, .12, .16, .20, .235, .27, .30, .34, .38, .42, .46, .49, .515, .54, .565, .595, .62, .65, .68, .71, .74, .77, .80]) p.push([cx(y) - hb(y), y]);
    p.push([c(.83) - max(b(.83), nk) * 1.05, .828], [-nk - .002, .85], [-nk - .004, .872], [-.042, .895], [-.053, .925], [-.052, .957], [-.034, .986]);
    // 팔: 살짝 앞으로 굽힌 모양
    const { ra } = B, sx = c(.79) - .002, axis = curve([[0, 0], [.48, -.008], [1, .022]]);
    const A = (t, sgn) => [sx + axis(t) + sgn * ra(t) * (t < .5 ? 1.08 : 1), .797 - ARM * t];
    const arm = [[sx, .797 + ra(0) * .75]];
    for (const t of [.06, .16, .28, .4, .5, .62, .75, .88, 1]) arm.push(A(t, 1));
    const e = [sx + .022, .797 - ARM];
    arm.push([e[0] + .020, e[1] - .025], [e[0] + .022, e[1] - .055], [e[0] + .014, e[1] - .088], [e[0] + .004, e[1] - .090], [e[0] - .008, e[1] - .055], [e[0] - .013, e[1] - .022]);
    for (const t of [1, .88, .75, .62, .5, .4, .28, .16, .06]) arm.push(A(t, -1));
    const band = (y1, y2) => `M${px(-.4)} ${py(y1)}H${px(.4)}V${py(y2)}H${px(-.4)}Z`;
    return { d: smooth(p), arm: smooth(arm), shorts: band(.588, .395), top: band(.765, .652) };
  }

  let uid = 0;
  // cur: 현재 몸(윤곽선으로만), fut: 보여줄 몸
  function svg(view, fut, cur, label) {
    const id = 'b' + (++uid), fn = view === 'front' ? front : side, v = fn(fut), g = cur ? fn(cur) : null;
    const lean = clamp((.24 + (fut.o.sex === 'F' ? .08 : 0) - fut.bf) / .14, 0, 1), mus = clamp((fut.dLkg + 4) / 14, 0, 1);
    const box = view === 'front' ? '-165 -4 330 616' : '-105 -4 210 616';
    let detail = '';
    const ln = (d, o, w = 1.6) => `<path d="${d}" fill="none" stroke="#7d6a5c" stroke-width="${w}" stroke-linecap="round" opacity="${o.toFixed(2)}"/>`;
    if (view === 'front') {
      const w = v.a(.72) * S, M = (x, y) => `${x.toFixed(1)} ${py(y)}`;
      for (const q of [-1, 1]) {
        detail += ln(`M${M(q * 9, .822)}Q${M(q * 28, .817)} ${M(q * v.xs * S * .78, .823)}`, .28);
        if (fut.o.sex === 'M') detail += ln(`M${M(q * 5, .728)}Q${M(q * w * .55, .712)} ${M(q * w * .86, .742)}`, .12 + .4 * lean * (.4 + .6 * mus) + .12 * clamp((fut.bf - .25) * 5, 0, 1), 2);
        detail += ln(`M${M(q * 22, .292)}Q${M(q * 29, .284)} ${M(q * 37, .291)}`, .2);
      }
      if (fut.o.sex === 'M') {
        detail += ln(`M${M(0, .738)}L${M(0, .63)}`, .3 * lean);
        for (const y of [.690, .662]) detail += ln(`M${M(-15, y)}Q${M(0, y - .004)} ${M(15, y)}`, .32 * lean * mus);
      }
      detail += ln(`M${M(0, .612)}L${M(0, .606)}`, .45, 2.4);
    }
    const cloth = `<path d="${v.shorts}" fill="#4d5a6b"/>` + (fut.o.sex === 'F' ? `<path d="${v.top}" fill="#4d5a6b"/>` : '');
    const layer = (d, inner, cid) => `<clipPath id="${cid}"><path d="${d}"/></clipPath><g clip-path="url(#${cid})"><path d="${d}" fill="url(#${id}g)"/>${inner}<path d="${d}" fill="none" stroke="#4a3527" stroke-width="20" opacity=".38" filter="url(#${id}f)"/></g>`;
    return `<svg viewBox="${box}" role="img" aria-label="${label}">
<defs><linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="#ecd9ca"/><stop offset=".45" stop-color="#e6cfbd"/><stop offset="1" stop-color="#d5b8a3"/></linearGradient>
<filter id="${id}f" x="-20%" y="-5%" width="140%" height="110%"><feGaussianBlur stdDeviation="7"/></filter></defs>
<ellipse cx="0" cy="607" rx="${view === 'front' ? 75 : 55}" ry="4" fill="#000" opacity=".08"/>
${layer(v.d, cloth + detail, id + 'c')}${v.arm ? layer(v.arm, '', id + 'a') : ''}
${g ? `<path d="${g.d}" fill="none" stroke="#257de0" stroke-width="1.8" stroke-dasharray="5 3.5"/>` : ''}</svg>`;
  }

  // 허리 단면(위에서 본 모습). 두 몸을 같은 축척으로 그린다
  function waistSvg(fut, cur) {
    const k = 100 / max(cur.wa, fut.wa);
    const e = (B, s) => `<ellipse cx="0" cy="0" rx="${(B.wa * k).toFixed(1)}" ry="${(B.wb * k).toFixed(1)}" ${s}/>`;
    return `<svg viewBox="-108 -100 216 200" role="img" aria-label="허리 단면 비교">${e(fut, 'fill="#e6cfbd"')}${e(cur, 'fill="none" stroke="#257de0" stroke-width="2" stroke-dasharray="5 3.5"')}</svg>`;
  }
  return { build, svg, waistSvg };
})();
