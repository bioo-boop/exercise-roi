// 시도 횟수 세기. 서버가 없어 무료 카운터(abacus.jasoncameron.dev)에 "한 번 눌렀다"는 신호만 보낸다. 몸·운동 정보는 보내지 않는다.
// 숫자는 stats.html에서 본다. 여섯 달 동안 아무도 쓰지 않으면 카운터가 지워진다.
const Count = (() => {
  const API = 'https://abacus.jasoncameron.dev', SPACE = 'bioo-boop-exercise-roi', SEEN = 'exercise-roi-seen', SKIP = 'exercise-roi-skip';
  const pre = location.hostname === 'bioo-boop.github.io' ? '' : 'test-';   // 내 컴퓨터에서 시험한 것은 따로 센다
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v ? localStorage.setItem(k, '1') : localStorage.removeItem(k); } catch (e) { /* 저장할 수 없는 환경 */ } } };
  const dayKey = ago => 'day-' + new Date(Date.now() + 9 * 36e5 - ago * 864e5).toISOString().slice(0, 10);   // 한국 날짜
  // 짧은 시간에 많이 부르면(주소마다 10초에 30번) 429가 온다. 잠시 쉬고 두 번까지 다시 부른다
  const call = async (path, o, left = 2) => { const r = await fetch(`${API}/${path}`, { referrerPolicy: 'no-referrer', ...o }); if (r.status !== 429 || !left) return r; await new Promise(ok => setTimeout(ok, 11000 + Math.random() * 2000)); return call(path, o, left - 1); };
  const send = key => call(`hit/${SPACE}/${pre}${key}`, { keepalive: true }).catch(() => {});
  return {
    skipped: () => !!store.get(SKIP), skip: on => store.set(SKIP, on), dayKey,
    tried() { if (store.get(SKIP)) return; send('tries'); send(dayKey(0)); if (!store.get(SEEN)) { store.set(SEEN, true); send('people'); } },
    shared() { if (!store.get(SKIP)) send('shares'); },
    async read(key) { const r = await call(`get/${SPACE}/${pre}${key}`); if (r.status === 404) return 0; if (!r.ok) throw new Error(r.status); return (await r.json()).value; },
  };
})();
