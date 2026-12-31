// 결과를 사진 한 장으로 만들어 공유한다. 휴대폰의 공유 창에서 카카오톡을 고르면 사진이 그대로 간다.
const Share = (() => {
  // 카카오톡은 주소마다 미리보기를 기억한다. 썸네일(og.jpg)을 바꾸면 s 숫자를 올려 새로 읽게 한다
  const LINK = 'https://bioo-boop.github.io/exercise-roi/?s=2', W = 1080, H = 1350, FONT = '"Pretendard Variable","Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
  const INK = '#15171a', SUB = '#5d625f', HOT = '#e8461a', LINE = '#c3c7c2';
  const logo = new Image(); logo.src = 'icon.png?v=24';
  // r: { title, fat, plan, pay, stats: [[이름, 값]], before, after, term }
  function card(r) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H;
    const text = (s, x, y, size, weight, color, align = 'left', max = W - 144) => { g.textAlign = align; g.fillStyle = color; do { g.font = `${weight} ${size}px ${FONT}`; size -= 2; } while (g.measureText(s).width > max && size > 20); g.fillText(s, x, y); };
    const bg = g.createRadialGradient(W / 2, 560, 80, W / 2, 560, 900); bg.addColorStop(0, '#f2f3f1'); bg.addColorStop(1, '#dcdedb'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    if (logo.complete && logo.naturalWidth) { g.save(); g.beginPath(); g.roundRect ? g.roundRect(72, 60, 64, 64, 15) : g.rect(72, 60, 64, 64); g.clip(); g.drawImage(logo, 72, 60, 64, 64); g.restore(); }
    text('운동 가성비', 154, 105, 36, 800, INK);
    text(r.title, 72, 228, 88, 800, INK); g.font = `500 30px ${FONT}`;
    if (g.measureText(r.plan).width <= W - 144) text(r.plan, 72, 286, 34, 500, SUB);
    else { const p = r.plan.split(', '), n = Math.ceil(p.length / 2); text(p.slice(0, n).join(', ') + ',', 72, 276, 30, 500, SUB); text(p.slice(n).join(', '), 72, 314, 30, 500, SUB); }   // 길면 두 줄로
    const body = (src, x) => { const k = Math.min(500 / src.width, 690 / src.height), w = src.width * k, h = src.height * k; g.drawImage(src, x - w / 2, 316 + (690 - h) / 2, w, h); };
    body(r.before, W * .27); body(r.after, W * .73); text('지금', W * .27, 1050, 34, 700, INK, 'center'); text(r.term + ' 뒤', W * .73, 1050, 34, 700, INK, 'center');
    g.fillStyle = LINE; g.fillRect(72, 1084, W - 144, 2);
    text('쓴 돈', 72, 1140, 30, 500, SUB); text(r.pay, 72, 1222, 80, 800, HOT, 'left', 480);
    r.stats.forEach(([n, v], i) => { const x = 640 + i * 200; text(n, x, 1140, 30, 500, SUB); text(v, x, 1212, 46, 800, INK, 'left', 185); });
    text('추정치예요. 나도 해보기  bioo-boop.github.io/exercise-roi', 72, 1300, 28, 500, SUB);
    return c;
  }
  const blob = c => new Promise(ok => c.toBlob(ok, 'image/jpeg', .92));
  const cancelled = e => e && e.name === 'AbortError';
  // 돌려주는 값: 'sent' 보냄, 'cancel' 취소, 'saved' 저장으로 대신함, 'copied' 주소 복사, 'fail'
  async function photo(b) {
    const file = new File([b], 'exercise-roi.jpg', { type: 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) try { await navigator.share({ files: [file] }); return 'sent'; } catch (e) { if (cancelled(e)) return 'cancel'; }
    if (/KAKAOTALK|NAVER|Instagram|FBAN|FBAV/i.test(navigator.userAgent)) return 'fail';   // 앱 안 브라우저는 저장도 막혀 있어 길게 누르기를 안내한다
    const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); return 'saved';
  }
  async function link(text) {
    if (navigator.share) try { await navigator.share({ title: '운동 가성비', text, url: LINK }); return 'sent'; } catch (e) { if (cancelled(e)) return 'cancel'; }
    try { await navigator.clipboard.writeText(`${text}\n${LINK}`); return 'copied'; } catch (e) { return 'fail'; }
  }
  // 카카오톡 공유: 결과 사진을 카카오 서버에 올려 썸네일로 쓴다. 키는 웹에 공개되는 JavaScript 키이고, 카카오에 등록한 주소에서만 동작한다
  const KEY = 'c544b70daa58a85e9d350637528e9ffc', SDK = ['https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js', 'sha384-v6JKY3z4FUkWq21oZDHZe74YvuPk/WUrVLrDHTBojHXClOSa3iXy7sCXPY1jkFbj'];
  let sdk = null; const urls = new WeakMap();
  const ready = () => sdk || (sdk = new Promise((ok, no) => { const s = document.createElement('script'); s.src = SDK[0]; s.integrity = SDK[1]; s.crossOrigin = 'anonymous'; s.onload = () => { if (!Kakao.isInitialized()) Kakao.init(KEY); ok(); }; s.onerror = no; document.head.append(s); }).catch(e => { sdk = null; throw e; }));
  const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error('시간 초과')), ms))]);
  async function kakao(b, title, description) {
    try {
      if (!urls.has(b)) {
        await within(ready(), 8000); const d = new DataTransfer(); d.items.add(new File([b], 'exercise-roi.jpg', { type: 'image/jpeg' }));
        urls.set(b, (await within(Kakao.Share.uploadImage({ file: d.files }), 15000)).infos.original.url);
        if (navigator.userActivation && !navigator.userActivation.isActive) return 'again';   // 올리는 데 오래 걸리면 브라우저가 새 창을 막으므로 한 번 더 누르게 한다
      }
      const to = { mobileWebUrl: LINK, webUrl: LINK };
      Kakao.Share.sendDefault({ objectType: 'feed', content: { title, description, imageUrl: urls.get(b), imageWidth: W, imageHeight: H, link: to }, buttons: [{ title: '나도 해보기', link: to }] }); return 'sent';
    } catch (e) { console.warn('카카오톡 공유 실패', e); return 'kakaoFail'; }
  }
  return { card, blob, photo, link, kakao, ready };
})();
