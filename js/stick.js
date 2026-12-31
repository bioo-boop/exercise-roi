// 변신하는 동안 옆에서 운동하는 졸라맨. 100x100 좌표에 선으로 그린다. 옆모습은 오른쪽을 본다
const Stick = (() => {
  const { sin, cos, PI, hypot, max, min, abs } = Math, INK = '#15171a', HOT = '#e8461a', SOFT = '#9aa09b';
  let g;
  const line = (pts, w = 4, c = INK) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); };
  const dot = (x, y, r, c = INK) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); };
  const ring = (x, y, r, w = 3, c = INK) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.stroke(); };
  // 두 마디 팔다리. dir: 아래로 뻗은 다리 기준 1이면 무릎이 앞(오른쪽)으로 굽는다
  const limb = (a, b, l, dir, w, c) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = hypot(dx, dy) || 1, r = min(d, 2 * l - .1), h = Math.sqrt(l * l - r * r / 4), ux = dx / d, uy = dy / d; line([a, [a[0] + ux * r / 2 + uy * h * dir, a[1] + uy * r / 2 - ux * h * dir], [a[0] + ux * r, a[1] + uy * r]], w, c); };
  const ground = (y, move = 0) => { line([[6, y], [94, y]], 1.5, SOFT); if (move) for (let i = 0; i < 4; i++) { const x = 94 - ((move + i * 24) % 92); line([[x, y + 5], [max(6, x - 8), y + 5]], 1.5, SOFT); } };
  const ease = p => (1 - cos(p)) / 2;            // 0→1→0

  function gait(p, reach, lift, hop, armY, lean, o = {}) {
    const y0 = (o.y || 0) - hop * abs(sin(p)), hip = [48, 55 + y0], sh = [48 + lean, 33 + y0];
    for (const k of [1, 0]) { const a = p + k * PI, c = k ? '#6d736f' : INK, fx = 48 - reach * cos(a), base = o.slope ? o.slope(fx) : 91; limb(hip, [fx, base - 2 - lift * max(0, sin(a))], 18.5, 1, 4, c); if (!o.noArm || k) limb(sh, [sh[0] + reach * .75 * cos(a), sh[1] + armY - abs(cos(a)) * 3], 11, -1, 4, c); }
    line([hip, sh], 5); dot(sh[0] + lean * .4 + 1, sh[1] - 12, 7.5); return { hip, sh };
  }
  function bicycle(p, still) {
    const crank = [50, 74], hip = [36, 47], sh = [55, 29], hand = [70, 45];
    if (still) { line([[22, 93], [78, 93]], 3, SOFT); line([[34, 93], [40, 52]], 3, SOFT); line([[64, 93], [70, 46]], 3, SOFT); ring(66, 76, 13, 3, SOFT); for (let i = 0; i < 3; i++) line([[66, 76], [66 + 12 * cos(p + i * 2.09), 76 + 12 * sin(p + i * 2.09)]], 1.5, SOFT); line([[40, 62], crank, [66, 76]], 3, SOFT); }
    else { for (const x of [22, 80]) { ring(x, 77, 15, 2.5, SOFT); for (let i = 0; i < 3; i++) line([[x - 14 * cos(p + i * 1.05), 77 - 14 * sin(p + i * 1.05)], [x + 14 * cos(p + i * 1.05), 77 + 14 * sin(p + i * 1.05)]], 1, SOFT); } line([[22, 77], crank, [70, 52], [38, 54], [22, 77]], 2.5, SOFT); line([[38, 54], crank], 2.5, SOFT); line([[80, 77], [69, 46]], 2.5, SOFT); ground(93, p * 9); }
    line([[30, 50], [42, 50]], 4, SOFT); line([[66, 45], [73, 45]], 4, SOFT);
    for (const k of [1, 0]) { const a = p + k * PI, f = [crank[0] + 8 * cos(a), crank[1] + 8 * sin(a)]; line([crank, f], 2.5, SOFT); limb(hip, f, 18.5, 1, 4, k ? '#6d736f' : INK); }
    line([hip, sh], 5); limb(sh, hand, 11.5, -1); dot(61, 18, 7.5);
  }
  function racket(at, ang, r) { const m = [at[0] + 8 * cos(ang), at[1] + 8 * sin(ang)], c = [at[0] + (8 + r) * cos(ang), at[1] + (8 + r) * sin(ang)]; line([at, m], 2.5); g.save(); g.translate(...c); g.rotate(ang); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, r, r * .75, 0, 0, PI * 2); g.stroke(); g.restore(); }

  // 맨몸운동은 네 동작을 번갈아 한다. s: 그 동작을 시작한 뒤 흐른 시간
  const BURPEE = [[0, [50, 91], [50, 57], [51, 35], [55, 56]], [.18, [46, 91], [38, 73], [58, 64], [64, 90]], [.32, [14, 90], [42, 76], [66, 64], [68, 91]], [.48, [14, 90], [42, 76], [66, 64], [68, 91]], [.62, [46, 91], [38, 73], [58, 64], [64, 90]], [.76, [50, 80], [50, 46], [50, 26], [57, 4]], [.9, [50, 91], [50, 57], [51, 35], [55, 56]], [1, [50, 91], [50, 57], [51, 35], [55, 56]]];
  const HOME = {
    스쿼트(s) { const u = ease(s * 2 * PI / 1.3), hip = [48 - 13 * u, 57 + 16 * u], sh = [49 + 1 * u, 35 + 18 * u]; ground(93); limb(hip, [47, 91], 17.5, 1); line([hip, sh], 5); dot(sh[0] + 3 * u, sh[1] - 12, 7.5); limb(sh, [sh[0] + 7 + 15 * u, sh[1] + 20 - 19 * u], 11.5, -1); },
    런지(s) { const u = ease(s * 2 * PI / 1.3), hip = [46, 60 + 12 * u], sh = [47, 38 + 12 * u]; ground(93); limb(hip, [26, 90], 18.6, 1, 4, '#6d736f'); limb(hip, [66, 91], 18.6, 1); line([hip, sh], 5); dot(48, sh[1] - 12, 7.5); limb(sh, [hip[0] + 4, hip[1] - 2], 13, -1); },
    버피(s) { const c = s / 2.2 % 1, i = max(0, BURPEE.findIndex(k => k[0] > c) - 1), A = BURPEE[i], B = BURPEE[i + 1], u = ease((c - A[0]) / (B[0] - A[0]) * PI), [foot, hip, sh, hand] = [1, 2, 3, 4].map(k => [0, 1].map(j => A[k][j] + (B[k][j] - A[k][j]) * u)), d = hypot(sh[0] - hip[0], sh[1] - hip[1]); ground(93); limb(hip, foot, 17.6, 1); line([hip, sh], 5); limb(sh, hand, 14, -1); dot(sh[0] + (sh[0] - hip[0]) / d * 12.5, sh[1] + (sh[1] - hip[1]) / d * 12.5, 7.5); },
    푸시업(s) { const u = ease(s * 2 * PI / 1.3), foot = [14, 89], sh = [66, 62 + 17 * u], hip = [foot[0] + .58 * (sh[0] - foot[0]), foot[1] + .58 * (sh[1] - foot[1]) - 1]; ground(93); line([foot, hip], 4); line([foot, [17, 92]], 4); line([hip, sh], 5); limb(sh, [68, 91], 15, -1); dot(sh[0] + 12, sh[1] - 5, 7.5); },
  };
  const HOMES = [['스쿼트', 1.3], ['런지', 1.3], ['버피', 2.2], ['푸시업', 1.3]], homeAt = s => { let t = s % 6.1; for (const [n, d] of HOMES) { if (t < d) return [n, t]; t -= d; } return ['스쿼트', 0]; };
  const MOVE = {
    gym(s) { const u = ease(s * 3.4), y = 32 - 20 * u; ground(93); limb([50, 58], [41, 91], 17.5, -1); limb([50, 58], [59, 91], 17.5, 1); line([[50, 58], [50, 37]], 5); dot(50, 25, 7.5); limb([50, 38], [33, y], 13, 1); limb([50, 38], [67, y], 13, -1); line([[10, y], [90, y]], 2.5); for (const x of [14, 20, 80, 86]) line([[x, y - (x % 2 ? 6 : 9)], [x, y + (x % 2 ? 6 : 9)]], 4, HOT); },
    pt(s) { const u = ease(s * 3.2), hip = [60 - 9 * u, 58 + 15 * u], sh = [62 + 3 * u, 37 + 15 * u]; ground(93); limb(hip, [64, 91], 17.5, 1); line([hip, sh], 5); dot(sh[0] + 2, sh[1] - 12, 7.5); limb(sh, [sh[0] + 5 + 14 * u, sh[1] + 19 - 18 * u], 11, -1); const c = SOFT; limb([20, 58], [15, 91], 17, 1, 4, c); limb([20, 58], [25, 91], 17, 1, 4, c); line([[20, 58], [20, 36]], 5, c); dot(21, 24, 7.5, c); limb([20, 38], [36, 40 - 6 * u], 10, -1, 4, c); limb([20, 38], [27, 54], 9, -1, 4, c); },
    crossfit(s) { const u = ease(s * 3.6), hip = [44 - 6 * (1 - u), 60 + 3 * (1 - u)], sh = [46 + 12 * (1 - u), 38 + 6 * (1 - u)], a = 2.15 - 2.25 * u, h = [sh[0] + 21 * cos(a), sh[1] + 21 * sin(a)]; ground(93); limb(hip, [40, 91], 17.5, 1); limb(hip, [48, 91], 17.5, 1); line([hip, sh], 5); dot(sh[0] + 3 + 5 * (1 - u), sh[1] - 11, 7.5); line([sh, h], 4); const k = [h[0] + 7 * cos(a), h[1] + 7 * sin(a)]; ring(h[0] + 2 * cos(a), h[1] + 2 * sin(a), 3.5, 2.5, HOT); dot(...k, 6.5, HOT); },
    body(s) { const [n, t] = homeAt(s); HOME[n](t); },
    swim(s) {                                    // 접영: 두 팔을 함께 앞으로 넘기고, 모은 두 다리로 한 번에 두 번 찬다
      const p = s * 4, up = (1 - sin(p + .35)) / 2, sh = [59, 60 - 12 * up], hip = [37, 57 + 4 * up], k = 5 * sin(p * 2 + .8);
      for (const o of [1, 0]) { const c = o ? '#6d736f' : INK, a = p - o * .22; limb(hip, [15, 60 + k - o * 2.5], 11.6, -.6, 4, c); limb(sh, [sh[0] + 21 * cos(a), sh[1] + (sin(a) < 0 ? 23 : 17) * sin(a)], 12, sin(a) < 0 ? -1 : 1, 4, c); }
      line([hip, [48, (hip[1] + sh[1]) / 2 - 2.5 * up], sh], 5); dot(sh[0] + 11.5, sh[1] - 2 - 3 * up, 7.5);
      const e = (p / 2 / PI) % 1; if (e < .16) for (const [x, y] of [[-5, -9], [2, -13], [9, -8]]) dot(82 + x * (1 + e * 3), 62 + y * (.5 + e * 4), 1.8, '#4f86b8');   // 손이 물에 들어갈 때 튀는 물
      for (const [y, o] of [[62, 0], [72, 8], [82, 3]]) { g.strokeStyle = y === 62 ? '#4f86b8' : '#93b4cf'; g.lineWidth = 2.5; g.beginPath(); for (let x = 4; x <= 96; x += 3) { const v = y + 2.4 * sin((x + o + s * 26) * .28); x === 4 ? g.moveTo(x, v) : g.lineTo(x, v); } g.stroke(); } },
    run(s) { const p = s * 8.5; ground(93, s * 80); gait(p, 17, 17, 4, 11, 5); },
    walk(s) { const p = s * 5; ground(93, s * 34); gait(p, 11, 5, 1, 19, 1); },
    hike(s) { const p = s * 4.4, slope = x => 96 - (x - 8) * .27; line([[4, slope(4)], [96, slope(96)]], 2, SOFT); for (let i = 0; i < 3; i++) { const x = 96 - ((s * 20 + i * 32) % 92); line([[x, slope(x)], [x + 3, slope(x) - 4], [x + 6, slope(x + 6)]], 1.5, SOFT); } const q = gait(p, 11, 8, 1, 14, 5, { slope, y: -6, noArm: 1 }); line([[q.sh[0] - 8, q.sh[1] + 1], [q.sh[0] - 9, q.sh[1] + 15]], 8, HOT); const h = [q.sh[0] + 15, q.sh[1] + 10 + 2 * sin(p)]; limb(q.sh, h, 11, -1); line([[h[0], h[1] - 4], [h[0] + 4 + 3 * cos(p), slope(h[0] + 6)]], 2); },
    cycle(s) { bicycle(s * 6, false); }, bike(s) { bicycle(s * 6.5, true); },
    pilates(s) { const u = ease(s * 2.4), hip = [48, 80], a = PI + .12 + .62 * u, sh = [hip[0] + 23 * cos(a), hip[1] + 23 * sin(a)], b = -.12 - .72 * u, f = [hip[0] + 36 * cos(b), hip[1] + 36 * sin(b)]; line([[6, 88], [94, 88]], 5, HOT); line([hip, sh], 5); line([hip, f], 4); dot(sh[0] - 9 * cos(a - PI) + 1, sh[1] - 9 * sin(a - PI) - 3, 7.5); line([sh, [sh[0] + 21 * cos(b * .8), sh[1] + 21 * sin(b * .8) + 3]], 4); },
    yoga(s) { const u = ease(s * 1.7), sw = sin(s * 1.7) * 1.2, a = -.1 - 1.32 * u, sh = [50 + sw, 38]; line([[22, 93], [78, 93]], 4, HOT); line([[50, 91], [50, 58]], 4); line([[50, 58], [66, 68], [51, 75]], 4); line([[50, 58], sh], 5); dot(50 + sw, 25, 7.5); for (const k of [-1, 1]) limb(sh, [sh[0] + k * max(5, 27 * cos(a)), sh[1] + 31 * sin(a) - 1], 15.8, k); },
    stretch(s) { const u = sin(s * 1.9), sh = [50 + 9 * u, 38 + 2 * abs(u)], k = u > 0 ? 1 : -1; ground(93); line([[40, 91], [50, 58], [60, 91]], 4); line([[50, 58], sh], 5); dot(sh[0] + 4.5 * u, sh[1] - 12, 7.5); limb(sh, [sh[0] + 7 * k * (1 - abs(u)) + 24 * u, sh[1] - 29 + 9 * abs(u)], 15, k); limb(sh, [50 + k * 9, 58], 12, k); },
    badminton(s) { const c = (s * .85) % 1, u = c < .28 ? c / .28 : max(0, 1 - (c - .28) / .72), a = -2.3 + 2.1 * u, sh = [40, 40]; ground(93); limb([38, 60], [29, 91], 17.5, 1); limb([38, 60], [50, 91], 17.5, 1); line([[38, 60], sh], 5); dot(42, 28, 7.5); limb(sh, [27, 50], 10, -1); const h = [sh[0] + 20 * cos(a), sh[1] + 20 * sin(a)]; line([sh, h], 4); racket(h, a, 7); const t = (c - .2 + 1) % 1, x = t < .5 ? 62 + 60 * t : 92 - 60 * (t - .5), y = 20 - 40 * t * (1 - t) + 6; dot(x, y, 3, HOT); line([[x, y], [x + (t < .5 ? -6 : 6), y - 4]], 3, HOT); },
    tennis(s) { const c = (s * .8) % 1, u = c < .3 ? c / .3 : max(0, 1 - (c - .3) / .7), a = 2.5 - 2.7 * u, sh = [38, 40]; ground(93); limb([36, 61], [26, 91], 17.5, 1); limb([36, 61], [49, 91], 17.5, 1); line([[36, 61], sh], 5); dot(40, 28, 7.5); limb(sh, [50, 47 - 6 * u], 10, -1); const h = [sh[0] + 20 * cos(a), sh[1] + 20 * sin(a)]; line([sh, h], 4); racket(h, a, 7.5); const t = (c - .2 + 1) % 1, x = t < .5 ? 64 + 60 * t : 94 - 60 * (t - .5), y = t < .5 ? 42 - 24 * t : 30 + 60 * abs(sin((t - .5) * 2 * PI)) * .6; dot(x, y, 4, '#8fae1b'); },
    ballet(s) {                                  // 무릎을 굽혔다가(플리에) 발끝으로 서며 뒷다리를 든다(아라베스크)
      const c = s / 3 % 1, k = c < .3 ? ease(c / .3 * 2 * PI) : 0, u = c < .3 ? 0 : min(1, 1.6 * ease((c - .3) / .7 * 2 * PI)), hip = [49, 57 + 9 * k - 3 * u], sh = [hip[0] + 1 + 8 * u, hip[1] - 22 + 2 * u];
      ground(93); limb(hip, [44 - 32 * u, 91 - 43 * u], 18.6, u > .3 ? -.3 : 1, 4, '#6d736f'); limb(hip, [51, 91 - 2 * u], 18.6, 1);
      limb(sh, [sh[0] - 13 - 9 * u, sh[1] + 13 - 10 * u], 12, -1, 4, '#6d736f'); line([hip, sh], 5);
      line([[hip[0] - 13, hip[1] + 1 + 3 * u], [hip[0] + 12, hip[1] + 1 - 3 * u]], 5, HOT);
      dot(sh[0] + 1 + u, sh[1] - 12, 7.5); dot(sh[0] - 5, sh[1] - 19, 3); limb(sh, [sh[0] + 14 + 8 * u, sh[1] + 13 - 24 * u], 12.5, -1); },
    dance(s) {                                   // 박자마다 발을 번갈아 차고 팔을 엇갈려 올린다
      const p = s * 6.2, u = sin(p), hop = 4 * abs(cos(p)), hip = [50 - 3 * u, 59 - hop], sh = [50 + 3 * u, 38 - hop]; ground(93);
      for (const k of [-1, 1]) { const v = max(0, u * k), w = max(0, -u * k); limb(hip, [50 + k * (8 + 17 * v), 91 - 11 * v], 18, -k); limb(sh, [sh[0] + k * (15 + 3 * w), sh[1] + 9 - 31 * w], 13, k * (w > .4 ? 1 : -1)); }
      line([hip, sh], 5); dot(sh[0] + 2 * u, sh[1] - 12, 7.5);
      for (const [x, o] of [[14, 0], [86, .5]]) { const t = (s * .7 + o) % 1, y = 40 - 22 * t; g.globalAlpha = 1 - t; dot(x, y, 3.2, HOT); line([[x + 3, y], [x + 3, y - 11], [x + 8, y - 8]], 2, HOT); g.globalAlpha = 1; }
    },
    pen(s) { const c = (s * .55) % 1, u = c < .3 ? ease(c / .3 * PI) : c < .75 ? 1 : 1 - ease((c - .75) / .25 * PI), x = 80 - 19 * u; ground(93); limb([50, 60], [45, 91], 17.5, 1); limb([50, 60], [56, 91], 17.5, 1); line([[50, 60], [50, 37]], 5); dot(51, 25, 7.5); limb([50, 39], [43, 58], 10.5, -1); line([[x - 8, 53], [x + 8, 53]], 7, SOFT); line([[x - 2, 53], [x + 3, 53]], 7, HOT); limb([50, 39], [x + 4, 54], 16, -1); if (c > .35 && c < .75) for (const [dx, dy] of [[-3, -9], [4, -10], [-3, 9]]) line([[54 + dx, 53 + dy], [54 + dx * 1.5, 53 + dy * 1.4]], 2, HOT); },
  };
  // id: 운동 이름(data.js의 키) 또는 'pen'. sec: 흐른 시간(초)
  function draw(canvas, id, sec) {
    const w = canvas.clientWidth, h = canvas.clientHeight, d = min(2, window.devicePixelRatio || 1); if (!w || !h) return;
    if (canvas.width !== Math.round(w * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    g = canvas.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); const k = min(canvas.width, canvas.height) / 100; g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = g.lineJoin = 'round';
    (MOVE[id] || MOVE.walk)(sec);
  }
  // 여러 동작을 하는 운동이면 지금 하는 동작의 이름
  const label = (id, sec) => id === 'body' ? homeAt(sec)[0] : '';
  return { draw, label, ids: Object.keys(MOVE) };
})();
