(() => {
  const $ = id => document.getElementById(id), all = (q, r = document) => [...r.querySelectorAll(q)], KEY = 'exercise-roi-v2', ATT = .9, LEVEL = 1.5;   // 조금 열심히 하는 사람 기준: 계획의 90% 출석, 강도는 보통과 높음의 중간
  const TERMS = [[1, '1개월'], [3, '3개월'], [6, '6개월'], [12, '1년'], [24, '2년'], [36, '3년'], [60, '5년']];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PRICED = '2026-12-31b';                  // 기본 가격을 고친 날. 저장된 옛 기본 가격을 새 값으로 바꿀 때 쓴다
  const monthlyFor = (id, week) => { const p = DATA.prices[id]; return p.by ? Math.round(p.monthly * (week / DATA.exercises[id].week) ** p.by / 1000) * 1000 : p.monthly; };
  const perVisit = id => DATA.prices[id].per > 0;   // 1회 단위로 내는 운동(PT). 0원으로 고쳐도 단위는 그대로 둔다
  const newItem = id => { const e = DATA.exercises[id]; return { id, week: e.week, min: e.min, travel: e.travel, level: LEVEL, ...DATA.prices[id] }; };
  const DEF = { M: { h: 173, w: 75 }, F: { h: 161, w: 58 } };
  let S = { sex: null, age: 30, h: 173, w: 75, bfOff: 0, vol: { up: 0, belly: 0, low: 0 }, items: [], diet: 1, term: 12, pen: 0, pens: null };   // pen: 마운자로 목표 용량(mg), pens: 맞을 펜 수(null이면 기간 내내)
  try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY)) }; } catch (e) { /* 저장값이 없거나 깨지면 기본값 */ }
  if (!TERMS.some(t => t[0] === S.term)) S.term = TERMS[0][0];   // 없어진 기간이 저장돼 있으면 가장 짧은 기간으로
  if (!S.dietV) { if (!S.diet) S.diet = 1; S.dietV = 2; }   // 식단 단계를 새로 나누면서 한 번만 기본값을 '조금 덜'로 바꾼다
  if (S.priced !== PRICED) { for (const it of S.items) Object.assign(it, DATA.prices[it.id], { monthly: monthlyFor(it.id, it.week) }); S.priced = PRICED; }
  S.items = S.items.filter(i => DATA.exercises[i.id]).map(i => ({ ...i, min: 60, travel: 0, level: LEVEL }));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장할 수 없는 환경 */ } };
  let log = [], theta = 0;                       // log: 이번에 해 본 계획들

  // ---- 계산과 표시 ----
  const bfRange = () => {                        // 키·몸무게에서 가능한 체지방률 범위
    const b = Engine.bmi(S.w, S.h), [lo, hi, a, z] = S.sex === 'M' ? [14.5, 26, 5, 50] : [12, 21, 12, 55];
    const top = Math.max(hi, b * (1 - Engine.estimateBF(S.sex, S.age, S.h, S.w) / 100) + 2);   // 비만이면 제지방도 많다. 평균보다 높은 체지방률로 밀려 올라가지 않게 한다
    const min = Math.min(z - 1, Math.max(a, (1 - top / b) * 100)), max = Math.max(min + 1, Math.min(z, (1 - lo / b) * 100));
    return [Math.ceil(min * 2) / 2, Math.floor(max * 2) / 2];
  };
  const bf = () => { const [a, z] = bfRange(); return Engine.clamp(Engine.estimateBF(S.sex, S.age, S.h, S.w) + S.bfOff, a, z); };
  const person = () => ({ sex: S.sex, age: S.age, h: S.h, w: S.w, bf: bf() });
  const shape = q => Body.build({ sex: S.sex, h: S.h, f: q.f, l: q.l, vol: S.vol });
  // t일째의 몸: 운동별로 쓰는 부위에 근육이 붙고, 살은 남자는 배부터, 여자는 배가 먼저 빠지되 하체는 천천히 빠진다
  const bodyAt = (res, t, trim) => {
    const q = res[t], a = res[0], mus = {}, built = Math.min(1, Math.max(0, q.m) / (a.l * .05));
    for (const it of S.items) { const e = DATA.exercises[it.id], g = e.hyper > 0 ? built : .4 * (1 - Math.exp(-t / 90)) * Math.min(1, it.week * ATT / 3); for (const [n, v] of Object.entries(DATA.grow[it.id] || {})) mus[n] = Math.min(1, (mus[n] || 0) + v * g); }
    return Body.build({ sex: S.sex, h: S.h, f: q.f, l: q.l, vol: { ...S.vol, mus, trim } });
  };
  // 허리가 줄어드는 양은 지방 1kg에 1cm 안팎(연구 수준)인 단면 계산을 따르고, 그림의 배 두께(trim)를 거기에 맞춘다
  const slim = (res, t) => shape(res[t]).waist - shape(res[0]).waist, trims = new WeakMap();
  const trimEnd = res => {
    if (trims.has(res)) return trims.get(res);
    const z = res.length - 1, want = Avatar.girth(bodyAt(res, 0, 0)) + slim(res, z), off = x => Avatar.girth(bodyAt(res, z, x)) - want; let x0 = 0, y0 = off(0), x1 = Engine.clamp(y0 / -4, -1, .5) || .1, y1 = off(x1);
    for (let i = 0; i < 4 && Math.abs(y1) > .2; i++) { const x = Engine.clamp(x1 - y1 * (x1 - x0) / (y1 - y0 || 1e-6), -2.2, 1); if (x === x1) break; x0 = x1; y0 = y1; x1 = x; y1 = off(x); }
    trims.set(res, x1); return x1;
  };
  const later = (res, t) => { const all = slim(res, res.length - 1); return bodyAt(res, t, trimEnd(res) * (t === res.length - 1 ? 1 : Math.abs(all) < .3 ? t / res.length : Engine.clamp(slim(res, t) / all, 0, 1.3))); };
  const used = items => { const p = {}; for (const it of items) for (const [n, v] of Object.entries(DATA.grow[it.id] || {})) p[n] = Math.max(p[n] || 0, v); return Object.keys(p).length ? p : null; };
  let marking = true;                            // 결과 화면에서 많이 쓴 근육을 색으로 보여줄지
  const partsOf = items => { const p = used(items) || {}; return Object.entries(p).filter(e => e[1] >= .4).sort((x, y) => y[1] - x[1]).slice(0, 4).map(e => DATA.parts[e[0]]); };
  let mine = null, mineKey = '';
  const me = () => { const f = S.w * bf() / 100, key = [S.sex, S.h, f, S.w, ...Object.values(S.vol)].join(); if (key !== mineKey) { mineKey = key; mine = shape({ f, l: S.w - f }); } return mine; };
  const day = m => Math.round(m * 365.25 / 12);
  const comma = v => Math.round(v).toLocaleString('ko') + '원';
  const won = v => v >= 10000 ? (v / 10000).toLocaleString('ko', { maximumFractionDigits: v < 1e6 ? 1 : 0 }) + '만원' : comma(v);
  const sg = (v, u = 'kg') => { const r = Math.abs(v) < .05 ? 0 : v; return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r).toFixed(1) + u; };
  const termName = m => TERMS.find(t => t[0] === m)[1];
  const short = id => DATA.exercises[id].name.replace('(야외)', '');
  const eg = id => DATA.exercises[id].eg ? ` <small class="eg">(${DATA.exercises[id].eg})</small>` : '';
  const planName = () => [...S.items.map(i => `${short(i.id)} 주 ${i.week}회`), S.diet && `식단 ${DATA.diets[S.diet].name.replace('식단 ', '')}`, penOn() && `마운자로 ${S.pen}mg 펜 ${pens()}개`].filter(Boolean).join(', ');
  // 마운자로: 임상 자료가 있는 BMI부터만 계산한다
  const penOk = () => Engine.bmi(S.w, S.h) >= DATA.pen.minBMI, penOn = () => S.pen > 0 && penOk(), penMax = () => Math.max(4, Math.floor(day(S.term) / 28) * 4), pens = () => Math.min(S.pens || 999, penMax());
  const penSpent = (n = pens()) => penOn() ? Engine.penCost(S.pen, n) : 0;

  // ---- 화면 이동 ----
  const FLOW = ['pick', 'body', 'plan', 'play', 'end']; let at = 'pick';
  function show(name) {
    cancelAnimationFrame(raf); clearTimeout(hold); if (at === 'play') theta = 0; at = name; for (const f of FLOW) $('s-' + f).hidden = f !== name;
    $('back').style.visibility = name === 'pick' ? 'hidden' : 'visible'; $('step').textContent = { body: '1 / 2', plan: '2 / 2' }[name] || '';
    $('s-' + name).scrollTop = 0; ({ pick: drawPick, body: drawBody, plan: drawPlan, end: drawEnd }[name] || (() => {}))();
  }
  $('back').onclick = () => show({ body: 'pick', plan: 'body', play: 'plan', end: 'plan' }[at]);

  let raf = 0, hold = 0, dirty = null;
  const paint = f => { if (!dirty) requestAnimationFrame(() => { const g = dirty; dirty = null; g(); }); dirty = f; };
  function spinnable(el, redraw) {               // 좌우로 밀어 돌리기
    let x = null;
    el.addEventListener('pointerdown', e => { x = e.clientX; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { if (x === null) return; theta += (e.clientX - x) * .012; x = e.clientX; $('spinTip').hidden = true; paint(() => redraw(true)); });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { if (x !== null) { x = null; paint(() => redraw()); } });
  }
  function turn(redraw, ms, turns = 1) {         // 한 번만 돌고 멈춘다
    cancelAnimationFrame(raf); if (calm) { theta = 0; redraw(); return; }
    const t0 = performance.now(), step = now => { const t = Math.min(1, (now - t0) / ms), e = 1 - (1 - t) ** 3; theta = Math.PI * 2 * turns * e; if (t < 1) { redraw(true); raf = requestAnimationFrame(step); } else { theta = 0; redraw(); } };
    raf = requestAnimationFrame(step);
  }

  // ---- 1. 캐릭터 고르기 ----
  function drawPick() {
    all('#s-pick [data-sex]').forEach(b => { const sex = b.dataset.sex, d = DEF[sex], f = d.w * Engine.estimateBF(sex, 30, d.h, d.w) / 100; Avatar.draw(b.querySelector('canvas'), Body.build({ sex, h: d.h, f, l: d.w - f }), sex === 'M' ? .35 : -.35); });
  }
  all('#s-pick [data-sex]').forEach(b => { b.onclick = () => {
    if (S.sex !== b.dataset.sex) { S = { ...S, sex: b.dataset.sex, ...DEF[b.dataset.sex], bfOff: 0, vol: { up: 0, belly: 0, low: 0 } }; log = []; }
    save(); show('body'); turn(drawMe, 1100);
  }; });

  // ---- 2. 몸 만들기 ----
  const drawMe = fast => Avatar.draw($('me'), me(), theta, null, { fast: fast === true });
  let rest = 0; const live = () => { paint(() => drawMe(true)); clearTimeout(rest); rest = setTimeout(() => { if (at === 'body') paint(drawMe); }, 160); };   // 움직이는 동안은 가볍게, 멈추면 선명하게
  const UNIT = { h: 'cm', w: 'kg', age: '세' };
  function syncBody() {
    all('.dial').forEach(d => { const k = d.dataset.k; d.querySelector('input').value = S[k]; d.querySelector('b').innerHTML = `${S[k]}<small>${UNIT[k]}</small>`; });
    const [a, z] = bfRange(); $('bf').min = a; $('bf').max = z; $('bf').value = bf(); all('[data-v]').forEach(i => { i.value = S.vol[i.dataset.v]; });
    $('outBf').textContent = `약 ${bf().toFixed(0)}%`; $('bfNote').textContent = S.bfOff ? '직접 맞춘 값' : `같은 체격 한국 ${S.sex === 'M' ? '남성' : '여성'} 평균`; $('outWaist').textContent = `약 ${Avatar.girth(me()).toFixed(0)}cm`;
  }
  function changed() { log = []; cancelAnimationFrame(raf); syncBody(); live(); save(); }
  function tab(t) { all('#bodyTabs button').forEach(b => { const on = b.dataset.t === t; b.setAttribute('aria-pressed', on); }); $('t-size').hidden = t !== 'size'; $('t-shape').hidden = t !== 'shape'; }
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
  const PENC = { 2.5: '#8d9490', 5: '#7a4fa3', 7.5: '#16908a', 10: '#d2467f', 12.5: '#2f6fd0', 15: '#e07a12' };
  const penSvg = mg => `<svg viewBox="0 0 24 104" aria-hidden="true"><path d="M8.500 3h7v9h-7z" fill="${PENC[mg]}"/><rect x="4" y="11" width="16" height="74" rx="4" fill="#fbfbfa" stroke="#aab0ab"/><rect x="4" y="30" width="16" height="24" fill="${PENC[mg]}"/><rect x="9.500" y="60" width="5" height="17" rx="2.500" fill="#dfe6e8" stroke="#aab0ab"/><path d="M5 85h14l-1 15q-.2 2-2 2H8q-1.800 0-2-2z" fill="#c9cecb"/></svg>`;
  let pricing = -1, asked = false;                 // asked: 고를 수 없는 몸무게에서 마운자로 칸을 눌렀는지
  function penBox() {                              // 마운자로 칸을 고르면 운동 카드 아래에 펼쳐진다
    if (!penOk()) return asked || S.pen ? `<p class="hint">마운자로는 이 키와 몸무게(BMI ${(Math.floor(Engine.bmi(S.w, S.h) * 10) / 10).toFixed(1)})에서는 고를 수 없어요. 임상 자료가 있는 BMI ${DATA.pen.minBMI}부터 계산해요.</p>` : '';
    if (!S.pen) return '';
    const b = Engine.bmi(S.w, S.h), n = pens(), step = penMax() > 104 ? 12 : 4, top = Engine.penDose(S.pen, n - 1).mg;
    let h = `<div class="top"><b>마운자로</b><span>펜 ${n}개에 ${won(penSpent())}</span></div><div class="pens">${DATA.pen.doses.map(d => `<button data-mg="${d.mg}" aria-pressed="${S.pen === d.mg}" aria-label="${d.mg}mg 펜">${penSvg(d.mg)}${d.mg}mg</button>`).join('')}</div>`;
    h += `<div class="count"><span>맞을 펜 <small>1개가 1주</small></span><div><button data-n="-${step}" aria-label="펜 ${step}개 줄이기" ${n <= 4 ? 'disabled' : ''}>−</button><b>${n}개</b><button data-n="${step}" aria-label="펜 ${step}개 늘리기" ${n >= penMax() ? 'disabled' : ''}>+</button></div></div>`;
    h += `<p class="hint">${S.pen === 2.5 ? '2.5mg은 원래 처음 4주만 맞는 적응용이에요. 계속 맞을 때의 임상 결과가 없어서 짐작으로 계산해요.' : '2.5mg으로 시작해 4주마다 올려요.'} ${top < S.pen ? `펜 ${n}개로는 ${top}mg까지만 가요.` : ''} ${n < penMax() ? '끊은 뒤에는 다시 찌는 것까지 계산해요.' : ''}</p>`;
    if (b < 30) h += `<p class="hint warn">${b < 27 ? '국내 처방 기준보다 낮은 체중이에요. 재미로만 보세요.' : '고혈압 같은 동반 질환이 있어야 처방받을 수 있는 체중이에요.'} (기준: BMI 30 이상, 동반 질환이 있으면 27 이상)</p>`;
    return `<div class="sel">${h}</div>`;
  }
  function drawPlan() {
    const list = Object.keys(DATA.exercises).filter(k => k !== 'etc');
    $('cards').innerHTML = list.map(k => `<button data-id="${k}" aria-pressed="${S.items.some(i => i.id === k)}">${ICON[k]}${short(k)}${eg(k)}</button>`).join('') + `<button data-id="pen" class="wide" style="grid-column:span ${4 - list.length % 4}" aria-pressed="${penOn()}">${ICON.pen}마운자로</button>`;
    $('pen').innerHTML = penBox();
    $('chosen').innerHTML = S.items.map((it, i) => { const per = perVisit(it.id);
      return `<div class="sel"><div class="top"><b>${short(it.id)}${eg(it.id)}</b><button class="won" data-p="${i}" aria-label="${short(it.id)} 가격 바꾸기">${per ? (it.per ? '1회 ' + won(it.per) : '무료') : it.monthly ? '월 ' + won(it.monthly) : '무료'}</button></div>${pricing === i ? `<form data-f="${i}"><label for="price">${per ? '1회' : '한 달'}</label><input id="price" type="number" inputmode="numeric" min="0" max="5000000" value="${per ? it.per : it.monthly}">원<button>저장</button></form>` : ''}${partsOf([it]).length ? `<p class="parts">${DATA.exercises[it.id].mix ? `웨이트 ${60 - 60 * DATA.exercises[it.id].mix.part}분 + 유산소 ${60 * DATA.exercises[it.id].mix.part}분<br>` : ''}${partsOf([it]).join(' · ')}</p>` : ''}<div class="days">${[1, 2, 3, 4, 5, 6, 7].map(n => `<button data-i="${i}" data-w="${n}" class="${n <= it.week ? 'on' : ''}" aria-label="주 ${n}회" aria-pressed="${n === it.week}"></button>`).join('')}<span>주 ${it.week}회</span></div></div>`; }).join('');
    const chip = (list, val, name) => list.map(([v, t]) => `<button data-${name}="${v}" aria-pressed="${v === val}">${t}</button>`).join('');
    $('diet').innerHTML = chip(DATA.diets.map((d, i) => [i, d.name]), S.diet, 'diet'); $('term').innerHTML = chip(TERMS, S.term, 'term');
    const c = Engine.cost(S.items, ATT, S.term), ok = S.items.length > 0 || penOn(), total = c.total + penSpent();
    $('done').disabled = !ok; $('preview').textContent = ok ? `${termName(S.term)} 동안 ${total ? '약 ' + won(total) : '무료'}` : '운동이나 마운자로를 골라주세요'; save();
  }
  $('cards').onclick = e => { const b = e.target.closest('button'); if (!b) return; const id = b.dataset.id; if (id === 'pen') { asked = !penOk() && !asked; S.pen = penOk() && !S.pen ? 5 : 0; drawPlan(); return; } const n = S.items.findIndex(i => i.id === id); pricing = -1; if (n >= 0) S.items.splice(n, 1); else { if (S.items.length === 3) S.items.shift(); S.items.push(newItem(id)); } drawPlan(); };
  $('chosen').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.w) { const it = S.items[b.dataset.i], w = +b.dataset.w; if (it.monthly === monthlyFor(it.id, it.week)) it.monthly = monthlyFor(it.id, w); it.week = w; drawPlan(); } else if (b.dataset.p) { pricing = pricing === +b.dataset.p ? -1 : +b.dataset.p; drawPlan(); if ($('price')) $('price').focus(); } };
  $('chosen').onsubmit = e => { e.preventDefault(); const it = S.items[e.target.dataset.f], v = Engine.clamp(+$('price').value || 0, 0, 5e6); if (perVisit(it.id)) it.per = v; else it.monthly = v; pricing = -1; drawPlan(); };
  $('diet').onclick = e => { const b = e.target.closest('button'); if (b) { S.diet = +b.dataset.diet; drawPlan(); } };
  $('term').onclick = e => { const b = e.target.closest('button'); if (b) { S.term = +b.dataset.term; drawPlan(); } };
  $('pen').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.mg) S.pen = +b.dataset.mg; else { const n = Engine.clamp(pens() + +b.dataset.n, 4, penMax()); S.pens = n === penMax() ? null : n; } drawPlan(); };

  // ---- 4. 변신 ----
  let R = null;
  const plain = sc => Engine.simulate(person(), S.items, DATA.diets[S.diet].kcal, ATT, sc, day(S.term));
  const run = sc => { const r = plain(sc); return penOn() ? Engine.medicate(r, person(), S.pen, pens(), sc) : r; };
  function finish() {
    const a = R.mid[0], q = R.mid[day(S.term)], c = Engine.cost(S.items, ATT, S.term);
    const row = { name: planName(), term: S.term, f: q.f - a.f, l: q.l - a.l, cost: c.total + penSpent() }; log = log.filter(x => x.name !== row.name || x.term !== row.term || x.cost !== row.cost); log.unshift(row); log.length = Math.min(log.length, 5);
    theta = 0; show('end');
  }
  function play() {
    R = { low: run('low'), mid: run('mid'), high: run('high') }; show('play');
    const res = R.mid, last = day(S.term), start = later(res, 0), keys = Array.from({ length: 13 }, (_, i) => Avatar.coef(later(res, Math.round(last * i / 12)))), c = Engine.cost(S.items, ATT, 1), ms = 5200 + Math.min(36, S.term) * 160, turns = Math.max(2, Math.round(ms / 2300));
    const doing = [...S.items.map(i => i.id), ...(penOn() ? ['pen'] : [])], born = performance.now(), part = Math.min(2400, ms / doing.length);   // 고른 운동을 번갈아 보여준다
    const stick = wk => {
      const list = doing.filter(id => id !== 'pen' || wk < pens()), sec = (performance.now() - born) / 1000, id = list[Math.floor(sec * 1000 / part) % (list.length || 1)];
      $('buddy').hidden = !id; if (!id) return; Stick.draw($('stick'), id, sec); const n = id === 'pen' ? '마운자로' : Stick.label(id, sec) || short(id); if ($('stickName').textContent !== n) $('stickName').textContent = n;
    };
    const frame = t => {
      const d = t * last, i = Math.min(last - 1, d | 0), k = d - i, q = {}; for (const n of ['w', 'f', 'l']) q[n] = res[i][n] + (res[i + 1][n] - res[i][n]) * k;
      const m = t * S.term; theta = Math.PI * 2 * turns * (t < .5 ? 2 * t * t * .5 + t * .5 : 1 - (2 * (1 - t) ** 2 * .5 + (1 - t) * .5));
      const u = Math.min(11.999, t * 12); Avatar.draw($('morph'), Avatar.between(keys[u | 0], keys[(u | 0) + 1], u % 1), theta, start, { fast: t < 1 });
      $('month').textContent = t === 0 ? '시작!' : S.term === 1 ? `${Math.max(1, Math.ceil(t * 30))}일째` : S.term > 24 && m > 12 ? `${Math.ceil(m - 1e-6) / 12 | 0}년${Math.ceil(m - 1e-6) % 12 ? ` ${Math.ceil(m - 1e-6) % 12}개월` : ''}째` : `${Math.max(1, Math.ceil(m - 1e-6))}개월째`; $('trackFill').style.transform = `scaleX(${t})`;
      stick(d / 7);
      const wk = d / 7, n = pens(), shot = Math.min(n, Math.floor(wk) + 1), inj = penOn() ? Engine.penCost(S.pen, Math.min(n, Math.floor(wk))) + (wk < n ? Engine.penDose(S.pen, Math.floor(wk)).box / 4 * (wk % 1) : 0) : 0;
      $('money').classList.toggle('long', c.initial + c.monthly * S.term + penSpent() >= 1e8); $('money').textContent = comma(t === 1 ? c.initial + c.monthly * S.term + penSpent() : Math.round((c.initial * Math.min(1, t * 12) + c.monthly * m + inj) / 10) * 10);
      if (penOn()) { const mg = Engine.penDose(S.pen, shot - 1).mg; $('penNow').innerHTML = wk >= n && t < 1 || wk >= n + 1 ? `<i style="background:#8d9490"></i>마운자로 끊음` : `<i style="background:${PENC[mg]}"></i>마운자로 ${mg}mg, ${shot}번째 펜`; } else $('penNow').textContent = '';
      $('lf').textContent = sg(q.f - res[0].f); $('ll').textContent = sg(q.l - res[0].l); $('lw').textContent = q.w.toFixed(1) + 'kg';
    };
    if (calm) { frame(1); raf = 0; return finish(); }
    let prev = 0, slow = 0; const t0 = performance.now(), step = now => { const t = Math.min(1, Math.max(0, (now - t0) / ms)); if (prev) slow = now - prev > 40 ? slow + 1 : 0; prev = now; if (slow > 5) { Avatar.quality = .6; slow = -999; } frame(t); if (t < 1) raf = requestAnimationFrame(step); else { hold = setTimeout(() => { if (at === 'play') finish(); }, 700); } };
    clearTimeout(hold); raf = requestAnimationFrame(step);
  }
  $('done').onclick = () => { Count.tried(); play(); }; $('again').onclick = play; $('skip').onclick = () => { clearTimeout(hold); finish(); }; $('other').onclick = () => show('plan');

  // ---- 5. 결과 ----
  function endLine(df, dl, dw) {
    const hyper = S.items.some(i => DATA.exercises[i.id].hyper > 0), flex = S.items.every(i => DATA.exercises[i.id].flex === 2);
    const lost = `근육 등도 ${Math.abs(dl).toFixed(1)}kg 줄었어요.`, kept = dl > -.5, share = dl / Math.min(-.1, df + dl);   // share: 빠진 무게 중 근육 등의 비율
    if (Engine.bmi(S.w, S.h) < 18.5) return '마른 편이라 살 빼는 계산은 하지 않았어요. 근력 운동과 충분한 식사가 먼저예요.';
    if (hyper && dw > -.5 && df < -.2) return '몸무게는 비슷해도 지방은 줄고 근육은 늘었어요!';
    if (df < -2 && kept) return '지방 위주로 빠지고 근육은 지켰어요!';
    if (dl < -.5 && df < -.5) return share < .2 ? `대부분 지방이 빠졌지만, ${lost}` : `${lost} ${hyper ? '단백질을 챙기고 조금 천천히 빼면 덜 줄어요.' : '근력 운동을 더하면 덜 줄어요.'}`;
    if (flex && !S.diet) return '겉모습보다 유연성과 자세가 좋아지는 운동이에요.';
    if (!S.diet && Math.abs(df) < 2.5) return '운동만으로는 겉모습이 조금만 변해요. 식단을 더하면 차이가 커져요.';
    return '꾸준히 이어간다면 이만큼 달라져요!';
  }
  // 하나씩만 했을 때의 체지방 1kg당 비용. 고른 운동은 고친 횟수와 가격으로, 나머지는 기본값으로 계산한다
  function drawValue() {
    const d = day(S.term), p = person(), mg = penOn() ? S.pen : 5, n = penOn() ? pens() : penMax(), f0 = p.w * p.bf / 100, l0 = p.w - f0;
    const sim = (items, sc) => Engine.simulate(p, items, 0, ATT, sc, d), rows = Object.keys(DATA.exercises).filter(k => k !== 'etc').map(id => {
      const own = S.items.find(i => i.id === id), it = own || newItem(id), q = sim([it], 'mid')[d], c = Engine.cost([it], ATT, S.term);
      return { name: short(id), sub: `주 ${it.week}회`, own: !!own, flex: DATA.exercises[id].flex === 2, f: q.f - f0, l: q.l - l0, sure: f0 - sim([it], 'low')[d].f, cost: c.total, hours: c.hours };
    });
    if (penOk()) { const go = sc => Engine.medicate(sim([], sc), p, mg, n, sc)[d], q = go('mid'); rows.push({ name: '마운자로', sub: `${mg}mg 펜 ${n}개`, pen: true, own: penOn(), f: q.f - f0, l: q.l - l0, sure: f0 - go('low').f, cost: Engine.penCost(mg, n), hours: 0 }); }
    const ok = r => r.sure >= .5 && !r.flex;       // 유연성 운동과 거의 안 빠지는 것은 1kg당 비용이 뜻이 없다
    const free = rows.filter(r => ok(r) && r.cost <= 0), good = rows.filter(r => ok(r) && r.cost > 0).map(r => ({ ...r, per: r.cost / -r.f })).sort((a, b) => a.per - b.per), weak = rows.filter(r => !ok(r));
    if (!good.length) { $('value').innerHTML = ''; return; }
    // 숫자는 계산값 그대로 두고 표현만 과장한다: 별명, 10만원어치 막대, 치킨 환산(한 마리 2만원)
    const pen = good.find(r => r.pen), ref = good.find(r => r.own && !r.pen) || good.find(r => !r.pen), times = x => x > 100 ? '100' : x < 10 ? x.toFixed(1) : Math.round(x);
    const gram = r => 1e5 / r.per, fat = k => k >= 100 ? '100kg 넘게' : k >= 1 ? k.toFixed(1) + 'kg' : Math.round(k * 1000) + 'g', chicken = v => { const n = Math.round(v / 2e4); return n > 0 ? `치킨 ${n}마리 값` : '치킨 한 마리도 안 되는 값'; };
    const king = good[0], best = (list, f) => list.reduce((a, b) => f(b) > f(a) ? b : a), nick = new Map(), name = (r, t) => nick.set(r, [...(nick.get(r) || []), t]);
    if (good.length > 2) { name(king, '가성비 왕'); name(best(good, r => -r.f), '감량 왕'); const m = best(good, r => r.l); if (m.l > .5) name(m, '근육 왕'); name(good[good.length - 1], '지갑 파괴왕'); }
    const lead = good.length > 1 ? good[1].per / king.per : 0;
    const gift = free.length ? best(free, r => -r.f) : null;   // 돈이 안 드는 운동이 있으면 그것이 1등
    let say = gift ? `<p class="crown">${gift.name}, 공짜라서 1등<strong>0원에 지방 ${fat(-gift.f)}</strong></p>` : `<p class="crown">${king.name}${lead >= 1.5 ? ', 압도적 1등' : good.length > 1 ? ', 간발의 1등' : '만 순위에 남았어요'}<strong>10만원에 지방 ${fat(gram(king))}</strong></p>`;
    if (pen) { const x = ref && pen.per / ref.per, y = ref && pen.f / ref.f; say += `<p class="say">마운자로로 지방 1kg 빼기는 <b>${chicken(pen.per)}</b>. ` + (!ref ? '' : x >= 1.15 ? `${ref.name}보다 ${times(x)}배${x > 100 ? ' 넘게' : ''} 비싸${y >= 1.15 ? `지만, 땀 한 방울 없이 ${times(y)}배 빠져요` : '요'}.` : x > .87 ? `${ref.name}에 드는 돈과 비슷해요.` : `${ref.name}보다 오히려 싸요.`) + '</p>'; }
    if (gift) say += `<p class="say">${free.length > 1 ? `${free.filter(r => r !== gift).map(r => `${r.name}도 무료로 ${sg(r.f)}`).join(', ')}. ` : ''}돈이 드는 것 중에는 <b>${king.name}</b>${/[가-힣]$/.test(king.name) && (king.name.charCodeAt(king.name.length - 1) - 44032) % 28 ? '이' : '가'} 1등이에요.</p>`;
    $('value').innerHTML = `<h2>가성비 <small>${termName(S.term)} 동안 하나만 했다면</small></h2>${say}<p class="hint">막대는 10만원으로 빠지는 지방</p><ol class="rank">${good.map(r => `<li class="${r.pen ? 'pen' : r.own ? 'now' : ''}"><div><b>${r.name}</b> <small>${r.sub}</small>${(nick.get(r) || []).map(t => `<em>${t}</em>`).join('')}<strong>${fat(gram(r))}</strong></div><i style="width:${Math.max(.6, gram(r) / gram(king) * 100).toFixed(1)}%"></i><small>${[`1kg에 ${won(r.per)}`, `총 ${won(r.cost)}에 ${sg(r.f)}`, `근육 등 ${sg(r.l)}`, `땀 ${Math.round(r.hours)}시간`].map(t => `<span>${t}</span>`).join(' · ')}</small></li>`).join('')}</ol><p class="hint">별명과 치킨(한 마리 2만원)은 재미로 붙였고, 숫자는 계산한 추정치 그대로예요. ${penOk() ? '' : `마운자로는 BMI ${DATA.pen.minBMI}부터 비교할 수 있어요. `}식단은 먹던 대로일 때예요.${weak.length ? ` ${weak.map(r => r.name).join(', ')}: 살 빼기가 목적이 아니거나 이 기간에 적게 빠져서 순위에서 뺐어요.` : ''} 체력과 유연성은 이 순위에 들어 있지 않아요.</p>`;
  }
  let A0, Z0; const drawPair = fast => { const o = { fast: fast === true }; Avatar.draw($('before'), A0, theta, null, o); Avatar.draw($('after'), Z0, theta, A0, { ...o, mark: marking ? used(S.items) : null }); };
  $('where').onclick = e => { if (e.target.closest('button')) { marking = !marking; e.target.closest('button').setAttribute('aria-pressed', marking); drawPair(); } };
  function drawEnd() {
    const d = day(S.term), span = k => { const v = [R.low, R.mid, R.high].map(x => x[d][k] - R.mid[0][k]); return [Math.min(...v), Math.max(...v)]; }, a = R.mid[0], q = R.mid[d], A = later(R.mid, 0), Z = later(R.mid, d), c = Engine.cost(S.items, ATT, S.term), t = termName(S.term);
    A0 = A; Z0 = Z; $('endTitle').textContent = `${t} 뒤`; $('afterCap').textContent = t + ' 뒤'; $('endLine').textContent = endLine(q.f - a.f, q.l - a.l, q.w - a.w);
    $('score').innerHTML = [['체지방', sg(q.f - a.f)], ['근육 등', sg(q.l - a.l)], ['허리', sg(Avatar.girth(Z) - Avatar.girth(A), 'cm')], ['몸무게', sg(q.w - a.w)]].map(([n, v]) => `<div>${n}<b>${v}</b></div>`).join('');
    // 비만인데 운동만 골랐다면 식단까지 했을 때를 같은 계산으로 알려준다
    if (Engine.bmi(S.w, S.h) >= 30 && S.items.length && !S.diet && !penOn()) { const x = Engine.simulate(person(), S.items, DATA.diets[2].kcal, ATT, 'mid', d)[d]; $('endLine').innerHTML = `${q.w - a.w > -a.w * .05 ? '운동만으로는 체중이 생각보다 적게 줄어요.' : '운동만으로도 꽤 빠졌어요.'} <b>식단 관리까지 하면 체지방 ${sg(x.f - a.f)}, 몸무게 ${sg(x.w - a.w)}</b>예요.`; }
    const P = partsOf(S.items); $('where').innerHTML = [P.length && `<p><button aria-pressed="${marking}"><i></i>근육을 많이 쓴 곳</button> <b>${P.join(', ')}</b></p>`, q.f < a.f - .3 && `<p>살이 먼저 빠지는 곳 <b>${S.sex === 'M' ? '배, 옆구리' : '배, 허리'}</b> <small>${S.sex === 'M' ? '' : '하체는 천천히'}</small></p>`].filter(Boolean).join('');
    const pay = c.total + penSpent(), split = [S.items.length && penOn() && `운동 ${won(c.total)}, 마운자로 ${won(penSpent())}`, S.items.length && `운동 한 번에 <b>${won(c.total / c.visits)}</b>${S.items.some(i => perVisit(i.id) && i.per) ? '(열 번에 한 번은 빠진다고 봤어요)' : ''}`, S.items.length && `운동 시간 <b>${Math.round(c.hours).toLocaleString('ko')}시간</b>`, !S.items.length && penOn() && `펜 하나에 <b>${won(penSpent() / pens())}</b>`].filter(Boolean);
    $('bill').innerHTML = `<p>${t} 동안 쓴 돈</p><strong${pay >= 1e8 ? ' class="long"' : ''}>${comma(pay)}</strong><p>${split.join(' · ')}</p>`;
    let note = ''; if (penOn()) { const b = plain('mid')[d], end = R.mid[Math.min(d, pens() * 7)]; note = Math.abs(b.w - a.w) < .3 ? '주사가 없었다면 몸무게는 그대로예요.' : `주사가 없었다면 몸무게 변화는 ${sg(b.w - a.w)}예요.`; if (q.w - end.w > .3) note += ` 주사를 끊은 뒤 ${(q.w - end.w).toFixed(1)}kg이 다시 쪘어요.`; }
    $('penNote').textContent = note;
    // 운동과 식단의 몫을 나누고, 사람에 따라 얼마나 다른지 보여준다
    const both = plain('mid')[d], ex = Engine.simulate(person(), S.items, 0, ATT, 'mid', d)[d], parts = [];
    if (S.items.length) parts.push(`운동으로 <b>${sg(ex.f - a.f)}</b>`); if (S.diet) parts.push(`식단으로 <b>${sg(both.f - ex.f)}</b>`); if (penOn()) parts.push(`마운자로로 <b>${sg(q.f - both.f)}</b>`);
    $('split').innerHTML = (parts.length > 1 ? `<p>체지방 ${parts.join(', ')}</p>` : '') + `<p>잘 지키고 잘 빠지는 사람은 체지방 <b>${sg(span('f')[0])}</b>, 자주 빠지면 <b>${sg(span('f')[1])}</b></p>` + (q.stop ? '<p class="stopped">더 빠지면 지나치게 마른 몸이 돼서, 중간에 감량을 멈춘 것으로 계산했어요. 더 약한 계획으로도 비슷한 결과가 나올 수 있어요.</p>' : '') + (q.water > .3 ? `<p>몸무게에는 초반에 빠지는 수분 약 ${q.water.toFixed(1)}kg도 들어 있어요. 원래대로 먹으면 돌아와요.</p>` : '');
    if (S.term > 24) $('split').innerHTML += `<p>${t} 뒤는 비교할 연구가 적어서, 계획을 한 번도 멈추지 않고 지켰을 때의 추정치예요. 나이가 들며 생기는 변화는 넣지 않았어요.</p>`;
    $('log').innerHTML = log.length < 2 ? '' : `<h2>해본 것 비교</h2><table><thead><tr><th>계획</th><th>체지방</th><th>근육 등</th><th>쓴 돈</th></tr></thead><tbody>${log.map((r, i) => `<tr class="${i ? '' : 'now'}"><td>${r.name}<br><small>${termName(r.term)}</small></td><td>${sg(r.f)}</td><td>${sg(r.l)}</td><td>${won(r.cost)}</td></tr>`).join('')}</tbody></table>`;
    drawValue();
    const [f0, f1] = span('f'), [l0, l1] = span('l'); $('range').textContent = `사람마다 달라서, 체지방은 ${sg(f1)}에서 ${sg(f0)} 사이, 근육 등은 ${sg(l0)}에서 ${sg(l1)} 사이로 볼 수 있어요. 위 숫자는 보통으로 지켰을 때예요.`;
    drawPair();
  }
  // 공유: 먼저 사진을 만들어 보여주고, 누르면 휴대폰 공유 창을 연다(누른 바로 그때 열어야 해서 미리 만든다)
  let photo = null;
  const lead = () => { const a = R.mid[0], q = R.mid[day(S.term)], f = q.f - a.f, w = q.w - a.w; return Math.abs(f) >= .05 ? ['체지방', sg(f)] : ['몸무게', sg(w)]; };
  $('share').onclick = async () => {
    const a = R.mid[0], q = R.mid[day(S.term)], t = termName(S.term), pay = Engine.cost(S.items, ATT, S.term).total + penSpent(); photo = null; drawPair();
    const c = Share.card({ title: `${t} 뒤, ${lead().join(' ')}`, plan: planName(), pay: pay ? won(pay) : '0원', term: t, before: $('before'), after: $('after'), stats: [['몸무게', sg(q.w - a.w)], ['근육 등', sg(q.l - a.l)]] });
    $('shareMsg').textContent = ''; $('sendKakao').disabled = $('sendPhoto').disabled = true; $('sheet').showModal(); Share.ready().catch(() => {}); photo = await Share.blob(c); if ($('shot').src) URL.revokeObjectURL($('shot').src); $('shot').src = URL.createObjectURL(photo); $('sendKakao').disabled = $('sendPhoto').disabled = false;
  };
  const told = { again: '준비됐어요. 한 번 더 눌러 주세요.', kakaoFail: '카카오톡에 연결하지 못했어요. 아래 \'사진만 보내기\'로 보내주세요.', saved: '사진을 저장했어요. 카카오톡에서 사진으로 보내주세요.', copied: '글과 주소를 복사했어요. 카카오톡에 붙여넣어 주세요.', fail: '여기서는 바로 보낼 수 없어요. 위 사진을 길게 눌러 저장해 주세요.' };
  const sending = go => async () => { const r = await go(); $('shareMsg').textContent = told[r] || ''; if (!['cancel', 'fail', 'again', 'kakaoFail'].includes(r)) Count.shared(); };
  $('sendKakao').onclick = async () => { const b = $('sendKakao'); b.disabled = true; b.textContent = '사진 올리는 중'; try { await sending(() => Share.kakao(photo, `${termName(S.term)} 뒤, ${lead().join(' ')}`, planName()))(); } finally { b.disabled = false; b.textContent = '카카오톡으로 보내기'; } };
  $('sendPhoto').onclick = sending(() => Share.photo(photo));
  $('sendLink').onclick = sending(() => Share.link(`${planName()}, ${termName(S.term)} 뒤 ${lead().join(' ')}!`));
  $('closeSheet').onclick = () => $('sheet').close(); $('sheet').onclick = e => { if (e.target === $('sheet')) $('sheet').close(); };
  spinnable($('before'), drawPair); spinnable($('after'), drawPair);

  addEventListener('resize', () => paint({ pick: drawPick, body: drawMe, end: drawPair }[at] || (() => {})));
  $('asOf').textContent = DATA.asOf; show('pick');
})();
