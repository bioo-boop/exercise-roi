// 몸의 높이별 타원 단면. 그리는 일은 avatar.js가 한다.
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
      k: curve([[.47, .72], [.52, .70], [.57, .69], [.62, .71], [.67, .74], [.72, .78], [.76, .72], [.79, .60], [.815, .62], [.83, .80], [.845, 1]]),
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
  const c0 = curve([[.44, -.004], [.47, -.004], [.52, -.011], [.57, -.001], [.62, .006], [.67, .005], [.72, .003], [.76, -.004], [.80, -.012], [.83, -.010], [.845, -.004]]);
  const cl = curve([[.035, -.012], [.1, -.014], [.2, -.012], [.285, .002], [.38, .004], [.47, -.002]]);
  const legK = curve([[.035, 1.25], [.1, 1.2], [.21, 1.15], [.285, 1.1], [.36, 1.12], [.47, 1.15]]);

  const vUp = curve([[.62, 0], [.70, .7], [.76, 1], [.81, .8], [.84, 0]]), vLow = curve([[.30, 0], [.38, .7], [.47, 1], [.53, 1], [.58, .2], [.60, 0]]);

  // o: {sex, h(cm), f(kg), l(kg), vol:{up,belly,low} 각 -1~1}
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
    const trunk0 = y => max(.4 * s * aTrunk(y), s * aTrunk(y) + F1 * now.trunk * now.g(y) - refF * base.trunk * base.g(y) + dL * mus.trunk * gTrunkM(y));
    const leg0 = y => max(.4 * s * aLeg(y), s * aLeg(y) + (F1 * now.leg - refF * base.leg) * gLegF(y) / 2 + dL * mus.leg * gLegM(y) / 2);
    const arm0 = t => max(.4 * s * aArm(t), s * aArm(t) + (dF * now.arm * gArmF(t) + dL * mus.arm * gArmM(t)) / 2 / ARM);
    const v = o.vol || { up: 0, belly: 0, low: 0 };
    const trunkV = y => trunk0(y) * (1 + .32 * v.up * vUp(y) + .34 * v.belly * belly(y) + .26 * v.low * vLow(y));
    const legV = y => leg0(y) * (1 + .26 * v.low * vLow(y)), armV = t => arm0(t) * (1 + .28 * v.up);
    const sum = (T, L, A) => integrate(T, T0, T1) + 2 * integrate(L, L0, T0) + 2 * ARM * integrate(A, 0, 1);
    const fix = sum(trunk0, leg0, arm0) / sum(trunkV, legV, armV);
    const trunk = y => trunkV(y) * fix, leg = y => legV(y) * fix, arm = t => armV(t) * fix;
    const fatness = clamp(dF * H3 * 1000 / 35, -.12, 1);           // 배가 나올수록 앞뒤로 두꺼워짐
    const k = y => R.k(y) + .24 * fatness * belly(y);
    const a = y => sqrt(trunk(y) / PI / k(y)), b = y => a(y) * k(y);
    const rl = y => sqrt(leg(y) / PI / legK(y)), ra = t => sqrt(arm(t) / PI);
    const bRef = y => sqrt(s) * R.a(y) * R.k(y);
    const volume = (integrate(trunk, T0, T1) + 2 * integrate(leg, L0, T0) + 2 * ARM * integrate(arm, 0, 1) + FIXED) * H3;
    const wa = a(.615), wb = b(.615), hh = ((wa - wb) / (wa + wb)) ** 2;
    const waist = PI * (wa + wb) * (1 + 3 * hh / (10 + sqrt(4 - 3 * hh))) * o.h;
    // 부위 중심의 앞뒤 위치. 배는 앞으로, 엉덩이는 뒤로 나온다
    const c = y => c0(y) + (b(y) - bRef(y)) * (.55 * belly(y) - .35 * glute(y));
    const nk = R.neck * sqrt(clamp(1 + (o.l - R.ffmi * H * H) / 45 + (o.f / (o.f + o.l) - .2) * .9, .85, 1.7));
    return { o, a, b, c, cl, rl, ra, nk, legK, xs: R.xs + clamp(o.l - R.ffmi * H * H, -10, 20) * .0007, dLkg: o.l - R.ffmi * H * H, bf: o.f / (o.f + o.l), volume, waist };
  }
  return { build, curve, clamp, ARM };
})();
