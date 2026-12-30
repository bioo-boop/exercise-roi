(() => {
  const $ = id => document.getElementById(id), all = (q, r = document) => [...r.querySelectorAll(q)], KEY = 'exercise-roi-v2', ATT = .8;
  const TERMS = [[1, '1개월'], [3, '3개월'], [6, '6개월'], [12, '1년'], [24, '2년']];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const newItem = id => { const e = DATA.exercises[id]; return { id, week: e.week, min: e.min, travel: e.travel, level: 1, ...DATA.prices[id] }; };
  const DEF = { M: { h: 173, w: 75 }, F: { h: 161, w: 58 } };
  let S = { sex: null, age: 30, h: 173, w: 75, bfOff: 0, vol: { up: 0, belly: 0, low: 0 }, items: [], diet: 0, term: 12 };
  try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY)) }; } catch (e) { /* 저장값이 없거나 깨지면 기본값 */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장할 수 없는 환경 */ } };
  let log = [], theta = 0;                       // log: 이번에 해 본 계획들

  // ---- 계산과 표시 ----
  const bfRange = () => {                        // 키·몸무게에서 가능한 체지방률 범위
    const b = Engine.bmi(S.w, S.h), [lo, hi, a, z] = S.sex === 'M' ? [14.5, 26, 5, 50] : [12, 21, 12, 55];
    const min = Math.min(z - 1, Math.max(a, (1 - hi / b) * 100)), max = Math.max(min + 1, Math.min(z, (1 - lo / b) * 100));
    return [Math.ceil(min * 2) / 2, Math.floor(max * 2) / 2];
  };
  const bf = () => { const [a, z] = bfRange(); return Engine.clamp(Engine.estimateBF(S.sex, S.age, S.h, S.w) + S.bfOff, a, z); };
  const person = () => ({ sex: S.sex, age: S.age, h: S.h, w: S.w, bf: bf() });
  const shape = q => Body.build({ sex: S.sex, h: S.h, f: q.f, l: q.l, vol: S.vol });
  const me = () => { const f = S.w * bf() / 100; return shape({ f, l: S.w - f }); };
  const day = m => Math.round(m * 365.25 / 12);
  const comma = v => Math.round(v).toLocaleString('ko') + '원';
  const won = v => v >= 10000 ? (v / 10000).toLocaleString('ko', { maximumFractionDigits: v < 1e6 ? 1 : 0 }) + '만원' : comma(v);
  const sg = (v, u = 'kg') => { const r = Math.abs(v) < .05 ? 0 : v; return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r).toFixed(1) + u; };
  const termName = m => TERMS.find(t => t[0] === m)[1];
  const planName = () => S.items.map(i => `${DATA.exercises[i.id].icon} 주${i.week}`).join(' ') + (S.diet ? ' ' + DATA.diets[S.diet].icon : '');

  // ---- 화면 이동 ----
  const FLOW = ['pick', 'body', 'plan', 'play', 'end']; let at = 'pick';
  function show(name) {
    cancelAnimationFrame(raf); at = name; for (const f of FLOW) $('s-' + f).hidden = f !== name;
    $('back').style.visibility = name === 'pick' ? 'hidden' : 'visible'; $('dots').style.visibility = name === 'play' || name === 'end' ? 'hidden' : 'visible';
    all('#dots i').forEach((d, i) => d.classList.toggle('on', i === FLOW.indexOf(name)));
    $('s-' + name).scrollTop = 0; ({ pick: drawPick, body: drawBody, plan: drawPlan, end: drawEnd }[name] || (() => {}))();
  }
  $('back').onclick = () => show({ body: 'pick', plan: 'body', play: 'plan', end: 'plan' }[at]);

  let raf = 0, dirty = null;
  const paint = f => { if (!dirty) requestAnimationFrame(() => { const g = dirty; dirty = null; g(); }); dirty = f; };
  function spinnable(el, redraw) {               // 좌우로 밀어 돌리기
    let x = null;
    el.addEventListener('pointerdown', e => { x = e.clientX; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { if (x === null) return; theta += (e.clientX - x) * .012; x = e.clientX; $('spinTip').hidden = true; paint(redraw); });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { x = null; });
  }
  function turn(redraw, ms, turns = 1) {         // 한 번만 돌고 멈춘다
    cancelAnimationFrame(raf); if (calm) { theta = 0; redraw(); return; }
    const t0 = performance.now(), step = now => { const t = Math.min(1, (now - t0) / ms), e = 1 - (1 - t) ** 3; theta = Math.PI * 2 * turns * e; redraw(); if (t < 1) raf = requestAnimationFrame(step); else theta = 0; };
    raf = requestAnimationFrame(step);
  }

  // ---- 1. 캐릭터 고르기 ----
  function drawPick() {
    all('#s-pick [data-sex]').forEach(b => { const sex = b.dataset.sex, d = DEF[sex], f = d.w * Engine.estimateBF(sex, 30, d.h, d.w) / 100; Avatar.draw(b.querySelector('canvas'), Body.build({ sex, h: d.h, f, l: d.w - f }), sex === 'M' ? .45 : -.45); });
  }
  all('#s-pick [data-sex]').forEach(b => { b.onclick = () => {
    if (S.sex !== b.dataset.sex) { S = { ...S, sex: b.dataset.sex, ...DEF[b.dataset.sex], bfOff: 0, vol: { up: 0, belly: 0, low: 0 } }; log = []; }
    save(); show('body'); turn(drawMe, 1100);
  }; });

  // ---- 2. 몸 만들기 ----
  const drawMe = () => Avatar.draw($('me'), me(), theta);
  const UNIT = { h: 'cm', w: 'kg', age: '세' };
  function syncBody() {
    all('.dial').forEach(d => { const k = d.dataset.k; d.querySelector('input').value = S[k]; d.querySelector('b').textContent = S[k] + UNIT[k]; });
    const [a, z] = bfRange(); $('bf').min = a; $('bf').max = z; $('bf').value = bf(); all('[data-v]').forEach(i => { i.value = S.vol[i.dataset.v]; });
    $('bfOut').textContent = `체지방률 약 ${bf().toFixed(0)}% · 허리 약 ${me().waist.toFixed(0)}cm`;
  }
  function changed() { log = []; cancelAnimationFrame(raf); syncBody(); paint(drawMe); save(); }
  function tab(t) { all('#bodyTabs button').forEach(b => { const on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); $('t-size').hidden = t !== 'size'; $('t-shape').hidden = t !== 'shape'; }
  function drawBody() { tab('size'); syncBody(); drawMe(); }
  $('bodyTabs').onclick = e => { if (e.target.dataset.t) { tab(e.target.dataset.t); paint(drawMe); } };
  all('.dial').forEach(d => {
    const k = d.dataset.k, i = d.querySelector('input'), set = v => { S[k] = Engine.clamp(v, +i.min, +i.max); if (k !== 'age') S.bfOff = 0; changed(); };
    i.oninput = () => set(+i.value); all('button', d).forEach(b => { b.onclick = () => set(S[k] + +b.dataset.d); });
  });
  $('bf').oninput = e => { S.bfOff = +e.target.value - Engine.estimateBF(S.sex, S.age, S.h, S.w); changed(); };
  all('[data-v]').forEach(i => { i.oninput = () => { S.vol[i.dataset.v] = +i.value; changed(); }; });
  spinnable($('me'), drawMe);
  $('toPlan').onclick = () => show('plan');

  // ---- 3. 운동과 기간 ----
  let pricing = -1;
  function drawPlan() {
    $('cards').innerHTML = Object.entries(DATA.exercises).filter(([k]) => k !== 'etc').map(([k, e]) => `<button data-id="${k}" aria-pressed="${S.items.some(i => i.id === k)}"><i>${e.icon}</i>${e.name.replace('(야외)', '')}</button>`).join('');
    $('chosen').innerHTML = S.items.map((it, i) => { const e = DATA.exercises[it.id], per = it.per > 0;
      return `<div class="sel"><b>${e.icon} ${e.name.replace('(야외)', '')}</b><div class="step"><button data-w="-1" data-i="${i}" aria-label="횟수 줄이기">−</button><span>주 ${it.week}회</span><button data-w="1" data-i="${i}" aria-label="횟수 늘리기">+</button></div><button class="won" data-p="${i}" aria-label="가격 바꾸기">${per ? '회당 ' + won(it.per) : '월 ' + won(it.monthly)}</button>${pricing === i ? `<form data-f="${i}"><label for="price">${per ? '1회' : '한 달'} 가격</label><input id="price" type="number" inputmode="numeric" min="0" max="5000000" value="${per ? it.per : it.monthly}">원 <button>저장</button></form>` : ''}</div>`; }).join('');
    const chip = (list, val, name) => list.map(([v, t]) => `<button data-${name}="${v}" aria-pressed="${v === val}">${t}</button>`).join('');
    $('diet').innerHTML = chip(DATA.diets.map((d, i) => [i, `${d.icon} ${d.name}`]), S.diet, 'diet'); $('term').innerHTML = chip(TERMS, S.term, 'term');
    const c = Engine.cost(S.items, ATT, S.term), ok = S.items.length > 0;
    $('done').disabled = !ok; $('preview').textContent = ok ? `한 달에 약 ${won(c.monthly)}${c.initial ? ` · 처음에 ${won(c.initial)}` : ''}` : '운동을 하나 이상 골라주세요'; save();
  }
  $('cards').onclick = e => { const b = e.target.closest('button'); if (!b) return; const id = b.dataset.id, n = S.items.findIndex(i => i.id === id); pricing = -1; if (n >= 0) S.items.splice(n, 1); else { if (S.items.length === 3) S.items.shift(); S.items.push(newItem(id)); } drawPlan(); };
  $('chosen').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.w) { const it = S.items[b.dataset.i]; it.week = Engine.clamp(it.week + +b.dataset.w, 1, 7); drawPlan(); } else if (b.dataset.p) { pricing = pricing === +b.dataset.p ? -1 : +b.dataset.p; drawPlan(); if ($('price')) $('price').focus(); } };
  $('chosen').onsubmit = e => { e.preventDefault(); const it = S.items[e.target.dataset.f], v = Engine.clamp(+$('price').value || 0, 0, 5e6); if (it.per > 0) it.per = v; else it.monthly = v; pricing = -1; drawPlan(); };
  $('diet').onclick = e => { const b = e.target.closest('button'); if (b) { S.diet = +b.dataset.diet; drawPlan(); } };
  $('term').onclick = e => { const b = e.target.closest('button'); if (b) { S.term = +b.dataset.term; drawPlan(); } };

  // ---- 4. 변신 ----
  let R = null;
  const run = sc => Engine.simulate(person(), S.items, DATA.diets[S.diet].kcal, ATT, sc, day(S.term));
  function finish() {
    const a = R.mid[0], q = R.mid[day(S.term)], c = Engine.cost(S.items, ATT, S.term);
    const row = { name: planName(), term: S.term, f: q.f - a.f, l: q.l - a.l, cost: c.total }; log = log.filter(x => x.name !== row.name || x.term !== row.term || x.cost !== row.cost); log.unshift(row); log.length = Math.min(log.length, 5);
    theta = 0; show('end');
  }
  function play() {
    R = { low: run('low'), mid: run('mid'), high: run('high') }; show('play');
    const res = R.mid, last = day(S.term), start = shape(res[0]), c = Engine.cost(S.items, ATT, 1), ms = 5200 + S.term * 160, turns = Math.max(2, Math.round(ms / 2300)); let coin = 0;
    $('coins').innerHTML = '';
    const frame = t => {
      const d = t * last, i = Math.min(last - 1, d | 0), k = d - i, q = {}; for (const n of ['w', 'f', 'l']) q[n] = res[i][n] + (res[i + 1][n] - res[i][n]) * k;
      const m = t * S.term; theta = Math.PI * 2 * turns * (t < .5 ? 2 * t * t * .5 + t * .5 : 1 - (2 * (1 - t) ** 2 * .5 + (1 - t) * .5));
      Avatar.draw($('morph'), shape(q), theta, start);
      $('month').textContent = t === 0 ? '시작!' : S.term === 1 ? `${Math.max(1, Math.ceil(t * 30))}일째` : `${Math.max(1, Math.ceil(m - 1e-6))}개월째`; $('trackFill').style.transform = `scaleX(${t})`;
      $('money').textContent = comma((c.initial * Math.min(1, t * 12) + c.monthly * m) / 10 | 0 ? Math.round((c.initial * Math.min(1, t * 12) + c.monthly * m) / 10) * 10 : 0);
      $('lf').textContent = sg(q.f - res[0].f); $('ll').textContent = sg(q.l - res[0].l); $('lw').textContent = q.w.toFixed(1) + 'kg';
      const n = Math.floor(t * 14); if (n > coin && c.monthly + c.initial > 0) { coin = n; const s = document.createElement('i'); s.textContent = '💸'; s.style.left = 8 + Math.random() * 78 + '%'; s.onanimationend = () => s.remove(); $('coins').append(s); }
    };
    if (calm) { frame(1); raf = 0; return finish(); }
    const t0 = performance.now(), step = now => { const t = Math.min(1, Math.max(0, (now - t0) / ms)); frame(t); if (t < 1) raf = requestAnimationFrame(step); else { hold = setTimeout(() => { if (at === 'play') finish(); }, 700); } };
    clearTimeout(hold); raf = requestAnimationFrame(step);
  }
  let hold = 0;
  $('done').onclick = play; $('again').onclick = play; $('skip').onclick = () => { clearTimeout(hold); finish(); }; $('other').onclick = () => show('plan');

  // ---- 5. 결과 ----
  function endLine(df, dl, dw) {
    const hyper = S.items.some(i => DATA.exercises[i.id].hyper > 0), flex = S.items.every(i => DATA.exercises[i.id].flex === 2);
    if (Engine.bmi(S.w, S.h) < 18.5) return '마른 편이라 살 빼는 계산은 하지 않았어요. 근력 운동과 충분한 식사가 먼저예요.';
    if (hyper && dw > -.5 && df < -.2) return '몸무게는 비슷해도 지방은 줄고 근육은 늘었어요!';
    if (hyper && df < -2) return '지방 위주로 빠지고 근육은 지켰어요!';
    if (flex && !S.diet) return '겉모습보다 유연성과 자세가 좋아지는 운동이에요.';
    if (!S.diet && Math.abs(df) < 2.5) return '운동만으로는 겉모습이 조금만 변해요. 식단을 더하면 차이가 커져요.';
    if (dl < -1.2) return '근육도 함께 빠졌어요. 근력 운동을 더해보면 어떨까요?';
    return '꾸준히 이어간다면 이만큼 달라져요!';
  }
  const drawPair = () => { const a = shape(R.mid[0]); Avatar.draw($('before'), a, theta); Avatar.draw($('after'), shape(R.mid[day(S.term)]), theta, a); };
  function drawEnd() {
    const d = day(S.term), a = R.mid[0], q = R.mid[d], A = shape(a), Z = shape(q), c = Engine.cost(S.items, ATT, S.term), t = termName(S.term);
    $('endTitle').textContent = `${t} 뒤의 나`; $('afterCap').textContent = t + ' 뒤'; $('endLine').textContent = endLine(q.f - a.f, q.l - a.l, q.w - a.w);
    $('score').innerHTML = [['체지방', sg(q.f - a.f)], ['근육 등', sg(q.l - a.l)], ['허리', sg(Z.waist - A.waist, 'cm')], ['몸무게', sg(q.w - a.w)]].map(([n, v]) => `<div>${n}<b>${v}</b></div>`).join('');
    $('bill').innerHTML = `<p>${t} 동안 쓴 돈</p><strong>${comma(c.total)}</strong><p>실제로 간 날로 나누면 <b>한 번에 ${won(c.total / c.visits)}</b> · 들인 시간 <b>${Math.round(c.totalHours).toLocaleString('ko')}시간</b></p>`;
    $('log').innerHTML = log.length < 2 ? '' : `<h2>해본 것끼리 비교</h2><table><thead><tr><th>계획</th><th>체지방</th><th>근육 등</th><th>쓴 돈</th></tr></thead><tbody>${log.map((r, i) => `<tr class="${i ? '' : 'now'}"><td>${r.name}<br><small>${termName(r.term)}</small></td><td>${sg(r.f)}</td><td>${sg(r.l)}</td><td>${won(r.cost)}</td></tr>`).join('')}</tbody></table>`;
    const lo = R.low[d], hi = R.high[d]; $('range').textContent = `사람마다 달라서, 체지방은 ${sg(lo.f - a.f)}에서 ${sg(hi.f - a.f)} 사이, 근육 등은 ${sg(Math.min(lo.l, hi.l) - a.l)}에서 ${sg(Math.max(lo.l, hi.l) - a.l)} 사이로 볼 수 있어요. 위 숫자는 그 중간값이에요.`;
    drawPair();
  }
  spinnable($('before'), drawPair); spinnable($('after'), drawPair);

  addEventListener('resize', () => paint({ pick: drawPick, body: drawMe, end: drawPair }[at] || (() => {})));
  $('asOf').textContent = DATA.asOf; show('pick');
})();
