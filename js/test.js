// 설계 문서 4-4의 연구값·기준 계산과 엔진을 대조하고, 체형 모양을 한눈에 보여준다.
(() => {
  const out = []; let bad = 0;
  const near = (name, v, want, tol) => { const ok = Math.abs(v - want) <= tol; if (!ok) bad++; out.push(`${ok ? '통과' : '실패'}  ${name}: ${v.toFixed(2)} (기준 ${want} ±${tol})`); };
  const it = (id, o = {}) => { const e = DATA.exercises[id]; return { id, week: e.week, min: e.min, travel: e.travel, level: 1, ...DATA.prices[id], ...o }; };
  const P = (sex, age, h, w) => ({ sex, age, h, w, bf: Engine.estimateBF(sex, age, h, w) });
  const diff = (p, items, diet = 0, d = 365, att = .8, sc = 'mid') => { const r = Engine.simulate(p, items, diet, att, sc, d), a = r[0], b = r[d]; return { w: b.w - a.w, f: b.f - a.f, l: b.l - a.l, m: b.m }; };
  const man = P('M', 35, 174, 80);
  let r = diff(P('M', 25, 177, 77), [it('gym', { week: 3.5, pure: 1 })], 0, 73, 1);
  near('근력 10주 제지방(연구 +1.56)', r.l, 1.56, .35); near('근력 10주 체지방(연구 -0.55)', r.f, -.55, .2);
  r = diff(man, [it('gym')]); near('헬스3 1년 지방(이전 계산과 같은지)', r.f, -1.75, .06); near('헬스3 1년 제지방(이전 계산과 같은지)', r.l, 2.51, .06);
  r = diff(man, [it('run', { min: 30 })]); near('러닝3 1년 체중(이전 계산과 같은지)', r.w, -2.6, .06);
  r = diff(man, [], 350); near('식단350 1년 체중', r.w, -5.1, .06);
  r = diff(man, [it('gym')], 350); near('헬스3+식단350 지방(이전 계산과 같은지)', r.f, -5.22, .06);
  const s2 = diff(man, [it('swim', { week: 2, min: 50 })]).w, s6 = diff(man, [it('swim', { week: 6, min: 50 })]).w;
  near('수영 6회/2회 효과 비(3 미만)', s6 / s2, 2.67, .09);
  near('러닝3 1년 비용', Engine.cost([it('run', { min: 30 })], .8, 12).total, 306000, 1);
  const thin = { sex: 'F', age: 25, h: 165, w: 51.5, bf: 20 }; near('저체중 하한 BMI', Engine.bmi(Engine.simulate(thin, [it('run', { min: 30 })], 500, 1)[730].w, 165), 18.5, .15);
  // 비만인: MET-2(BMI 25~40, 감독 운동 10개월, 회당 400·600kcal 주 5회, 대조군 차감 -4.4/-5.7kg), 식단+운동 6개월 5~8% 감량
  const ob = P('M', 25, 172, 91), wk = k => it('bike', { week: k / (4.8 * 91) });
  const mt = P('M', 45, 172, 92);
  near('유산소 주 150분 6개월 체중(연구 -2.79)', diff(mt, [it('bike', { week: 2.5 })], 0, 182, 1).w, -2.79, .3); near('유산소 주 300분 6개월 체중(연구 -4.19)', diff(mt, [it('bike', { week: 5 })], 0, 182, 1).w, -4.19, .4);
  near('비만 유산소 2000kcal 10개월 체중', diff(ob, [wk(1740)], 0, 304, 1).w, -4.4, .6); near('비만 유산소 3000kcal 10개월 체중', diff(ob, [wk(2610)], 0, 304, 1).w, -5.7, .6);
  for (const w of [80, 95, 110]) { const p = P('F', 40, 161, w), q = diff(p, [it('walk', { week: 3 })], 500, 182, 1); near(`비만 여성 ${w}kg 식단 관리+걷기 6개월 %(연구 5~9% 감량, Franz 2007)`, q.w / w * 100, -7, 2); }
  // 마운자로: 임상에서 실제로 빠진 양(SURMOUNT-1, 치료 계획 기준)과 대조
  const big = P('M', 45, 174, 105), pen = (mg, pens, d) => { const a = Engine.simulate(big, [], 0, 1, 'mid', d), b = Engine.medicate(a, big, mg, pens); return (b[d].w / a[d].w - 1) * 100; };
  near('마운자로 5mg 72주 %', pen(5, 72, 504), -15.0, .6); near('마운자로 10mg 72주 %', pen(10, 72, 504), -19.5, .7); near('마운자로 15mg 72주 %', pen(15, 72, 504), -20.9, .8);
  near('36주 뒤 끊고 52주, 남은 감량 비율', pen(15, 36, 616) / pen(15, 36, 252), .47, .03);
  near('5mg 펜 12개 비용', Engine.penCost(5, 12), 297000 + 391000 * 2, 1);
  { const m = P('M', 30, 173, 72.5), r = Engine.medicate(Engine.simulate(m, [], 350, 1), m, 15, 104); near('마운자로 하한 BMI 20 이상', Math.min(...r.map(q => Engine.bmi(q.w, 173))), 20, .05); }
  // 저체중 근처: 노력을 더했을 때 지방이 덜 빠지지 않고, 체지방률이 지나치게 내려가지 않는다
  { let less = 0, low = 99, n = 0; const plans = [[], [it('run', { level: 1.5 })], [it('gym', { level: 1.5 })], [it('run', { week: 7, level: 1.5 }), it('gym', { week: 7, level: 1.5 })]];
    for (const [sex, h] of [['M', 173], ['F', 161]]) for (const b of [24, 25, 27, 31, 40]) for (const mg of [0, 5, 15]) { const p = P(sex, 30, h, b * (h / 100) ** 2); for (const k of [0, 250, 500, 750]) { const F = plans.map(x => { let q = Engine.simulate(p, x, k, .9, 'mid', 365); if (mg) q = Engine.medicate(q, p, mg, 99); low = Math.min(low, q[365].f / (q[365].f + q[365].l) * 100 - (sex === 'M' ? 8 : 16)); return q[365].f; }); n++; for (const i of [1, 2]) less = Math.max(less, F[i] - F[0], F[3] - F[i]); } }
    near(`운동을 더했을 때 지방이 덜 빠진 최대 kg(${n}가지)`, less, 0, .3); near('체지방률 하한보다 얼마나 위인지', Math.min(low, 0), 0, .1); }
  const cm = v => Avatar.girth(Body.build({ sex: 'M', h: 173, f: 16.5, l: 58.5, vol: { up: 0, belly: v, low: 0 } })); near('배 막대를 올리면 허리가 굵어짐', Math.sign(cm(1) - cm(0)) + Math.sign(cm(0) - cm(-1)), 2, 0);
  // 그려지는 몸의 부피가 체중과 맞는지
  let wm = 0; for (const [sex, h, w, bf] of [['M', 174, 56, 11], ['M', 174, 80, 27], ['M', 174, 115, 38], ['F', 162, 46, 21], ['F', 162, 62, 34], ['F', 162, 90, 44], ['F', 161, 125, 49], ['M', 173, 135, 38]]) for (const v of [0, 1, -1]) wm = Math.max(wm, Math.abs(Avatar.solve({ sex, h, f: w * bf / 100, l: w * (1 - bf / 100), vol: { up: v, belly: -v, low: v } }).err));
  for (const mus of [DATA.grow.gym, DATA.grow.swim, DATA.grow.cycle]) for (const trim of [.5, -.3]) wm = Math.max(wm, Math.abs(Avatar.solve({ sex: 'F', h: 162, f: 18, l: 42, vol: { up: 0, belly: 0, low: 0, mus, trim } }).err));
  near('그린 몸의 부피 최대 오차 %', wm * 100, 0, 1);
  // 부피가 체중과 맞는지
  let worst = 0, at = '';
  for (const sex of ['M', 'F']) for (const h of [150, 165, 180, 195]) for (const b of [18, 21, 25, 30, 38]) for (const bf of sex === 'M' ? [8, 15, 25, 35] : [16, 24, 33, 42]) for (const vol of [{ up: 0, belly: 0, low: 0 }, { up: 1, belly: -1, low: 1 }, { up: -1, belly: 1, low: -1 }]) {
    const w = b * (h / 100) ** 2, ffmi = b * (1 - bf / 100); if (ffmi < (sex === 'M' ? 14.5 : 12) || ffmi > (sex === 'M' ? 26 : 21)) continue;
    const f = w * bf / 100, l = w - f, v = Body.build({ sex, h, f, l, vol }).volume, want = f / 900 + l / 1100, e = Math.abs(v / want - 1);
    if (e > worst) { worst = e; at = `${sex} ${h}cm BMI${b} BF${bf} 배${vol.belly}`; }
  }
  near(`부피 최대 오차 % (${at})`, worst * 100, 0, 1);
  const B = (sex, h, w, bf) => Body.build({ sex, h, f: w * bf / 100, l: w * (1 - bf / 100) });
  const G = b => Avatar.girth(b);
  const w1 = G(B('M', 174, 80, 26.2)), w2 = G(Body.build({ sex: 'M', h: 174, f: 80 * .262 - 1.7, l: 80 * .738 - .9 }));
  out.push(`참고  남 174/80 허리 ${w1.toFixed(1)}cm, 러닝 1년 뒤 ${w2.toFixed(1)}cm → 1kg당 ${((w1 - w2) / 2.6).toFixed(2)}cm (연구 1.08)`);
  out.push(`참고  허리: 남 174/65 ${G(B('M', 174, 65, 17)).toFixed(0)}, 남 174/110 ${G(B('M', 174, 110, 36)).toFixed(0)}, 여 162/52 ${G(B('F', 162, 52, 27)).toFixed(0)}, 여 162/62 ${G(B('F', 162, 62, 34)).toFixed(0)}, 여 162/90 ${G(B('F', 162, 90, 44)).toFixed(0)}`);
  document.getElementById('o').textContent = (bad ? `실패 ${bad}건\n` : '모두 통과\n') + out.join('\n');
  const g = document.getElementById('g');
  const list = [['M', 174, 56, 11], ['M', 174, 70, 20], ['M', 174, 80, 12], ['M', 174, 80, 26], ['M', 174, 110, 37], ['F', 162, 48, 21], ['F', 162, 56, 28], ['F', 162, 62, 22], ['F', 162, 62, 34], ['F', 162, 90, 44]];
  for (const q of list) for (const t of [0, .7, 1.57, 3.14]) { g.insertAdjacentHTML('beforeend', `<figure><canvas></canvas><figcaption>${q.join(' ')}</figcaption></figure>`); Avatar.draw(g.lastElementChild.firstElementChild, B(...q), t); }
  const c = g.querySelector('canvas'), t0 = performance.now(); for (let i = 0; i < 20; i++) Avatar.draw(c, B('F', 162, 62, 34), i / 3, B('F', 162, 70, 38)); document.title = '한 장 ' + ((performance.now() - t0) / 20).toFixed(1) + 'ms';
})();
