// 운동 특성과 가격. 가격만 고칠 때는 PRICES만 바꾸면 된다. 근거는 docs/설계.md 3장.
const DATA = {
  asOf: '2026-12',
  // met: 낮음/보통/높음, active: 실제 운동 비율, hyper: 근성장 계수
  // mix: 한 시간 중 유산소(러닝머신 등)에 쓰는 비율과 강도. 헬스장에서 웨이트만 하지 않는다고 본다(C)
  // cardio·flex: 0 거의 없음, 1 일부, 2 주효과
  exercises: {
    gym:      { name: '헬스',        met: [3.0, 3.5, 6.0], active: 1,    hyper: 1, mix: { part: 1 / 3, met: [4.0, 5.5, 8.0] },   cardio: 1, flex: 0, week: 3, min: 60,  travel: 0, note: '근육을 늘리는 데 가장 유리' },
    pt:       { name: 'PT',          met: [3.0, 3.5, 6.0], active: 1,    hyper: 1, mix: { part: 1 / 4, met: [4.0, 5.5, 8.0] },   cardio: 1, flex: 0, week: 2, min: 60,  travel: 0, note: '자세를 배우고 꾸준히 나가기 좋음. 비용이 큼' },
    crossfit: { name: '크로스핏',    met: [5.0, 7.0, 7.5], active: 0.75,  hyper: 0.7, cardio: 2, flex: 1, week: 3, min: 60,  travel: 0, note: '근력과 체력을 함께. 초보자는 부상 주의' },
    body:     { name: '맨몸운동', eg: '스쿼트, 런지, 버피', met: [2.8, 3.8, 7.5], active: 0.85, hyper: 0.6, cardio: 1, flex: 0, week: 3, min: 60, travel: 0, note: '집에서 무료로. 무게를 늘리기 어려워 근육은 헬스보다 덜 붙음' },
    swim:     { name: '수영',        met: [4.6, 5.8, 8.0], active: 0.8,  hyper: 0,   cardio: 2, flex: 1, week: 3, min: 60,  travel: 0, note: '관절 부담이 적은 전신 유산소' },
    run:      { name: '러닝',        met: [7.5, 8.5, 9.3], active: 1,    hyper: 0,   cardio: 2, flex: 0, week: 3, min: 60,  travel: 0, note: '돈과 시간 대비 감량 효율이 높음. 무릎·날씨 영향' },
    cycle:    { name: '사이클(야외)', met: [4.0, 6.8, 8.0], active: 0.9,  hyper: 0,   cardio: 2, flex: 0, week: 2, min: 60,  travel: 0, note: '자전거 구입비가 큼. 날씨 영향' },
    bike:     { name: '실내 자전거', met: [4.0, 5.8, 6.8], active: 1,    hyper: 0,   cardio: 2, flex: 0, week: 3, min: 60,  travel: 0,  note: '이동 시간 없이 집에서 가능' },
    hike:     { name: '등산',        met: [3.8, 5.3, 6.0], active: 0.85, hyper: 0,   cardio: 2, flex: 0, week: 1, min: 60, travel: 0, note: '자연에서 하는 유산소. 이동 시간은 빼고 계산' },
    walk:     { name: '걷기',        met: [3.5, 3.8, 4.8], active: 1,    hyper: 0,   cardio: 1, flex: 0, week: 5, min: 60,  travel: 0,  note: '거의 무료이고 시작하기 가장 쉬움' },
    pilates:  { name: '필라테스',    met: [1.8, 2.8, 3.5], active: 1,    hyper: 0,   cardio: 0, flex: 2, week: 2, min: 60,  travel: 0, note: '자세와 유연성 목적. 감량 효과는 작음' },
    yoga:     { name: '요가',        met: [2.3, 2.3, 4.0], active: 1,    hyper: 0,   cardio: 0, flex: 2, week: 2, min: 60,  travel: 0, note: '유연성과 이완 목적. 감량 효과는 작음' },
    stretch:  { name: '스트레칭',    met: [2.3, 2.3, 2.3], active: 1,    hyper: 0,   cardio: 0, flex: 2, week: 5, min: 60,  travel: 0,  note: '체형보다 유연성을 위한 보조 운동' },
    badminton:{ name: '배드민턴',    met: [4.5, 5.5, 7.0], active: 0.85,  hyper: 0,   cardio: 2, flex: 1, week: 2, min: 60,  travel: 0, note: '함께 하는 재미. 급격한 방향 전환 주의' },
    tennis:   { name: '테니스',      met: [4.5, 6.0, 8.0], active: 0.85,  hyper: 0,   cardio: 2, flex: 1, week: 2, min: 60,  travel: 0, note: '레슨비와 코트비가 듦' },
    dance:    { name: '유산소 댄스', eg: '에어로빅, 줌바, 셔플댄스', met: [4.8, 6.5, 7.3], active: 0.9, hyper: 0, cardio: 2, flex: 1, week: 3, min: 60, travel: 0, note: '음악에 맞춰 뛰는 유산소. 재미있어서 이어가기 좋음' },
    ballet:   { name: '발레', met: [5.0, 5.0, 6.3], active: 0.75, hyper: 0, cardio: 1, flex: 2, week: 2, min: 60, travel: 0, note: '자세와 유연성, 종아리와 엉덩이 힘. 설명 듣고 쉬는 시간이 있어 감량은 보통' },
    etc:      { name: '기타 운동',   met: [3.0, 5.0, 7.0], active: 1,    hyper: 0,   cardio: 1, flex: 0, week: 2, min: 60,  travel: 0,  note: '강도와 비용을 직접 입력' },
  },
  // 근육이 붙는 부위(0~1). 어떤 근육을 주로 쓰는지에 따른 상대값이고 크기는 가정이다(C)
  parts: { shoulder: '어깨', back: '등', chest: '가슴', arm: '팔', glute: '엉덩이', thigh: '허벅지', calf: '종아리', core: '배' },
  grow: {
    gym: { shoulder: .9, chest: .9, back: .8, arm: .8, thigh: .8, glute: .7 }, pt: { shoulder: .8, back: .9, glute: .9, thigh: .8, chest: .7, arm: .7 },
    crossfit: { thigh: 1, glute: .9, shoulder: .9, back: .7, arm: .5 }, body: { chest: .8, thigh: .8, glute: .7, core: .5, arm: .5, shoulder: .4 }, swim: { back: 1, shoulder: .9, arm: .6, chest: .4 },
    run: { calf: .8, thigh: .6, glute: .5 }, cycle: { thigh: 1, glute: .7, calf: .5 }, bike: { thigh: 1, glute: .6, calf: .4 },
    hike: { glute: .9, thigh: .8, calf: .8 }, walk: { calf: .4, glute: .3 }, pilates: { core: .8, glute: .5 }, yoga: { core: .5, shoulder: .4 }, stretch: {},
    badminton: { calf: .7, thigh: .6, shoulder: .5, arm: .4 }, tennis: { shoulder: .7, arm: .6, thigh: .6, calf: .5 }, dance: { calf: .7, thigh: .7, glute: .6, core: .3 }, ballet: { calf: .8, glute: .6, thigh: .5, core: .5 }, etc: {},
  },
  // 원. initial 초기비, monthly 월정액, per 회당. 헬스·PT는 2022년 1,003곳 조사, 러닝화와 라켓은 2021년 국민생활체육조사, 나머지 강습은 업체 게시 가격(docs/설계.md 3-3).
  // 헬스·크로스핏·필라테스·요가는 3개월 등록을 한 달로 나눈 값. monthly는 기본 주 횟수(week) 기준이고,
  // by가 있으면 횟수에 따라 (횟수/기본 횟수)^by 배로 바뀐다. 없으면 무제한 이용이라 그대로
  prices: {
    gym: { initial: 0, monthly: 73500, per: 0 },        pt: { initial: 0, monthly: 0, per: 60000 },
    crossfit: { initial: 0, monthly: 200000, per: 0 },  swim: { initial: 60000, monthly: 60000, per: 0, by: 1 },
    body: { initial: 0, monthly: 0, per: 0 },
    run: { initial: 150000, monthly: 13000, per: 0 },   cycle: { initial: 700000, monthly: 15000, per: 0 },
    bike: { initial: 250000, monthly: 0, per: 0 },      hike: { initial: 200000, monthly: 20000, per: 0 },
    walk: { initial: 0, monthly: 8000, per: 0 },        pilates: { initial: 0, monthly: 130000, per: 0, by: 1 },
    yoga: { initial: 0, monthly: 140000, per: 0, by: .3 },      stretch: { initial: 20000, monthly: 0, per: 0 },
    badminton: { initial: 260000, monthly: 40000, per: 0 }, tennis: { initial: 260000, monthly: 240000, per: 0, by: .8 },
    dance: { initial: 50000, monthly: 100000, per: 0, by: .5 },
    ballet: { initial: 80000, monthly: 160000, per: 0, by: .6 },
    etc: { initial: 0, monthly: 50000, per: 0 },
  },
  diets: [
    { name: '먹던 대로', kcal: 0 }, { name: '조금 덜', kcal: 250 }, { name: '식단 관리', kcal: 500 }, { name: '빡세게', kcal: 750 },
  ],
  // 마운자로(터제파타이드). loss: 72주 뒤 위약 대비 추가 감량 비율(SURMOUNT-1, 치료 계획 기준: 15.0/19.5/20.9%에서 위약 3.1%를 뺌).
  // life: 임상 참가자 모두가 받은 생활 관리의 몫(위약군 감량). 식단·운동으로 이미 그만큼 빠졌으면 겹쳐 더하지 않는다.
  // 7.5와 12.5mg은 임상 용량 사이를 이은 값이고, 2.5mg은 적응용 시작 용량이라 계속 맞을 때의 값(.06)은 가정이다. box: 펜 4개(4주) 약국 평균가(2026-11-12)
  pen: {
    asOf: '2026년 11월', minBMI: 24, life: .031,
    doses: [
      { mg: 2.5, loss: .06, box: 297000 }, { mg: 5, loss: .119, box: 391000 }, { mg: 7.5, loss: .142, box: 548000 },
      { mg: 10, loss: .164, box: 545000 }, { mg: 12.5, loss: .171, box: 704000 }, { mg: 15, loss: .178, box: 703000 },
    ],
  },
};
