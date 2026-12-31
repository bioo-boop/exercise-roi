// 예측 엔진. 화면과 무관한 순수 계산. 수식과 근거는 docs/설계.md 4~6장.
const Engine = (() => {
  const KJ = 4.184, RF = 39500 / KJ, RL = 7600 / KJ;      // 지방·제지방 1kg의 열량
  const DF = 750 / KJ, DL = 960 / KJ;                     // 합성 비용
  const GF = 13 / KJ, GL = 92 / KJ;                       // 조직별 안정시 소비
  const TEF = 0.1, B_AT = 0.14, T_AT = 14, PAL = 1.5;
  const C = 10.4 * RL / RF;                               // Forbes 배분 상수
  const WEEKS = 365.25 / 7;

  const COMP_DAYS = 200;
  const SCENARIOS = {
    low:  { att: 0.75,   comp: 0.60, mus: 0.6,  diet: 0.5 },   // att는 사용자가 정한 출석률에 곱함
    mid:  { att: 1,      comp: 0.40, mus: 1,    diet: 0.75 },
    high: { att: 1.1875, comp: 0.15, mus: 1.25, diet: 1 },
  };

  const bmi = (w, h) => w / (h / 100) ** 2;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  // 국민건강영양조사 기반 한국인 식 (Hong 2026)
  const estimateBF = (sex, age, h, w) => {
    const b = bmi(w, h);
    return clamp(sex === 'M' ? 51.98 - 733.89 / b + 0.058 * age : 64.92 - 731.24 / b, sex === 'M' ? 5 : 12, 55);
  };
  const saturate = (k, w) => { const t = 12.5 * w; return k <= t ? k : t * (k / t) ** 0.585; };   // 둔화가 시작되는 운동량은 체중에 비례(80kg에서 주 1000kcal)
  const dietScale = b => clamp(1 + (b - 27) / 26, 1, 1.5);   // 체격이 클수록 줄이는 양도 크다. '식단 관리'가 비만 지침의 하루 500~750kcal이 되게 맞춤
  const freqEffect = s => (1 - Math.exp(-Math.min(s, 5) / 1.5)) / (1 - Math.exp(-3.5 / 1.5));
  const met = (e, v) => { const i = Math.min(1, Math.floor(v)); return e.met[i] + (e.met[i + 1] - e.met[i]) * (v - i); };   // 강도 0 낮음, 1 보통, 2 높음. 사이 값은 잇는다
  const ageFactor = a => clamp(1 - 0.5 * (a - 40) / 25, 0.5, 1);

  const MIN_BF = { M: .08, F: .16 };                      // 일반인이 이 아래로 내려간다고는 보지 않는다
  // person {sex, age, h, w, bf}, items [{id, week, min, level}], dietKcal, attendance 0~1
  // 반환: 날짜별 {w, f, l, m, water, keep: 제지방 손실을 줄인 비율, stop: 너무 마르지 않게 감량을 멈췄는지}
  function simulate(person, items, dietKcal, attendance, scenario = 'mid', days = 731) {
    const { sex, age, h, w } = person, sc = SCENARIOS[scenario];
    const att = clamp(attendance * sc.att, 0, 1);
    let F = w * person.bf / 100, L = w - F, M = 0, AT = 0, H = 0;   // H: 덜 먹을 때 글리코겐과 함께 빠지는 수분(kg)
    const rmr = 10 * w + 6.25 * h - 5 * age + (sex === 'M' ? 5 : -161);
    const act = ((1 - TEF) * PAL - 1) * rmr / w, ei0 = PAL * rmr;
    const K = ei0 - (GF * F + GL * L + act * w) - TEF * ei0;
    const mMax = 0.062 * Math.min(L, (sex === 'M' ? 20 : 16.5) * (h / 100) ** 2) * ageFactor(age) * sc.mus;
    const floor = Math.min(ei0, Math.max(sex === 'M' ? 1500 : 1200, rmr));
    const wMin = 18.5 * (h / 100) ** 2;
    const lean = Math.min(MIN_BF[sex], person.bf / 100); let stim = 0, perKg = 0, stop = false;
    for (const it of items) {
      const e = DATA.exercises[it.id];
      stim += it.week * att * e.hyper;
      const lift = (met(e, it.level) - 1) * e.active, x = it.pure ? null : e.mix;   // pure: 웨이트만(연구 대조용)
      perKg += (x ? lift * (1 - x.part) + (met(x, it.level) - 1) * x.part : lift) * it.min / 60 * it.week * att;
    }
    const fq = stim > 0 ? freqEffect(stim) : 0;
    const out = [{ w, f: F, l: L, m: 0, water: 0, keep: 0, stop }];
    for (let d = 1; d <= days; d++) {
      const W = F + L;
      const burn = saturate(perKg * W, W) * (1 - sc.comp * (1 - Math.exp(-d / COMP_DAYS))) / 7;   // 보상(식욕·활동 감소)은 첫날부터가 아니라 몇 달에 걸쳐 커진다
      const cut = W > wMin && !stop ? Math.min(1000, dietKcal * dietScale(bmi(W, h))) * sc.diet * (0.5 + 0.5 * Math.exp(-d / 182)) : 0;
      const ei = Math.max(floor, ei0 - cut), dei = ei - ei0;
      AT += (B_AT * dei - AT) / T_AT;
      const dM = (mMax * fq * Math.max(0, 1 + dei / 500) - M) / 140;
      const ee = K + GF * F + GL * (L - M) + act * (W - M) + burn + TEF * ei + AT;
      let p = C / (C + F), bal = ei - ee;
      const keep = Math.max(0.5 * Math.min(1, fq), 0.4 * Math.min(1, perKg * W / 1000));
      if (bal < 0) p *= 1 - keep;   // 근력 운동은 절반까지, 유산소는 40%까지 제지방 손실을 줄인다
      if (stop || bal < 0 && W <= wMin) bal = 0;          // 저체중이나 지나치게 낮은 체지방률 아래로는 예측하지 않는다. 멈춘 뒤에는 몸무게를 지킬 만큼 먹는다고 본다
      bal /= 1 + DF * (1 - p) / RF + DL * p / RL;
      F = Math.max(0.03 * W, F + (1 - p) * bal / RF);
      L += p * bal / RL + dM; M += dM;
      if (!stop && bal < 0 && (w > wMin && F + L <= wMin || F <= lean * (F + L) && bal < -5)) stop = true;
      else if (stop) F = Math.max(lean * W, F - Math.max(0, dM));   // 몸무게는 그대로, 붙는 근육만큼 지방이 준다
      H += (Math.min(1.5, -dei * .0025) - H) / 7;
      const water = Math.max(0, Math.min(H, F + L - wMin));
      out.push({ w: F + L - water, f: F, l: L, m: M, water, keep, stop });
    }
    return out;
  }

  // 비용과 시간. months 기준 누적
  function cost(items, attendance, months) {
    const r = { initial: 0, monthly: 0, visits: 0, hours: 0, totalHours: 0, weekHours: 0 };
    for (const it of items) {
      const planned = it.week * WEEKS / 12;
      r.initial += it.initial; r.monthly += it.monthly + it.per * planned;
      r.visits += planned * months * attendance;
      r.hours += planned * months * attendance * it.min / 60;
      r.totalHours += planned * months * attendance * (it.min + it.travel) / 60;
      r.weekHours += it.week * it.min / 60;
    }
    r.total = r.initial + r.monthly * months;
    return r;
  }
  // 마운자로: 주 1회 펜 1개. 4주마다 한 단계씩 올려 목표 용량까지 간다. week는 0부터
  const penDose = (mg, week) => { const D = DATA.pen.doses; return D[Math.min(D.findIndex(d => d.mg === mg), Math.floor(week / 4))]; };
  const penCost = (mg, pens) => { let c = 0; for (let i = 0; i < pens; i++) c += penDose(mg, i).box / 4; return c; };
  // 운동·식단 결과에 약의 추가 감량을 곱해 얹는다. 지방과 제지방은 Forbes 식으로 나눠, 마를수록 지방 비율이 낮다.
  // 상수 12는 SURMOUNT-1 DXA(평균 BMI 38에서 지방 75%)에 맞췄다.
  // 끊으면 1년에 감량분의 절반 남짓이 돌아온다(SURMOUNT-4)
  function medicate(res, person, mg, pens, scenario = 'mid') {
    const k = { low: .65, mid: 1, high: 1.3 }[scenario], w0 = person.w, floor = 20 * (person.h / 100) ** 2, life = DATA.pen.life, lean = Math.min(MIN_BF[person.sex], person.bf / 100); let x = 0, y = 0;   // x: 약의 몫, y: 임상에 포함된 생활 관리의 몫
    return res.map((r, d) => {
      if (d) { const wk = Math.floor((d - 1) / 7), on = wk < pens; y += on ? (life * 1.025 * k - y) / (16 * 7) : -y / (69 * 7); x += on ? (penDose(mg, wk).loss * 1.025 * k - x) / (16 * 7) : -x / (69 * 7); }
      const want = Math.max(0, r.w * x + w0 * Math.max(0, y - Math.max(0, 1 - r.w / w0))), cap = Math.max(0, r.w - floor), c = 12 * (1 - r.keep), W = r.f + r.l;
      const lost = f => r.f - f + c * Math.log(r.f / f), ok = f => lost(f) <= Math.min(want, cap) && f >= lean * (W - lost(f));
      let lo = r.f * .02, f = r.f; for (let i = 0; i < 24; i++) { const mid = (lo + f) / 2; if (ok(mid)) f = mid; else lo = mid; }
      const kg = lost(f), l = W - kg - f;
      return { w: W - kg - r.water, f, l, m: r.m, water: r.water, keep: r.keep, stop: r.stop || want - kg > .1 };
    });
  }
  return { simulate, medicate, penDose, penCost, cost, estimateBF, bmi, clamp, SCENARIOS };
})();
