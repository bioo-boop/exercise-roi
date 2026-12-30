(() => {
  const $ = id => document.getElementById(id), KEY = 'exercise-roi-v1';
  const LEVELS = ['낮음', '보통', '높음'], NAMES = ['A', 'B', 'C'], COLORS = ['#257de0', '#f47230', '#00b894'], GRADE = ['거의 없음', '일부', '주효과'];
  const newItem = id => { const e = DATA.exercises[id]; return { id, week: e.week, min: e.min, travel: e.travel, level: 1, ...DATA.prices[id] }; };
  const fresh = () => ({ sex: 'M', age: 30, h: 173, w: 75, bfOff: 0, dist: 0, month: 12, goal: 'fat', cur: 0, plans: [{ items: [newItem('gym')], diet: 0, att: 80 }] });
  let S = fresh();
  try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.plans && o.plans.length) S = { ...S, ...o }; } catch (e) { /* 저장값이 없거나 깨지면 기본값 */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 불가 환경 */ } };
  const plan = () => S.plans[S.cur];

  // ---- 표시 형식 ----
  const won = v => v >= 10000 ? `${(v / 10000).toLocaleString('ko', { maximumFractionDigits: v < 1e6 ? 1 : 0 })}만원` : `${(Math.round(v / 10) * 10).toLocaleString("ko")}원`;
  const sg = (v, u = 'kg') => { const r = Math.abs(v) < .05 ? 0 : v; return `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r).toFixed(1)}${u}`; };
  const hr = v => `${Math.round(v).toLocaleString('ko')}시간`;
  const span = m => m === 0 ? '지금' : m === 12 ? '1년 뒤' : m === 24 ? '2년 뒤' : `${m}개월 뒤`;
  const day = m => Math.round(m * 365.25 / 12);

  // ---- 계산 ----
  const bfRange = () => {
    const b = Engine.bmi(S.w, S.h), [lo, hi, a, z] = S.sex === 'M' ? [14.5, 26, 5, 50] : [12, 21, 12, 55];   // 비현실적인 제지방량 차단
    const min = Math.min(z - 1, Math.max(a, (1 - hi / b) * 100)), max = Math.max(min + 1, Math.min(z, (1 - lo / b) * 100));
    return [Math.ceil(min * 2) / 2, Math.floor(max * 2) / 2];
  };
  const bf = () => { const [a, z] = bfRange(); return Engine.clamp(Engine.estimateBF(S.sex, S.age, S.h, S.w) + S.bfOff, a, z); };
  const person = () => ({ sex: S.sex, age: S.age, h: S.h, w: S.w, bf: bf() });
  const shape = q => Body.build({ sex: S.sex, h: S.h, f: q.f, l: q.l, dist: S.dist });
  const run = (p, sc = 'mid', diet = DATA.diets[p.diet].kcal, items = p.items, days) => Engine.simulate(person(), items, diet, p.att / 100, sc, days);
  let R;                                       // 현재 계획의 세 시나리오 결과
  const pick = (get, m) => { const d = day(m), v = ['low', 'mid', 'high'].map(k => get(R[k][d])); return { v: v[1], lo: Math.min(...v), hi: Math.max(...v) }; };

  // ---- 입력 칸 ----
  const seg = (el, opts, val, on) => {
    el.innerHTML = opts.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(val)}">${t}</button>`).join('');
    el.onclick = e => { const b = e.target.closest('button'); if (b) on(b.dataset.v); };
  };
  function drawControls() {
    seg($('sex'), [['M', '남성'], ['F', '여성']], S.sex, v => { S.sex = v; S.bfOff = 0; drawControls(); update(); });
    for (const k of ['age', 'h', 'w']) $(k).value = S[k];
    drawBf(); $('dist').value = S.dist;
    const t = S.plans.map((_, i) => [i, '계획 ' + NAMES[i]]); if (S.plans.length < 3) t.push(['add', '+ 비교']);
    seg($('tabs'), t, S.cur, v => {
      if (v === 'add') { S.plans.push({ items: [newItem(S.plans.length === 1 ? 'swim' : 'run')], diet: plan().diet, att: plan().att }); S.cur = S.plans.length - 1; } else S.cur = +v;
      drawControls(); update();
    });
    drawItems();
    $('add').innerHTML = '<option value="">고르기</option>' + Object.entries(DATA.exercises).map(([k, e]) => `<option value="${k}">${e.name}</option>`).join('');
    $('att').value = plan().att;
    seg($('diet'), DATA.diets.map((d, i) => [i, d.name]), plan().diet, v => { plan().diet = +v; drawControls(); update(); });
  }
  function drawBf() { const [a, z] = bfRange(); $('bf').min = a; $('bf').max = z; $('bf').value = bf(); $('bfOut').textContent = `체지방률 ${bf().toFixed(1)}%`; }
  function drawItems() {
    const num = (i, k, t, min, max, step) => `<label>${t}<input type="number" data-i="${i}" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${Math.round(plan().items[i][k] * 100) / 100}"></label>`;
    $('items').innerHTML = plan().items.map((it, i) => {
      const e = DATA.exercises[it.id];
      return `<div class="item"><div class="top"><b>${e.name}</b><button type="button" data-del="${i}" aria-label="${e.name} 빼기">빼기</button></div><p class="hint">${e.note}</p>
<div class="row3">${num(i, 'week', '주 횟수', 1, 7, 1)}${num(i, 'min', '1회 (분)', 5, 300, 5)}<label>강도<select data-i="${i}" data-k="level">${LEVELS.map((l, n) => `<option value="${n}" ${n === it.level ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
<details><summary>비용·이동 시간 고치기</summary><div class="row3 two">${num(i, 'monthly', '월 비용 (원)', 0, 5000000, 1000)}${num(i, 'per', '1회 비용 (원)', 0, 1000000, 1000)}${num(i, 'initial', '처음 드는 돈 (원)', 0, 50000000, 10000)}${num(i, 'travel', '이동·준비 (분)', 0, 300, 5)}</div></details></div>`;
    }).join('') || '<p class="hint">운동을 하나 추가해 보세요.</p>';
    if (S.plans.length > 1) $('items').insertAdjacentHTML('beforeend', `<button type="button" data-drop="1">계획 ${NAMES[S.cur]} 지우기</button>`);
  }

  // ---- 결과 ----
  function lineChart(title, get, fmt) {
    const W = 260, H = 130, l = 34, r = 8, t = 8, b = 20, ms = Array.from({ length: 25 }, (_, i) => i), pts = ms.map(m => pick(get, m));
    let lo = Math.min(...pts.map(p => p.lo)), hi = Math.max(...pts.map(p => p.hi)); const mid = (lo + hi) / 2, half = Math.max((hi - lo) / 2 * 1.1, 1); lo = mid - half; hi = mid + half;
    const x = m => l + (W - l - r) * m / 24, y = v => t + (H - t - b) * (hi - v) / (hi - lo);
    const path = (a, f) => a.map((m, i) => `${i ? 'L' : 'M'}${x(m).toFixed(1)} ${y(f(pts[m])).toFixed(1)}`).join('');
    const step = [.5, 1, 2, 5, 10, 20].find(s => (hi - lo) / s <= 4) || 40, grid = []; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) grid.push(v);
    const now = pick(get, S.month);
    return `<div class="chart"><h3>${title}</h3><p>${fmt(now.v)}</p><svg viewBox="0 0 ${W} ${H}" data-chart="1" role="img" aria-label="${title} 변화 그래프. 자세한 값은 표로 보기">
${grid.map(v => `<line x1="${l}" x2="${W - r}" y1="${y(v)}" y2="${y(v)}" stroke="#e7e7e7"/><text x="${l - 5}" y="${y(v) + 4}" text-anchor="end">${+v.toFixed(1)}</text>`).join('')}
${[0, 6, 12, 24].map(m => `<text x="${x(m)}" y="${H - 5}" text-anchor="${m === 24 ? 'end' : 'middle'}">${m ? m + '개월' : '지금'}</text>`).join('')}
<path d="${path(ms, p => p.hi)}${path(ms.slice().reverse(), p => p.lo).replace('M', 'L')}Z" fill="#257de0" opacity=".13"/>
<path d="${path(ms.slice(0, 13), p => p.v)}" fill="none" stroke="#257de0" stroke-width="2"/><path d="${path(ms.slice(12), p => p.v)}" fill="none" stroke="#257de0" stroke-width="2" stroke-dasharray="4 4"/>
<line x1="${x(S.month)}" x2="${x(S.month)}" y1="${t}" y2="${H - b}" stroke="#8a8a8a"/><circle cx="${x(S.month)}" cy="${y(now.v)}" r="4.5" fill="#257de0" stroke="#fff" stroke-width="2"/></svg></div>`;
  }
  const table = (head, rows) => `<table><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr class="${r.cls || ''}">${r.c.map(c => `<td${c && c.note ? ' class="note"' : ''}>${c && c.note ? c.note : c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

  function message(df, dl, dw) {
    const p = plan(), names = p.items.map(i => DATA.exercises[i.id]), hyper = names.some(e => e.hyper > 0);
    if (S.month === 0) return '아래 막대를 움직여 미래의 몸을 확인해 보세요.';
    if (!p.items.length && !p.diet) return '운동이나 식단을 골라 보세요.';
    if (Engine.bmi(S.w, S.h) < 18.5) return '저체중 범위라 감량은 계산하지 않습니다. 근력 운동과 충분한 식사를 먼저 고려해 보세요.';
    if (hyper && df < -.3 && dl > .3 && dw > -.5) return `체중은 ${sg(dw)}로 거의 그대로지만 <b>지방은 줄고 근육은 늘어납니다.</b> 체중계만 보면 놓치기 쉬운 변화입니다.`;
    if (p.diet && !hyper && dl < -.8) return `빠지는 무게 중 <b>${Math.abs(dl).toFixed(1)}kg은 지방이 아닌 조직</b>으로 추정됩니다. 근력 운동을 더하면 이 손실을 줄일 수 있습니다.`;
    if (!p.diet && Math.abs(df) < 2.5) return '겉모습의 변화는 크지 않습니다. <b>식단을 함께 관리하면 차이가 훨씬 커집니다.</b>' + (names.some(e => e.cardio === 2) ? ' 체력은 체형과 별개로 좋아집니다.' : '');
    return `체지방이 약 ${Math.abs(df).toFixed(1)}kg ${df < 0 ? '줄어드는' : '늘어나는'} 계획입니다. 오래 이어 갈 수 있는지가 가장 중요합니다.`;
  }

  function drawTime() {                          // 시점에만 의존하는 부분
    const m = S.month, a = R.mid[0], q = R.mid[day(m)], now = shape(a), fut = shape(q);
    $('when').textContent = span(m); $('month').value = m; $('month').setAttribute('aria-valuetext', span(m));
    $('ticks').innerHTML = [[0, '지금'], [1, '1개월'], [3, '3개월'], [6, '6개월'], [12, '1년'], [24, '2년']].map(([v, t]) => `<button type="button" data-m="${v}" style="left:${v / 24 * 100}%" aria-pressed="${v === m}">${innerWidth < 560 ? t.replace('개월', '') : t}</button>`).join('');
    $('front').innerHTML = Body.svg('front', fut, now, `${span(m)} 정면 체형`); $('side').innerHTML = Body.svg('side', fut, now, `${span(m)} 측면 체형`);
    $('waist').innerHTML = Body.waistSvg(fut, now); $('waistOut').textContent = m ? `${sg(fut.waist - now.waist, 'cm')}` : `약 ${now.waist.toFixed(0)}cm`;
    $('message').innerHTML = message(q.f - a.f, q.l - a.l, q.w - a.w);
    const c = Engine.cost(plan().items, plan().att / 100, m), F = pick(x => x.f - a.f, m), L = pick(x => x.l - a.l, m), W = pick(x => x.w, m), P = pick(x => x.f / x.w * 100, m);
    const tile = (n, v, s) => `<div class="tile"><span>${n}</span><b>${v}</b><small>${s}</small></div>`;
    $('tiles').innerHTML = tile('체지방량', sg(F.v), `(${sg(F.hi)} ~ ${sg(F.lo)})`) + tile('제지방량(근육 포함)', sg(L.v), `(${sg(L.lo)} ~ ${sg(L.hi)})`) + tile('누적 비용', won(c.total), `월 ${won(c.monthly)}`) + tile('쓴 시간', hr(c.totalHours), `운동만 ${hr(c.hours)}`)
      + tile('체중', `${W.v.toFixed(1)}kg`, `(${W.lo.toFixed(1)} ~ ${W.hi.toFixed(1)})`) + tile('체지방률', `${P.v.toFixed(1)}%`, `(${P.lo.toFixed(1)} ~ ${P.hi.toFixed(1)})`) + tile('BMI', Engine.bmi(W.v, S.h).toFixed(1), `지금 ${Engine.bmi(S.w, S.h).toFixed(1)}`) + tile('실제 1회 비용', c.visits >= 1 ? won(c.total / c.visits) : '-', `출석률 ${plan().att}% 반영`);
    $('charts').innerHTML = lineChart('체중 (kg)', x => x.w, v => v.toFixed(1) + 'kg') + lineChart('체지방률 (%)', x => x.f / x.w * 100, v => v.toFixed(1) + '%') + lineChart('제지방량 (kg)', x => x.l, v => v.toFixed(1) + 'kg');
  }

  function drawPlan() {                          // 계획에만 의존하는 부분
    const p = plan(), a = R.mid[0], ms = [1, 3, 6, 12, 24], d = day(12);
    $('table').innerHTML = table(['기간', '체중', '체지방률', '체지방량', '제지방량', '누적 비용'], [0, ...ms].map(m => { const q = R.mid[day(m)]; return { c: [span(m), q.w.toFixed(1), (q.f / q.w * 100).toFixed(1) + '%', q.f.toFixed(1), q.l.toFixed(1), won(Engine.cost(p.items, p.att / 100, m).total)] }; }));
    const kcal = DATA.diets[p.diet].kcal, delta = r => [r[d].w - a.w, r[d].f - a.f, r[d].l - a.l];
    const ex = delta(run(p, 'mid', 0)), di = delta(run(p, 'mid', kcal, [])), both = delta(R.mid), row = (n, v, cls) => ({ cls, c: [n, ...v.map(x => sg(x))] });
    $('split').innerHTML = table(['1년 뒤', '체중', '체지방', '제지방'], [row('운동만', ex), row('식단만', di), row('함께 할 때 생기는 차이', both.map((v, i) => v - ex[i] - di[i])), row('합계', both, 'sum')])
      + (kcal ? '' : `<p class="hint">지금은 식단을 바꾸지 않는 계획입니다. '보통' 식단을 더하면 1년 뒤 체지방은 ${sg(delta(run(p, 'mid', 350))[1])}로 예상됩니다.</p>`);
    const c = [3, 6, 12].map(m => Engine.cost(p.items, p.att / 100, m)), y = c[2], fat = ['low', 'mid', 'high'].map(k => a.f - run(p, k, 0)[d].f);
    const per = fat[0] >= .5 ? `${won(y.total / fat[1])} (${won(y.total / fat[2])}~${won(y.total / fat[0])})` : '감량 효과가 작아 표시하지 않음';
    const rows = [['월 비용', won(c[0].monthly)], ['처음 드는 돈', won(y.initial)], ['3개월 / 6개월 / 1년', c.map(v => won(v.total)).join(' / ')], ['실제 1회 비용 (1년)', y.visits ? won(y.total / y.visits) : '-'], ['운동 1시간당 비용 (1년)', y.hours ? won(y.total / y.hours) : '-'],
      ['주당 운동 시간 (계획)', y.weekHours.toFixed(1) + '시간'], ['1년 운동 / 이동 포함', `${hr(y.hours)} / ${hr(y.totalHours)}`], ['운동으로 체지방 1kg 줄이는 비용', per], ['투자 100시간당 체지방', y.totalHours ? sg(-fat[1] / y.totalHours * 100) : '-']];
    $('money').innerHTML = `<table><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td><b>${r[1]}</b></td></tr>`).join('')}</tbody></table>`;
  }

  function drawCompare() {
    $('compareBox').hidden = S.plans.length < 2; if (S.plans.length < 2) return;
    const m = S.month || 12, now = shape(R.mid[0]), res = S.plans.map((p, i) => { const r = run(p), a = r[0], q = r[day(m)], c = Engine.cost(p.items, p.att / 100, m); const x = run(p, 'mid', 0)[day(m)]; return { i, p, a, q, c, s: shape(q), ex: x.f - a.f }; });
    const name = r => r.p.items.map(i => `${DATA.exercises[i.id].name} 주${i.week}`).join(' + ') || '운동 없음';
    const head = ['', ...res.map(r => `<span class="dot" style="background:${COLORS[r.i]}"></span>계획 ${NAMES[r.i]}`)], line = (t, f) => ({ c: [t, ...res.map(f)] });
    $('compare').innerHTML = `<p class="hint">${span(m)} 기준. 위의 기간 막대를 움직이면 함께 바뀝니다.</p><div class="cmpBodies">${res.map(r => `<figure>${Body.svg('front', r.s, now, `계획 ${NAMES[r.i]} 체형`)}<figcaption>계획 ${NAMES[r.i]}</figcaption></figure>`).join('')}</div><div class="scroll">` + table(head, [
      line('운동', name), line('식단', r => DATA.diets[r.p.diet].name), line('체중', r => sg(r.q.w - r.a.w)), line('체지방', r => sg(r.q.f - r.a.f)), line('제지방(근육 포함)', r => sg(r.q.l - r.a.l)), line('허리', r => sg(r.s.waist - now.waist, 'cm')),
      line('총비용', r => won(r.c.total)), line('총 투자 시간', r => hr(r.c.totalHours)), line('실제 1회 비용', r => r.c.visits ? won(r.c.total / r.c.visits) : '-'), line('운동 100시간당 체지방(식단 제외)', r => r.c.totalHours ? sg(r.ex / r.c.totalHours * 100) : '-')]) + '</div>';
  }

  const GOALS = { fat: '체지방 줄이기', mus: '근육 늘리기', cardio: '체력', flex: '유연성', money: '돈 대비 감량', time: '시간 대비 감량' };
  function drawRank() {
    seg($('goal'), Object.entries(GOALS), S.goal, v => { S.goal = v; save(); drawRank(); });
    const d = day(12), att = plan().att, rows = Object.keys(DATA.exercises).filter(k => k !== 'etc').map(k => {
      const it = newItem(k), r = Engine.simulate(person(), [it], 0, att / 100, 'mid', d), c = Engine.cost([it], att / 100, 12), e = DATA.exercises[k];
      return { e, it, f: r[d].f - r[0].f, m: r[d].m, c: c.total, t: c.totalHours };
    });
    const by = { fat: r => r.f, mus: r => -r.m, cardio: r => -r.e.cardio, flex: r => -r.e.flex, money: r => r.f > -.5 ? 0 : r.f / r.c, time: r => r.f > -.5 ? 0 : r.f / r.t }[S.goal];
    rows.sort((a, b) => by(a) - by(b) || a.c - b.c);
    $('rank').innerHTML = table(['운동', '체지방', '근육', '1년 비용', '투자 시간', '체력', '유연성', { note: '알아둘 점' }.note], rows.map(r => ({ c: [`<b>${r.e.name}</b> 주${r.it.week}회 ${r.it.min}분`, sg(r.f), r.m > .05 ? sg(r.m) : '-', won(r.c), hr(r.t), GRADE[r.e.cardio], GRADE[r.e.flex], { note: r.e.note }] })));
  }

  function update() {
    R = {}; for (const k of ['low', 'mid', 'high']) R[k] = run(plan(), k);
    const b = Engine.bmi(S.w, S.h);
    $('bodyHint').textContent = b < 15 || b > 45 ? `BMI ${b.toFixed(1)} · 이 범위는 예측이 맞지 않을 수 있습니다. 키와 체중을 확인해 주세요.` : `BMI ${b.toFixed(1)} · ${b < 18.5 ? '저체중' : b < 23 ? '정상' : b < 25 ? '비만 전 단계' : '비만'} 범위. 아래 막대로 내 몸과 가장 비슷하게 맞춰 보세요.`;
    $('attOut').textContent = plan().att + '%';
    $('dietHint').textContent = ['운동 후 더 먹게 되는 경향까지 반영합니다.', '하루 약 200kcal 줄이기. 음료나 간식을 덜 먹는 정도입니다.', '하루 약 350kcal 줄이기. 단백질은 충분히 먹는다고 봅니다.', '하루 약 500kcal 줄이기. 이보다 심한 식단은 권하지 않습니다.'][plan().diet];
    drawTime(); drawPlan(); drawCompare(); drawRank(); save();
  }
  // 한 프레임에 한 번만 다시 그린다. 전체 갱신이 섞이면 전체 갱신이 이긴다
  let queued = null; const later = f => { if (!queued) requestAnimationFrame(() => { const g = queued; queued = null; g(); }); if (queued !== update) queued = f; };
  const setMonth = m => { S.month = Engine.clamp(Math.round(m * 2) / 2, 0, 24); later(() => { drawTime(); drawCompare(); save(); }); };

  // ---- 이벤트 ----
  const LIMIT = { age: [19, 80], h: [140, 210], w: [35, 180] };
  for (const k of ['age', 'h', 'w']) {
    $(k).addEventListener('input', e => { const v = +e.target.value; if (v >= LIMIT[k][0] && v <= LIMIT[k][1]) { S[k] = v; drawBf(); later(update); } });
    $(k).addEventListener('change', e => { S[k] = Engine.clamp(+e.target.value || S[k], ...LIMIT[k]); e.target.value = S[k]; drawBf(); update(); });
  }
  const setBf = v => { S.bfOff = v - Engine.estimateBF(S.sex, S.age, S.h, S.w); drawBf(); later(update); };
  $('bf').addEventListener('input', e => setBf(+e.target.value));
  $('bfIn').addEventListener('change', e => { if (+e.target.value) setBf(+e.target.value); });
  $('dist').addEventListener('input', e => { S.dist = +e.target.value; later(update); });
  $('waistIn').addEventListener('change', e => {     // 허리둘레에 가장 가까운 지방 분포를 찾는다
    const t = +e.target.value; if (!t) { $('waistHint').textContent = ''; return; }
    const p = person(), f = p.w * p.bf / 100, at = d => Body.build({ sex: p.sex, h: p.h, f, l: p.w - f, dist: d }).waist;
    let best = 0; for (let d = -1; d <= 1.001; d += .05) if (Math.abs(at(d) - t) < Math.abs(at(best) - t)) best = d;
    S.dist = Math.round(best * 100) / 100; $('dist').value = S.dist;
    $('waistHint').textContent = Math.abs(at(best) - t) > 2 ? `이 키, 체중, 체지방률로는 허리 ${at(best).toFixed(0)}cm까지 맞출 수 있습니다. 체지방률도 조절해 보세요.` : '허리둘레에 맞춰 지방 위치를 조절했습니다.';
    update();
  });
  $('items').addEventListener('input', e => {
    const { i, k } = e.target.dataset; if (i === undefined) return;
    const v = +e.target.value, lo = +(e.target.min || 0), hi = +(e.target.max || 2);
    if (e.target.value !== '' && v >= lo && v <= hi) { plan().items[i][k] = v; later(update); }
  });
  $('items').addEventListener('change', e => { const { i, k } = e.target.dataset; if (i !== undefined && k !== 'level') e.target.value = plan().items[i][k]; });
  $('items').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.del) plan().items.splice(+b.dataset.del, 1); else if (b.dataset.drop) { S.plans.splice(S.cur, 1); S.cur = 0; } else return;
    drawControls(); update();
  });
  $('add').addEventListener('change', e => { if (e.target.value) { plan().items.push(newItem(e.target.value)); drawControls(); update(); } });
  $('att').addEventListener('input', e => { plan().att = +e.target.value; later(update); });
  $('month').addEventListener('input', e => setMonth(+e.target.value));
  $('ticks').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMonth(+b.dataset.m); });
  let drag = false;
  const toMonth = e => { const s = e.target.closest && e.target.closest('svg[data-chart]') || $('charts').querySelector('svg'), r = s.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 260; setMonth((x - 34) / 218 * 24); };
  $('charts').addEventListener('pointerdown', e => { if (e.target.closest('svg')) { drag = true; toMonth(e); } });
  $('charts').addEventListener('pointermove', e => { if (drag && e.target.closest('svg')) toMonth(e); });
  addEventListener('pointerup', () => { drag = false; }); addEventListener('pointercancel', () => { drag = false; });

  $('asOf').textContent = DATA.asOf;
  drawControls(); update();
})();
