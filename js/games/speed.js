// 순간 포착 — 처리속도·유효시야 훈련 (ACTIVE 연구의 '속도 훈련' 계열 과제)
// 가운데 그림과 바깥 별을 아주 잠깐 보여주고 가린 뒤, 둘 다 맞히게 한다.
// 2번 연속 맞히면 더 짧게, 틀리면 더 길게 (2-down/1-up 계단법 → 약 71% 정답률에 수렴).
import * as store from '../store.js';
import { esc, randInt, soundOk, soundBad } from '../ui.js';

const CENTER = [{ e: '🍎', n: '사과' }, { e: '🍌', n: '바나나' }];
const TRIALS = 20;
const MIN_MS = 34;
const MAX_MS = 1000;
const RING = 38; // 바깥 별 위치: 중심에서 38%

const slotPos = i => {
  const a = (Math.PI / 4) * i - Math.PI / 2;
  return { x: 50 + RING * Math.cos(a), y: 50 + RING * Math.sin(a) };
};

function arenaHtml({ center = '', star = -1, distract = false, pick = false, masked = false, mark = null }) {
  let slots = '';
  for (let i = 0; i < 8; i++) {
    const { x, y } = slotPos(i);
    let content = '';
    let cls = 'slot';
    if (pick) cls += ' pick';
    else if (i === star) content = '⭐';
    else if (distract && star >= 0) content = '<span style="color:#8d8676">■</span>';
    if (mark && mark.i === i) cls += mark.ok ? ' reveal-ok' : ' reveal-bad';
    if (mark && mark.answer === i && !pick) content = '⭐';
    slots += `<div class="${cls}" data-slot="${i}" style="left:${x}%;top:${y}%">${content}</div>`;
  }
  return `<div class="arena${masked ? ' masked' : ''}">${slots}<div class="center">${center}</div></div>`;
}

export default {
  id: 'speed',
  name: '순간 포착',
  icon: '⚡',
  desc: '잠깐 보인 그림과 별 위치 맞히기 · 처리속도',
  async run(stage) {
    const st = store.get();
    const lv = st.levels.speed;
    const distract = lv.stage >= 2;

    await stage.howto({
      title: '순간 포착',
      steps: [
        '화면 가운데 <b>+</b> 표시를 바라보세요.',
        `가운데에 <b>${CENTER.map(c => c.e + ' ' + c.n).join('</b> 또는 <b>')}</b>가, 바깥쪽 어딘가에 <b>⭐ 별</b>이 <b>아주 잠깐</b> 나타났다 사라집니다.`,
        '가운데 그림이 무엇이었는지 고르고, 별이 있던 자리를 누르세요.',
        distract ? '이번 단계에는 별 말고 <b>회색 네모</b>도 함께 나옵니다. 별만 찾으세요.' : '맞힐수록 점점 빨라집니다.',
      ],
      tip: '눈은 가운데에 두고, 바깥은 곁눈으로 넓게 본다는 느낌으로 하세요. 틀려도 괜찮아요 — 자동으로 알맞은 속도를 찾아갑니다.',
    });

    let ms = Math.min(MAX_MS, Math.max(MIN_MS, lv.ms));
    let streak = 0;
    let lastDir = 0;
    const reversals = [];
    let correctCount = 0;

    for (let t = 0; t < TRIALS; t++) {
      const c = randInt(2);
      const star = randInt(8);
      const head = `<div class="progress"><i style="width:${(t / TRIALS) * 100}%"></i></div>`;

      // 1) 준비 — 가운데 응시
      stage.render(`${head}<p class="sub">가운데 <b>+</b>를 보세요</p>${arenaHtml({ center: '<span class="fix">+</span>' })}`);
      await stage.sleep(900);

      // 2) 자극 제시 (화면 주기에 맞춰 ms 동안)
      stage.render(`${head}<p class="sub">&nbsp;</p>${arenaHtml({ center: CENTER[c].e, star, distract })}`);
      await stage.frames(ms);

      // 3) 가림막
      stage.render(`${head}<p class="sub">&nbsp;</p>${arenaHtml({ masked: true })}`);
      await stage.sleep(350);

      // 4) 응답 ① 가운데 그림
      stage.render(`${head}
        <p class="prompt">가운데에 무엇이 나왔나요?</p>
        <div class="choices">${CENTER.map((it, i) => `<button class="choice" type="button" data-c="${i}">${it.e}<small>${esc(it.n)}</small></button>`).join('')}</div>`);
      const cBtn = await stage.click('[data-c]');
      const centerOk = Number(cBtn.dataset.c) === c;

      // 5) 응답 ② 별 위치
      stage.render(`${head}<p class="prompt">별은 어디에 있었나요?</p>${arenaHtml({ center: '', pick: true })}`);
      const sBtn = await stage.click('[data-slot]');
      const picked = Number(sBtn.dataset.slot);
      const starOk = picked === star;
      const ok = centerOk && starOk;

      // 피드백
      const msg = ok ? '맞았어요!' : !centerOk && !starOk ? `가운데는 ${CENTER[c].n}, 별은 초록 자리였어요` : !centerOk ? `가운데는 ${CENTER[c].n}였어요` : '별은 초록 자리였어요';
      stage.render(`${head}
        <p class="flash-feedback ${ok ? 'ok' : 'bad'}">${msg}</p>
        ${arenaHtml({ center: CENTER[c].e, mark: { i: starOk ? picked : star, ok: true, answer: star } })}`);
      if (!starOk) {
        const wrongEl = stage.body.querySelector(`[data-slot="${picked}"]`);
        wrongEl?.classList.add('reveal-bad');
      }
      ok ? soundOk() : soundBad();
      await stage.sleep(ok ? 700 : 1500);

      // 계단법
      if (ok) {
        correctCount++;
        streak++;
        if (streak >= 2) {
          streak = 0;
          if (lastDir === +1) reversals.push(ms);
          lastDir = -1;
          ms = Math.max(MIN_MS, Math.round(ms * 0.8));
        }
      } else {
        streak = 0;
        if (lastDir === -1) reversals.push(ms);
        lastDir = +1;
        ms = Math.min(MAX_MS, Math.round(ms * 1.25));
      }
    }

    const tail = reversals.slice(-4);
    const threshold = Math.round(tail.length >= 2 ? tail.reduce((a, b) => a + b, 0) / tail.length : ms);

    // 다음 번 시작 속도·단계 결정
    const prev = store.historyOf('speed', 1)[0];
    let nextStage = lv.stage;
    let nextMs = Math.round(threshold * 1.15);
    if (lv.stage === 1 && threshold <= 120) { nextStage = 2; nextMs = Math.min(MAX_MS, Math.round(threshold * 2.5)); }
    else if (lv.stage === 2 && threshold >= 700) { nextStage = 1; nextMs = 400; }
    st.levels.speed = { ms: Math.min(MAX_MS, Math.max(MIN_MS, nextMs)), stage: nextStage };
    store.addHistory('speed', threshold, { stage: lv.stage, correct: correctCount, trials: TRIALS });

    const rows = [
      ['맞힌 횟수', `${TRIALS}번 중 ${correctCount}번`],
      ['이번 기록', `${threshold}ms (${(threshold / 1000).toFixed(2)}초)`],
    ];
    if (prev && prev.detail?.stage === lv.stage) rows.push(['지난번', `${prev.metric}ms`]);
    if (nextStage > lv.stage) rows.push(['다음 단계', '회색 네모가 함께 나와요']);

    await stage.result({
      title: '순간 포착 끝',
      big: `${threshold}<span style="font-size:1.1rem">ms</span>`,
      rows,
      note: '숫자가 <b>작을수록</b> 더 짧은 순간에도 알아보신 거예요.',
    });
    return { metric: threshold };
  },
};
