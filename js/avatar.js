// 실제 인체 형태(human.js)를 체중·근육에 맞춰 변형하고 WebGL2로 그린다. 라이브러리는 쓰지 않는다.
// 1) 키, 지방, 제지방 → 근육·체중 계수. 몸의 부피가 체중과 맞을 때까지 체중 계수를 찾는다
// 2) 그림자 깊이 → 화면 깊이 → 피부·옷·머리카락 순서로 그린다
const Avatar = (() => {
  const { max, min, abs, sqrt, hypot, cos, sin } = Math, clamp = (x, a, b) => min(b, max(a, x));
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const N = HUMAN.n, bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const unpack = s => { const b = bytes(s), n = N * 3, o = new Float32Array(n); for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) { const q = k * N + i; o[i * 3 + k] = ((b[q] | b[q + n] << 8) << 16 >> 16) / HUMAN.scale; } return o; };
  const REST = unpack(HUMAN.rest), IDX = new Uint16Array(bytes(HUMAN.index).buffer), RG = HUMAN.ranges, cache = {};
  const model = sex => cache[sex] || (cache[sex] = { base: unpack(HUMAN[sex].base), t: Object.fromEntries(Object.entries(HUMAN[sex].t).map(([k, v]) => [k, unpack(v)])) });

  // 볼륨 막대가 움직이는 부위. 표면을 바깥으로 미는 양(기준 좌표)
  const G = (v, w) => Math.exp(-((v / w) ** 2));
  const PUSH = (() => {
    const up = new Float32Array(N), belly = new Float32Array(N), low = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const x = abs(REST[i * 3]), y = REST[i * 3 + 1], z = REST[i * 3 + 2], arm = ss(1.5, 1.9, x) * ss(1.6, 3.4, y);
      up[i] = .17 * max(arm * ss(6, 5.4, y), .8 * G(y - 4.4, 1.1) * ss(.1, .6, x) * ss(5.6, 5.0, y)) * (y > 1.4 ? 1 : 0);
      belly[i] = x < 1.9 ? .30 * G(y - 1.55, 1.05) * (.35 + .65 * ss(-.6, .9, z)) * (1 - ss(1.5, 1.9, x) * ss(2.2, 2.8, y)) : 0;
      low[i] = x < 2.4 ? .20 * (.25 + .75 * G(y + .5, 1.9)) * ss(-4.2, -2.6, y) * ss(1.4, .5, y) * ss(.05, .5, x) : 0;
    }
    return { up, belly, low };
  })();
  // 운동으로 근육이 붙는 부위. 표면을 바깥으로 미는 양
  const GROW = (() => {
    const o = { shoulder: [], back: [], chest: [], arm: [], glute: [], thigh: [], calf: [], core: [] }, add = (k, i, v) => { if (abs(v) > .002) o[k].push([i, v * 1.5]); };
    for (let i = 0; i < N; i++) {
      const x = abs(REST[i * 3]), y = REST[i * 3 + 1], z = REST[i * 3 + 2], leg = ss(2.5, 2.2, x);
      add('shoulder', i, .19 * G(x - 1.65, .5) * G(y - 4.85, .5)); add('arm', i, .12 * ss(1.75, 2.1, x) * ss(2.4, 3.2, y) * ss(5.1, 4.6, y));
      add('back', i, .17 * G(y - 3.8, .9) * ss(.2, .8, x) * ss(1.8, 1.4, x) * ss(.6, 0, z)); add('chest', i, .12 * G(y - 4.25, .5) * ss(.1, .5, x) * ss(1.6, 1.2, x) * ss(.4, .9, z));
      add('glute', i, .20 * G(y + .1, .75) * ss(.2, -.4, z) * ss(.1, .4, x) * leg); add('thigh', i, .14 * G(y + 1.7, 1.2) * leg); add('calf', i, .11 * G(y + 4.8, .9) * ss(.4, -.2, z) * leg);
      add('core', i, -.10 * G(y - 1.7, .9) * ss(-.2, .6, z) * ss(1.7, 1.4, x));
    }
    return o;
  })();

  // 볼살: 광대 아래 볼, 턱선, 턱 밑. 양은 BMI만으로 정한다(사용자가 조절하지 않는다)
  const FACE = (() => {
    const o = [];
    for (let i = 0; i < N; i++) {
      const sx = REST[i * 3], x = abs(sx), y = REST[i * 3 + 1], z = REST[i * 3 + 2]; if (y < 5.4 || y > 7.3 || x > 1.1) continue;
      const cheek = G(x - .60, .30) * G(y - 6.74, .34) * ss(.1, .75, z), jaw = G(x - .60, .32) * G(y - 6.36, .30) * ss(-.3, .5, z), chin = G(x, .50) * G(y - 6.02, .26) * ss(.0, .8, z);
      const side = .17 * cheek + .15 * jaw + .02 * chin, front = .08 * cheek + .03 * jaw + .05 * chin, down = .02 * cheek + .05 * jaw + .12 * chin;
      if (side + front + down > .001) o.push([i * 3, side * Math.sign(sx) * ss(.15, .5, x), -down, front]);
    }
    return o;
  })();
  const puff = o => { const d = (o.f + o.l) / (o.h / 100) ** 2 - 22; return d < 0 ? max(-.35, d * .07) : 1.05 * (1 - Math.exp(-d / 10)); };   // 살이 찔수록 천천히 는다

  // ---- 몸 모양 ----
  function normals(P, out) {
    out.fill(0);
    for (let q = 0; q < IDX.length; q += 3) {
      const a = IDX[q] * 3, b = IDX[q + 1] * 3, c = IDX[q + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      out[a] += nx; out[a + 1] += ny; out[a + 2] += nz; out[b] += nx; out[b + 1] += ny; out[b + 2] += nz; out[c] += nx; out[c + 1] += ny; out[c + 2] += nz;
    }
    for (let i = 0; i < out.length; i += 3) { const l = 1 / (hypot(out[i], out[i + 1], out[i + 2]) || 1); out[i] *= l; out[i + 1] *= l; out[i + 2] *= l; }
  }
  const ARM = []; for (let i = 0; i < N; i++) { const y = REST[i * 3 + 1], e = 1.6 + .9 * ss(2.6, 1.2, y), a = y > -2 ? ss(e, e + .8, abs(REST[i * 3])) : 0; if (a > 0) ARM.push([i * 3, a]); }
  const WIDE = Float32Array.from({ length: N }, (_, i) => ss(6.1, 4.9, REST[i * 3 + 1]) * ss(-7.4, -5.5, REST[i * 3 + 1]));   // 굵기 보정은 머리와 발에는 걸지 않는다
  function morph(sex, m, w, vol, P, Nn, s = 1, c = 0) {      // s: 형태 데이터 범위를 벗어난 몸의 굵기 보정
    const M = model(sex); P.set(M.base);
    const mm = clamp(m, -1, 1.25), tri = v => [max(0, -v), 1 - abs(v), max(0, v)], a = tri(mm), b = tri(w);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const k = a[i] * b[j], T = M.t['' + i + j]; if (!T || abs(k) < 1e-4) continue; for (let q = 0; q < P.length; q++) P[q] += k * T[q]; }
    const up = vol ? vol.up : 0, low = vol ? vol.low : 0, belly = (vol ? vol.belly : 0) + max(0, c - .55) * 2.2 - (vol && vol.trim || 0), mus = vol && vol.mus;   // 비만일수록 배가 앞으로 나온다
    if (up || belly || low) { normals(P, Nn); for (let i = 0; i < N; i++) { const d = up * PUSH.up[i] + belly * PUSH.belly[i] + low * PUSH.low[i]; if (d) for (let k = 0; k < 3; k++) P[i * 3 + k] += d * Nn[i * 3 + k]; } }
    if (mus) { normals(P, Nn); for (const n in mus) for (const [i, a] of GROW[n]) for (let k = 0; k < 3; k++) P[i * 3 + k] += mus[n] * a * Nn[i * 3 + k]; }
    const open = max(0, c - .55) * .34; if (open) for (const [q, a] of ARM) P[q] += Math.sign(REST[q]) * open * a * max(0, 4.9 - P[q + 1]);   // 옆구리에 손이 묻히지 않게 팔을 벌린다
    if (c) for (const [q, x, y, z] of FACE) { P[q] += c * x; P[q + 1] += c * y; P[q + 2] += c * z; }
    if (s !== 1) for (let q = 0; q < P.length; q += 3) { const g = 1 + (s - 1) * WIDE[q / 3]; P[q] *= g; P[q + 2] = (P[q + 2] - .3) * g + .3; }
    return P;
  }
  // 옷은 가까운 살을 따라 움직인다. 옷의 변형 데이터를 그대로 쓰면 살이 찔수록 몸과 어긋나 뚫리고 벌어진다
  const CLOTH = [...new Set(IDX.subarray(RG.cloth[0], RG.cloth[0] + RG.cloth[1]))], K = 6;
  let bind = null;
  function dress(sex, P, Nn) {
    if (!bind) {
      const skin = [...new Set(IDX.subarray(RG.body[0], RG.body[0] + RG.body[1]))].filter(i => REST[i * 3 + 1] > -4.5 && REST[i * 3 + 1] < 6.2 && abs(REST[i * 3]) < 2.8);
      bind = CLOTH.map(c => { const x = REST[c * 3], y = REST[c * 3 + 1], z = REST[c * 3 + 2], b = []; for (const i of skin) { if (REST[i * 3] * x < -.02) continue; const d = (REST[i * 3] - x) ** 2 + (REST[i * 3 + 1] - y) ** 2 + (REST[i * 3 + 2] - z) ** 2; if (b.length < K || d < b[K - 1][0]) { b.push([d, i * 3]); b.sort((p, q) => p[0] - q[0]); if (b.length > K) b.pop(); } } let s = 0; for (const q of b) s += q[0] = 1 / (q[0] + .004); for (const q of b) q[0] /= s; return b; });
    }
    const B = model(sex).base; normals(P, Nn);
    CLOTH.forEach((c, j) => { const b = bind[j], o = c * 3, d = [0, 0, 0], a = [0, 0, 0], n = [0, 0, 0]; for (const [w, i] of b) for (let k = 0; k < 3; k++) { d[k] += w * (P[i + k] - B[i + k]); a[k] += w * P[i + k]; n[k] += w * Nn[i + k]; }
      for (let k = 0; k < 3; k++) P[o + k] = B[o + k] + d[k];
      const gap = (P[o] - a[0]) * n[0] + (P[o + 1] - a[1]) * n[1] + (P[o + 2] - a[2]) * n[2]; if (gap < .02) for (let k = 0; k < 3; k++) P[o + k] += (.02 - gap) * n[k]; });
  }
  const nBody = RG.body[0] + RG.body[1];
  function measure(P) {                          // 키를 1로 봤을 때의 부피
    let v = 0, lo = 9, hi = -9; for (let i = 1; i < 13380 * 3; i += 3) { if (P[i] < lo) lo = P[i]; if (P[i] > hi) hi = P[i]; }
    for (let q = RG.body[0]; q < nBody; q += 3) { const a = IDX[q] * 3, b = IDX[q + 1] * 3, c = IDX[q + 2] * 3; v += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) + P[a + 1] * (P[b + 2] * P[c] - P[b] * P[c + 2]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]); }
    return { lo, h: hi - lo, v: abs(v) / 6 / (hi - lo) ** 3 };
  }
  const tmpP = new Float32Array(N * 3), tmpN = new Float32Array(N * 3), FFMI = { M: 19, F: 15.5 };
  // 살이 찌면 제지방도 함께 늘어나므로 그만큼은 근육으로 보지 않고, 지방이 많을수록 근육 윤곽을 흐리게 한다
  const muscle = o => { const h2 = (o.h / 100) ** 2, d = o.f / h2 - (o.sex === 'M' ? 4.5 : 6.5); return (o.l / h2 - FFMI[o.sex] - .35 * max(0, d)) / 5.5 - clamp(d / 8.5, -.25, 1.35); };
  // 부피가 맞는 체중 계수를 할선법으로 찾는다
  function solve(o) {
    const H = o.h / 100, want = (o.f / 900 + o.l / 1100) / H ** 3, m = muscle(o), c = puff(o), at = w => measure(morph(o.sex, m, w, o.vol, tmpP, tmpN, 1, c)).v - want;
    let w0 = 0, f0 = at(0), w1 = f0 < 0 ? .6 : -.6, f1 = at(w1);
    for (let k = 0; k < 6 && abs(f1) > want * .0015; k++) { const w2 = clamp(w1 - f1 * (w1 - w0) / (f1 - f0 || 1e-9), -1.7, 2.1); w0 = w1; f0 = f1; w1 = w2; f1 = at(w1); }
    let s = 1, v = f1; for (let k = 0; k < 4 && abs(v) > want * .002; k++) { s *= sqrt(want / (v + want)); v = measure(morph(o.sex, m, w1, o.vol, tmpP, tmpN, s, c)).v - want; }
    return { sex: o.sex, m, w: w1, s, c, vol: o.vol, err: v / want };
  }
  const shapes = new WeakMap(), coef = B => { let c = B.k || shapes.get(B); if (!c) shapes.set(B, c = solve(B.o)); return c; };
  // 두 몸 사이의 중간 몸(애니메이션용: 부피 계산을 되풀이하지 않는다)
  const mixVol = (a, b, t) => { if (!a || !b) return a; const mus = {}, A = a.mus || {}, B = b.mus || {}; for (const n of Object.keys({ ...A, ...B })) mus[n] = (A[n] || 0) + ((B[n] || 0) - (A[n] || 0)) * t; return { ...a, trim: (a.trim || 0) + ((b.trim || 0) - (a.trim || 0)) * t, mus }; };
  const between = (a, b, t) => ({ k: { sex: a.sex, m: a.m + (b.m - a.m) * t, w: a.w + (b.w - a.w) * t, s: a.s + (b.s - a.s) * t, c: a.c + (b.c - a.c) * t, vol: mixVol(a.vol, b.vol, t) } });

  // ---- 셰이더 ----
  const COMMON = `#version 300 es
precision highp float; precision highp int;`;
  const CLOTHFN = `// 옷 경계까지의 거리(+면 옷 안)
float cloth(vec3 r){ float x=abs(r.x);
  float shorts=min(.98+.05*x*x-r.y, r.y-(male>.5?-2.75:-2.35)-.2*(1.-x)); if(x>2.6) shorts=-1.;
  if(male>.5) return shorts;
  float base=mix(4.75,4.2,smoothstep(0.,.5,r.z)), up=r.y-base, inner=up>0.? x-min(.84,.1+sqrt(up/1.45)) : length(vec2(up,max(0.,x-.1))); float arm=1.62-.30*smoothstep(3.6,5.0,r.y)-x;
  return max(shorts,min(min(inner,r.y-2.72),arm)); }
`;
  const VS = COMMON + `
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 r; layout(location=3) in float mk;
uniform mat4 VP, LP; uniform vec4 fit; uniform vec2 rot; uniform float male; uniform int kind, shells; uniform vec3 tail;
out vec3 R, W, Nw; out vec4 L; out float sh, Mk;
${CLOTHFN}void main(){
  Mk=mk;
  R=r; vec3 q=p, m=n; sh=0.; if(kind==5) q+=tail;
  if(kind==0&&r.y>-3.&&r.y<4.9) q-=m*.09*smoothstep(.06,.30,cloth(r));   // 옷 속의 살은 살짝 안으로 넣어 뚫고 나오지 않게 한다
  if(kind==1){ float loose=male>.5&&r.y<1.2?mix(.03,.13,smoothstep(.6,-2.7,r.y)):.035; q+=m*loose; }
  if(kind==4){ sh=float(gl_InstanceID)/float(shells-1); float back=smoothstep(.9,-.4,r.z), top=smoothstep(7.6,8.35,r.y);
    float len=male>.5?mix(.05,.24,top):mix(.05,.11,top); vec3 comb=male>.5?vec3(.25*top*sign(r.x+.28)*smoothstep(0.,.25,abs(r.x+.28)),-.35*(1.-top),.30*top):vec3(0.,-.1,-.45);
    q+=m*vec3(male>.5?.55:1.,1.,1.)*len*sh+comb*sh*sh*len*2.; }
  q=(q-vec3(0.,fit.x,fit.z))*fit.y; q.xz=vec2(q.x*rot.x+q.z*rot.y,-q.x*rot.y+q.z*rot.x); m.xz=vec2(m.x*rot.x+m.z*rot.y,-m.x*rot.y+m.z*rot.x);
  W=q; Nw=m; L=LP*vec4(q,1.); gl_Position=VP*vec4(q,1.);
}`;
  const MASK = `
in vec3 R, W, Nw; in vec4 L; in float sh; uniform int kind; uniform float male;
float sq(float x){return x*x;}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
${CLOTHFN}// 옷에 가려 그리지 않아도 되는 살
bool under(vec3 r){ return cloth(r)>(r.y>1.6?.5:.12)&&r.y<4.9; }
float scalp(vec3 r){ float x=abs(r.x); if(r.y<6.) return -1.;
  float line=male>.5? 7.93-.36*smoothstep(.38,.70,x) : 7.96-.50*smoothstep(.12,.72,x);
  float face=r.y-line; float side=min(.80-r.z, r.y-(male>.5?6.95:6.72)-.22*smoothstep(-.1,.7,r.z)); float ear=length(vec2((r.y-7.10)/1.28,r.z-.46))-.27; if(x>.62) side=min(side,ear); return max(face,side); }
float wob(vec3 r){return .035*noise(r*vec3(22.,22.,22.))+.02*noise(r*60.)-.03;}`;
  const FD = COMMON + MASK + `
void main(){ if(kind==1&&cloth(R)<0.) discard; if(kind==0&&under(R)) discard; if(kind==4&&(scalp(R)<0.||sh>.35)) discard; }`;
  const FS = COMMON + MASK + `
uniform sampler2D shadow, depth; uniform vec2 px; uniform vec3 eye; uniform float near, far, focal; uniform vec4 flatC; uniform vec2 eyeC; in float Mk; out vec4 o;
float lin(float d){return near*far/(far-d*(far-near));}
float shade(){ vec3 q=L.xyz/L.w*.5+.5; float s=0.; float b=.0016+.0028*(1.-max(0.,dot(normalize(Nw),normalize(vec3(-.52,.62,.62))))); float a=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
 for(int i=0;i<14;i++){ float r=sqrt((float(i)+.5)/14.)*.0085, t=float(i)*2.399+a; vec2 u=q.xy+r*vec2(cos(t),sin(t)); s+=step(q.z-b,texture(shadow,u).r);} return s/14.; }
float ao(){ float z=lin(gl_FragCoord.z), s=0., rad=.045*focal/z; float a=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
 for(int i=0;i<14;i++){ float r=sqrt((float(i)+.5)/14.)*rad, t=float(i)*2.399+a; vec2 u=(gl_FragCoord.xy+r*vec2(cos(t),sin(t)))*px; float d=z-lin(texture(depth,u).r); s+=smoothstep(.002,.016,d)*(1.-smoothstep(.05,.12,d)); } return 1.-.72*s/14.; }
vec3 bump(vec3 n,float h,float k){ vec3 dx=dFdx(W),dy=dFdy(W); vec3 a=cross(dy,n),b=cross(n,dx); float d=dot(dx,a); vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b); return normalize(abs(d)*n-k*g); }
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d);}
void main(){
  if(kind==1&&cloth(R)<0.) discard; if(kind==0&&under(R)) discard;
  if(flatC.a>0.){ o=vec4(flatC.rgb*flatC.a,flatC.a); return; }
  vec3 n=normalize(Nw), v=normalize(eye-W), l=normalize(vec3(-.52,.62,.62)); if(dot(n,v)<0.&&kind!=0) n=-n;
  float x=abs(R.x); vec3 c; float rough=.48, spec=.032, sss=1.; float H=0.,HK=0.;
  vec3 hair=male>.5?vec3(.022,.017,.015):vec3(.034,.022,.017);
  if(kind==0){
    c=male>.5?vec3(.52,.315,.215):vec3(.62,.405,.300);
    float n1=noise(R*1.7),n2=noise(R*7.),n3=noise(R*42.);
    c*=1.+.10*(n1-.5)+.07*(n2-.5)+.03*(n3-.5); c=mix(c,c*vec3(1.06,.86,.82),.5*smoothstep(.45,.8,n2)*.6);
    H=noise(R*55.)*.5+noise(R*120.)*.5; HK=.00016;
    if(R.y>6.){ // 얼굴
      vec2 e=vec2(x-eyeC.x,R.y-eyeC.y);
      c=mix(c,c*vec3(1.10,.80,.76),.55*exp(-sq((x-.52)/.22)-sq((R.y-6.92)/.18))*step(.6,R.z));
      c=mix(c,c*vec3(1.05,.82,.78),.5*exp(-sq(x/.16)-sq((R.y-6.93)/.12))*step(1.3,R.z));
      c*=1.-.22*exp(-sq(e.x/.26)-sq((e.y-.02)/.12))*step(.7,R.z);
      float lx=x/.325, up=.118*(1.-lx*lx)*(1.-.22*exp(-sq(x/.06))), dn=.122*(1.-lx*lx), ly=R.y-6.604-.02*lx*lx; float lip=step(.9,R.z)*step(lx,1.)*smoothstep(-.018,.018,ly>0.?up-ly:dn+ly);
      c=mix(c,male>.5?vec3(.50,.235,.19):vec3(.62,.225,.205),lip*(male>.5?.42:.62)); rough=mix(rough,.34,lip); c*=1.-.35*step(.9,R.z)*step(lx,1.)*exp(-sq(ly/.012));
      float bx=(x-eyeC.x-.03)/.27, by=eyeC.y+.245+.045*(1.-bx*bx)-.03*bx, th=(male>.5?.052:.036)*(1.-.55*smoothstep(.1,1.,bx)); float st=noise(vec3(R.x*150.+R.y*90.*sign(R.x),R.y*50.,1.));
      float brow=step(.7,R.z)*smoothstep(1.02,.86,abs(bx))*smoothstep(th,th*.35,abs(R.y-by))*(.62+.45*st); c=mix(c,hair*1.8,clamp(brow,0.,1.)*(male>.5?.88:.74));
      if(male>.5){ float bd=smoothstep(6.95,6.6,R.y)*smoothstep(6.0,6.2,R.y)*step(.1,R.z)*(1.-lip); c=mix(c,c*vec3(.80,.82,.86),bd*(.30+.3*noise(R*90.))); }
      float s=scalp(R)+wob(R)*1.5; c=mix(c,hair*2.,smoothstep(-.05,.05,s));
    } else {
      if(male>.5){ float nd=length(vec2(x-.98,R.y-3.62)); c=mix(c,vec3(.40,.21,.16),.75*smoothstep(.135,.085,nd)*step(.5,R.z)); }
      float hand=smoothstep(3.75,4.2,x)*step(R.y,3.); c=mix(c,c*vec3(1.05,.86,.82),.6*hand); c=mix(c,c*vec3(1.05,.86,.82),.6*smoothstep(-7.1,-7.7,R.y)); c=mix(c,c*vec3(1.04,.88,.84),.6*exp(-sq((R.y+3.75)/.35))*step(.2,R.z));
    }
  } else if(kind==1){
    float d=cloth(R); bool top=R.y>1.6; c=male>.5?vec3(.030,.034,.042):vec3(.030,.033,.043); sss=0.; rough=.72; spec=.022;
    float seam=max(exp(-sq((d-.10)/.012)),(top?0.:exp(-sq((.98+.05*x*x-R.y-.36)/.012)))); c*=1.-.45*seam; c*=.92+.16*noise(R*vec3(60.,14.,60.));
    H=noise(R*vec3(3.,1.3,3.)+3.)*(male>.5?1.:.35)+.05*noise(R*90.); HK=male>.5?.010:.004;
  } else if(kind==2){
    vec2 e=vec2(x-eyeC.x,R.y-eyeC.y); float d=length(e); float f=smoothstep(.066,.056,d); c=mix(vec3(.74,.70,.67),vec3(.050,.024,.014)*(.6+.8*noise(vec3(atan(e.y,e.x)*5.,d*30.,2.))),f); c=mix(c,vec3(.006),smoothstep(.030,.025,d)); c*=1.-.55*smoothstep(.0,.13,e.y); rough=.10; spec=.05; sss=0.;
  } else if(kind==3){ c=hair*.6; sss=0.; rough=.6; if(R.y<eyeC.y-.005) discard;
  } else if(kind==5){
    float u=R.x*70., st=noise(vec3(u+R.y*2.,R.y*2.2,3.)), s2=noise(vec3(u*2.6,R.y*3.,7.)); c=hair*(.55+.9*st)*(.8+.4*s2); sss=0.; rough=.7; spec=.02; if(R.y>.80&&s2>1.35-.9*(R.y-.80)/.2) discard;
    float th=dot(normalize(vec3(0.,-1.,-.15)+n*(.3*(st-.5))),normalize(l+v)); c+=vec3(.05,.04,.035)*pow(sqrt(max(0.,1.-th*th)),40.)*(.3+st)*max(0.,dot(n,l)+.3); if(R.y<.045) c=vec3(.012); H=st; HK=.0012;
  } else {
    float s=scalp(R)+wob(R); vec3 q=R-vec3(0.,7.35,.35); vec3 u=normalize(q); float az=atan(u.x,u.z), el=acos(clamp(u.y,-1.,1.));
    vec2 g=male>.5?vec2(u.x*64.,u.z*44.+u.y*50.):vec2(az*60.,el*7.); vec2 id=floor(g*2.2); float hs=fract(sin(dot(id,vec2(12.99,78.23)))*43758.5); float edge=smoothstep(0.,male>.5?.28:.16,s);
    if(s<0.||sh>hs*edge*(male>.5?1.:1.15)+.02) discard;
    float str=fract(sin(id.x*91.7+floor(id.y*.3)*3.1)*4758.5); c=hair*(.55+.75*sh)*(.75+.6*str); sss=0.; rough=.7; spec=.02; vec3 t=male>.5?vec3(.25,.35,.9):normalize(vec3(u.x*.3,-.5,-.9));
    float ao1=.45+.55*sh; vec3 hv=normalize(l+v); float th=dot(normalize(t+n*(.25*(str-.5))),hv); float an=pow(sqrt(max(0.,1.-th*th)),46.); c*=ao1; c+=vec3(.055,.045,.040)*an*(.4+str)*max(0.,dot(n,l)+.3);
  }
  if(kind<2&&Mk>0.) c=mix(c,vec3(.62,.05,.06),(kind==0?.62:.42)*smoothstep(.12,.8,Mk));   // 많이 쓴 근육 표시
  if(HK>0.) n=bump(n,H,HK);
  float S=shade(), A=ao(), nl=dot(n,l), nv=max(.02,dot(n,v)); vec3 h=normalize(l+v);
  vec3 wrap=mix(vec3(0.),vec3(.34,.14,.09),sss); vec3 dif=max(vec3(0.),(nl+wrap)/(1.+wrap)); vec3 vis=mix(vec3(S),pow(vec3(S)+1e-3,vec3(.55,.85,1.)),sss); vis=mix(vis,vec3(1.),0.);
  vec3 amb=mix(vec3(.30,.25,.22),vec3(.50,.52,.56),n.y*.5+.5); vec3 aoC=mix(vec3(A),pow(vec3(A),vec3(.72,1.,1.08)),sss);
  float fl=max(0.,dot(n,normalize(vec3(.85,.15,.5)))); vec3 li=vec3(1.42,1.35,1.27)*dif*vis+amb*aoC*.62+vec3(.22,.23,.26)*fl*aoC;
  float fr=spec+(1.-spec)*pow(1.-max(0.,dot(h,v)),5.); float sp=ggx(max(0.,dot(n,h)),rough*rough)*fr*max(0.,nl)*.5*S/(nv+.35);
  float rim=pow(1.-nv,3.5)*(.10+.22*max(0.,dot(n,normalize(vec3(.7,.35,-.6)))))*A;
  vec3 col=c*li+vec3(sp)*1.7+rim*vec3(.9,.95,1.)*.55; if(kind==2) col+=vec3(.75)*smoothstep(.985,.995,dot(reflect(-v,n),normalize(vec3(-.35,.45,.85))));
  col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14); o=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);
}`;

  // ---- 그리기 ----
  let gl = null, cvs, prog, dprog, buf, tex, fb, size = [0, 0], failed = false; const SH = 1024;
  const U = (p, n) => p.u[n] || (p.u[n] = gl.getUniformLocation(p, n));
  function link(vs, fs) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); p.u = {}; return p; }
  function depthTex(w, h) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h); for (const k of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}_FILTER`], gl.NEAREST); for (const k of 'ST') gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + k], gl.CLAMP_TO_EDGE); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return [t, f]; }
  let hairStart = 0, hairCount = 0;
  function init() {
    cvs = document.createElement('canvas'); gl = cvs.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true }); if (!gl) throw Error('WebGL2 없음');
    cvs.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; });
    prog = link(VS, FS); dprog = link(VS, FD); buf = { p: gl.createBuffer(), n: gl.createBuffer() };
    const at = (i, b, d, u) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, u); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0); };
    at(0, buf.p, tmpP, gl.DYNAMIC_DRAW); at(1, buf.n, tmpN, gl.DYNAMIC_DRAW); at(2, gl.createBuffer(), REST, gl.STATIC_DRAW);
    buf.mk = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf.mk); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(N), gl.DYNAMIC_DRAW); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0);
    const hair = []; for (let q = RG.body[0]; q < nBody; q += 3) { const y = i => REST[IDX[q + i] * 3 + 1], z = i => REST[IDX[q + i] * 3 + 2]; if (min(y(0), y(1), y(2)) > 6.5 && (max(y(0), y(1), y(2)) > 7.5 || min(z(0), z(1), z(2)) < .8)) hair.push(IDX[q], IDX[q + 1], IDX[q + 2]); }
    const main = gl.getParameter(gl.VERTEX_ARRAY_BINDING); buf.tail = gl.createVertexArray(); gl.bindVertexArray(buf.tail); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, TAIL.v, gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, TAIL.ix, gl.STATIC_DRAW); gl.bindVertexArray(main);
    const all = new Uint16Array(IDX.length + hair.length); all.set(IDX); all.set(hair, IDX.length); hairStart = IDX.length; hairCount = hair.length;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, all, gl.STATIC_DRAW);
    tex = { shadow: depthTex(SH, SH) }; size = [0, 0]; gl.enable(gl.DEPTH_TEST);
  }
  // 여자 머리: 뒤로 묶은 머리. 머리 뒤쪽 한 점을 따라 움직인다
  const TAIL = (() => { const v = [], ix = [], R = 20, S = 26, path = t => [.03 * sin(t * 5), 7.86 - .02 * t - 2.35 * t * t * (1.25 - .25 * t), -.20 - .50 * sin(min(1, t * 1.9) * 1.571) + .22 * t * t], rad = t => .135 + .135 * sin(min(1, t * 1.35) * 3.0) * (1 - .25 * t) - .115 * ss(.72, 1, t);
    for (let i = 0; i <= S; i++) { const t = i / S, c = path(t), e = path(min(1, t + .01)), b = path(max(0, t - .01)), d = [e[0] - b[0], e[1] - b[1], e[2] - b[2]], l = hypot(...d), T = d.map(q => q / l), Nz = [0, -T[2], T[1]]; for (let j = 0; j <= R; j++) { const a = j / R * 6.2832, r = rad(t) * (1 + .05 * sin(a * 5 + t * 3)); const n = [cos(a), Nz[1] * sin(a), Nz[2] * sin(a)]; v.push(c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r, ...n, j / R, t, 0); if (i < S && j < R) { const q = i * (R + 1) + j; ix.push(q, q + 1, q + R + 1, q + 1, q + R + 2, q + R + 1); } } }
    return { v: new Float32Array(v), ix: new Uint16Array(ix) }; })();
  const ANCHOR = (() => { let b = 0, m = 9; for (let i = 0; i < 13380; i++) { const d = hypot(REST[i * 3], REST[i * 3 + 1] - 7.8, REST[i * 3 + 2] + .36); if (d < m) { m = d; b = i; } } return b; })();
  const EYEC = (() => { let x = 0, y = 0, n = 0; const [a, k] = RG.eye; for (let q = a; q < a + k; q++) { const i = IDX[q] * 3; if (REST[i] > 0) { x += REST[i]; y += REST[i + 1]; n++; } } return [x / n, y / n]; })();
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  function look(e, t, up) { const s = (a, b) => a.map((v, i) => v - b[i]), nm = v => { const l = hypot(...v); return v.map(q => q / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], z = nm(s(e, t)), x = nm(cr(up, z)), y = cr(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dt(x, e), -dt(y, e), -dt(z, e), 1]); }
  const LP = (() => { const r = .62, o = new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -1 / 1.5, 0, 0, 0, -1, 1]); return mul(o, look([-.52 * 1.5, .5 + .62 * 1.5, .62 * 1.5], [0, .5, 0], [0, 1, 0])); })();

  const P = new Float32Array(N * 3), Nn = new Float32Array(N * 3); let loaded = null;
  function load(k) {
    const key = [k.sex, k.m.toFixed(4), k.w.toFixed(4), k.s.toFixed(4), k.c.toFixed(4), k.vol ? [k.vol.up, k.vol.belly, k.vol.low, (k.vol.trim || 0).toFixed(4), ...Object.entries(k.vol.mus || {}).map(([n, v]) => n + v.toFixed(3))] : ''].join(); if (loaded && loaded.key === key) return loaded.fit;
    morph(k.sex, k.m, k.w, k.vol, P, Nn, k.s, k.c); dress(k.sex, P, Nn); normals(P, Nn); const m = measure(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.p); gl.bufferSubData(gl.ARRAY_BUFFER, 0, P); gl.bindBuffer(gl.ARRAY_BUFFER, buf.n); gl.bufferSubData(gl.ARRAY_BUFFER, 0, Nn);
    const q = ANCHOR * 3; loaded = { key, tail: [0, P[q + 1] - REST[q + 1], P[q + 2] - REST[q + 2]], fit: [m.lo, 1 / m.h, .35, 0] }; return loaded.fit;
  }
  const PEAK = Object.fromEntries(Object.entries(GROW).map(([n, l]) => [n, l.reduce((m, q) => max(m, abs(q[1])), 0)])), MK = new Float32Array(N);
  function mark(parts) {                          // parts: { 부위: 0~1 }
    if (!parts) { gl.disableVertexAttribArray(3); gl.vertexAttrib1f(3, 0); return; }
    MK.fill(0); for (const n in parts) for (const [i, a] of GROW[n]) MK[i] = min(1, MK[i] + parts[n] * abs(a) / PEAK[n]);
    gl.enableVertexAttribArray(3); gl.bindBuffer(gl.ARRAY_BUFFER, buf.mk); gl.bufferSubData(gl.ARRAY_BUFFER, 0, MK);
  }
  function pass(p, VP, fit, theta, male, hairShells, flat) {
    gl.useProgram(p); gl.uniformMatrix4fv(U(p, 'VP'), false, VP); gl.uniformMatrix4fv(U(p, 'LP'), false, LP); gl.uniform4fv(U(p, 'fit'), fit); gl.uniform2f(U(p, 'rot'), cos(theta), sin(theta)); gl.uniform1f(U(p, 'male'), male); gl.uniform1i(U(p, 'shells'), hairShells);
    const part = (k, r) => { gl.uniform1i(U(p, 'kind'), k); gl.drawElements(gl.TRIANGLES, r[1], gl.UNSIGNED_SHORT, r[0] * 2); };
    part(0, RG.body); part(1, RG.cloth); if (p === prog && !flat) { part(2, RG.eye); part(3, RG.lash); }
    if (!flat) { gl.uniform1i(U(p, 'kind'), 4); gl.drawElementsInstanced(gl.TRIANGLES, hairCount, gl.UNSIGNED_SHORT, hairStart * 2, p === prog ? hairShells : 5); if (!male) { gl.uniform1i(U(p, 'kind'), 5); gl.uniform3fv(U(p, 'tail'), loaded.tail); gl.bindVertexArray(buf.tail); gl.drawElements(gl.TRIANGLES, TAIL.ix.length, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null); } }
  }

  // canvas에 몸 B를 theta(라디안)만큼 돌려 그린다. ghost: 뒤에 비칠 이전 몸. o.fast: 움직이는 동안 해상도를 낮춘다. o.zoom, o.y: 확대와 중심 높이. o.mark: 색으로 표시할 근육 부위
  function draw(canvas, B, theta, ghost, o = {}) {
    if (failed) return; const cw = canvas.clientWidth, ch = canvas.clientHeight; if (!cw || !ch) return;
    if (!gl) { try { init(); loaded = null; } catch (e) { failed = true; console.error(e); canvas.insertAdjacentHTML('afterend', '<p class="nogl">이 브라우저에서는 몸을 그릴 수 없어요. 숫자 결과는 볼 수 있어요.</p>'); return; } }
    const dpr = window.devicePixelRatio || 1, d0 = min(2, dpr), CW = Math.round(cw * d0), CH = Math.round(ch * d0), d = o.fast ? min(1.5, dpr) * api.quality : min(2.6, d0 * 1.6), W = Math.round(cw * d), H = Math.round(ch * d);
    if (canvas.width !== CW || canvas.height !== CH) { canvas.width = CW; canvas.height = CH; }
    if (size[0] !== W || size[1] !== H) { cvs.width = W; cvs.height = H; if (tex.depth) { gl.deleteTexture(tex.depth[0]); gl.deleteFramebuffer(tex.depth[1]); } tex.depth = depthTex(W, H); size = [W, H]; }
    const k = coef(B), male = k.sex === 'M' ? 1 : 0, zoom = o.zoom || 1, cy = o.y || .497, dist = 4.6, S = min(H / 1.075, W / .52) * zoom, near = 3.6, far = 5.8, f = S * dist;
    const VP = mul(new Float32Array([2 * f / W, 0, 0, 0, 0, 2 * f / H, 0, 0, 0, 0, -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]), look([0, cy + .10, dist], [0, cy, 0], [0, 1, 0]));
    gl.disable(gl.BLEND); gl.colorMask(true, true, true, true); gl.clearColor(0, 0, 0, 0);
    const screen = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); };
    screen(); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (ghost) { const g = load(coef(ghost)); gl.useProgram(prog); gl.uniform4f(U(prog, 'flatC'), .95, .36, .20, .55); pass(prog, VP, g, theta, male, 2, true); }
    const fit = load(k); mark(o.mark);
    gl.bindFramebuffer(gl.FRAMEBUFFER, tex.shadow[1]); gl.viewport(0, 0, SH, SH); gl.clear(gl.DEPTH_BUFFER_BIT); pass(dprog, LP, fit, theta, male, 5);
    gl.bindFramebuffer(gl.FRAMEBUFFER, tex.depth[1]); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); pass(dprog, VP, fit, theta, male, 5);
    screen(); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(prog); gl.uniform4f(U(prog, 'flatC'), 0, 0, 0, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.shadow[0]); gl.uniform1i(U(prog, 'shadow'), 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.depth[0]); gl.uniform1i(U(prog, 'depth'), 1); gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(U(prog, 'px'), 1 / W, 1 / H); gl.uniform3f(U(prog, 'eye'), 0, cy + .10, dist); gl.uniform1f(U(prog, 'near'), near); gl.uniform1f(U(prog, 'far'), far); gl.uniform1f(U(prog, 'focal'), f); gl.uniform2fv(U(prog, 'eyeC'), EYEC);
    pass(prog, VP, fit, theta, male, o.fast ? (api.quality < 1 ? 9 : 14) : 26);
    const g2 = canvas.getContext('2d'), sc = CW / W; g2.clearRect(0, 0, CW, CH); g2.save(); g2.scale(sc, sc); g2.imageSmoothingQuality = 'high';
    const gy = H / 2 + (cy + .002) * S; for (const [rx, ry, al] of [[.20, .030, .16], [.12, .016, .30]]) { g2.save(); g2.translate(W / 2, gy); g2.scale(rx * S, ry * S); const gr = g2.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, `rgba(30,24,20,${al})`); gr.addColorStop(1, 'rgba(30,24,20,0)'); g2.fillStyle = gr; g2.fillRect(-1, -1, 2, 2); g2.restore(); }
    g2.drawImage(cvs, 0, 0); g2.restore();
  }
  const api = { draw, coef, between, solve, quality: 1 };   // quality: 느린 기기에서 움직이는 동안의 해상도 배율
  return api;
})();
