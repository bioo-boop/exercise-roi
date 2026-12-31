"""로고 파일 만들기: python tools/logo.py  (설치 없이 표준 라이브러리만 사용)
₩의 가로줄을 바벨로 바꾼 모양. 48x48 좌표 하나로 icon.svg와 icon.png(512)를 만든다."""
import math, struct, zlib
W = [(13.5, 13), (18.7, 35), (24, 19), (29.3, 35), (34.5, 13)]
BAR = [((6, 24), (42, 24), 1.5), ((9.5, 17.5), (9.5, 30.5), 2), ((38.5, 17.5), (38.5, 30.5), 2)]   # 봉, 원판 둘 (끝점, 끝점, 반지름)
R, INK, WHITE, HOT = 2.3, (21, 23, 26), (255, 255, 255), (255, 90, 40)
hx = lambda c: '#%02x%02x%02x' % c
pts = ' '.join(f'{x} {y}' for x, y in W)
bars = ''.join(f'<path d="M{a[0]} {a[1]}L{b[0]} {b[1]}" stroke-width="{2*r}"/>' for a, b, r in BAR)
open('icon.svg', 'w', encoding='utf8', newline='\n').write(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect width="48" height="48" rx="11" fill="{hx(INK)}"/><path d="M{pts}" stroke="{hx(WHITE)}" stroke-width="{2*R}"/><g stroke="{hx(HOT)}">{bars}</g></svg>\n')

def dist(x, y, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)))
    return math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)
N = 512; k = N / 48; rows = []
for j in range(N):
    row = bytearray([0]); y = (j + .5) / k
    for i in range(N):
        x = (i + .5) / k
        w = min(dist(x, y, W[n], W[n + 1]) for n in range(4)) - R
        b = min(dist(x, y, p, q) - r for p, q, r in BAR)
        c = INK
        for d, col in ((w, WHITE), (b, HOT)):
            m = max(0, min(1, .5 - d * k)); c = tuple(u + (v - u) * m for u, v in zip(c, col))
        row += bytes(round(v) for v in c)
    rows.append(bytes(row))
ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
open('icon.png', 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', N, N, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(b''.join(rows), 9)) + ch(b'IEND', b''))
