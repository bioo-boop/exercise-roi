"""MakeHuman 인체 데이터(CC0)를 js/human.js 로 변환한다.
사용: python build_human.py <base.obj와 *.target이 있는 폴더> <출력 파일>
팔을 내리고 다리를 모은 자세를 미리 적용하므로 브라우저는 더하기만 하면 된다."""
import sys, math, base64, array, json
src, out = sys.argv[1], sys.argv[2]
V, G, g = [], {}, None
for l in open(src + '/base.obj'):
    t = l.split()
    if not t: continue
    if t[0] == 'v': V.append(tuple(map(float, t[1:4])))
    elif t[0] == 'g': g = t[1]
    elif t[0] == 'f': G.setdefault(g, []).append([int(x.split('/')[0]) - 1 for x in t[1:]])
order = [('body', ['body']), ('cloth', ['helper-tights']), ('eye', ['helper-l-eye', 'helper-r-eye']),
         ('lash', [k for k in G if 'eyelashes' in k])]
remap, idx, ranges = {}, [], {}
for name, gs in order:
    a = len(idx)
    for q in (q for k in gs for q in G[k]):
        for i in q: remap.setdefault(i, len(remap))
        a0, b, c, d = (remap[i] for i in q); idx += [a0, b, c, a0, c, d]
    ranges[name] = [a, len(idx) - a]
keep = sorted(remap, key=remap.get); N = len(keep)

def target(n):
    r = {}
    for l in open(f'{src}/{n}.target'):
        t = l.split()
        if t and t[0][0] != '#': r[int(t[0])] = tuple(map(float, t[1:4]))
    return r
def centre(P, k): s = {i for q in G[k] for i in q}; return [sum(P[i][a] for i in s) / len(s) for a in range(3)]
def ss(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
J0, E0 = centre(V, 'joint-l-shoulder'), centre(V, 'joint-l-elbow')
dl = math.hypot(E0[0] - J0[0], E0[1] - J0[1]); dx, dy = (E0[0] - J0[0]) / dl, (E0[1] - J0[1]) / dl
def weights(p):
    x = abs(p[0]) - J0[0]; y = p[1] - J0[1]; t = x * dx + y * dy; u = -x * dy + y * dx
    arm = ss(-.55, .95, t) * ss(-1.15, -.45, u); fore = ss(dl - .35, dl + .35, t) * arm
    return arm, fore, (ss(.6, -1.6, p[1]) if arm < .5 else 0) * ss(.0, .25, abs(p[0]))
W = {i: weights(V[i]) for i in keep}
ARM, FORE, LEG = math.radians(29), math.radians(24), math.radians(3.2)
def rz(v, a): c, s = math.cos(a), math.sin(a); return (v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2])
def rx(v, a): c, s = math.cos(a), math.sin(a); return (v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c)
def pose(i, p, S, E, H, pt):                    # pt=0이면 변화량(방향)만 돌린다
    s = 1 if V[i][0] >= 0 else -1; wa, wf, wl = W[i]; q = (p[0] * s, p[1], p[2])
    def about(q, c, f): c = c if pt else (0, 0, 0); r = f(tuple(q[a] - c[a] for a in range(3))); return tuple(r[a] + c[a] for a in range(3))
    if wf: q = about(q, E, lambda v: rx(v, FORE * wf))
    if wa: q = about(q, S, lambda v: rz(v, -ARM * wa))
    if wl: q = about(q, H, lambda v: rz(v, -LEG * wl))
    return (q[0] * s, q[1], q[2])
SC = 2000
def pack(P):                                    # 상위·하위 바이트를 나눠 압축이 잘 되게 한다
    a = [max(-32768, min(32767, round(p[k] * SC))) & 0xffff for k in range(3) for p in P]
    return base64.b64encode(bytes(v & 255 for v in a) + bytes(v >> 8 for v in a)).decode()
D = {'n': N, 'scale': SC, 'ranges': ranges, 'rest': pack([V[i] for i in keep]),
     'index': base64.b64encode(array.array('H', idx).tobytes()).decode()}
for S, sx in (('M', 'male'), ('F', 'female')):
    r = target(f'asian-{sx}-young'); P = [tuple(v[a] + r.get(i, (0, 0, 0))[a] for a in range(3)) for i, v in enumerate(V)]
    sh, el = centre(P, 'joint-l-shoulder'), centre(P, 'joint-l-elbow'); hp = centre(P, 'joint-l-upper-leg') if 'joint-l-upper-leg' in G else (.9, .4, .1)
    D[S] = {'base': pack([pose(i, P[i], sh, el, hp, 1) for i in keep]), 'eye': [remap[i] for i in ()], 't': {}}
    for mi, m in enumerate(('min', 'average', 'max')):
        for wi, w in enumerate(('min', 'average', 'max')):
            if (mi, wi) == (1, 1): continue
            t = target(f'universal-{sx}-young-{m}muscle-{w}weight')
            D[S]['t'][f'{mi}{wi}'] = pack([pose(i, t[i], sh, el, hp, 0) if i in t else (0, 0, 0) for i in keep])
    del D[S]['eye']
open(out, 'w').write('// MakeHuman 인체 데이터(CC0, makehumancommunity.org)를 tools/build_human.py로 변환한 파일\nconst HUMAN = ' + json.dumps(D, separators=(',', ':')) + ';\n')
def ext(ch, lo, hi, x0, x1):
    c = [(V[i][2], V[i]) for i in keep if i < 13380 and lo < V[i][1] < hi and x0 < V[i][0] < x1]; return max(c)[1]
print(N, ranges, 'nipple', ext(0, 3, 4.6, .3, 1.3), 'nose', ext(0, 6.8, 7.3, -.1, .1), 'lip', ext(0, 6.3, 6.75, -.1, .1), 'chin', ext(0, 5.9, 6.25, -.1, .1), 'eye', centre(V, 'joint-l-eye'), 'hip' , 'joint-l-upper-leg' in G)
