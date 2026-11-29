// 순간 포착 — 처리속도·유효시야 훈련 (ACTIVE 연구의 '속도 훈련' 계열 과제)
// 카드 뒤집기 방식: 가운데 카드에 3·2·1 → 카드가 잠깐 앞면 → 다시 덮임(가림막 역할) → 질문.
// 화면 구성은 그대로 두고 카드 상태만 바꿔서 깜빡이거나 화면이 갈아 끼워지는 느낌을 없앴다.
// 단계: 0 = 가운데 카드만, 1 = 바깥 카드 중 별 찾기 추가, 2 = 바깥 카드에 회색 방해 그림까지
// 2번 연속 맞히면 더 짧게, 틀리면 더 길게 (2-down/1-up 계단법 → 약 71% 정답률에 수렴).
import * as store from '../store.js';
import { esc, randInt, soundOk, soundBad, tone } from '../ui.js';
import { SPEED, imgSrc } from '../items.js';

const CENTER = SPEED.center;
const TRIALS = 12;
const MIN_MS = 34;
const MAX_MS = 1500;
const RING = 37; // 바깥 카드 위치: 중심에서 37%
const COUNT_MS = 550; // 카운트다운 한 숫자당

const slotPos = i => {
  const a = (Math.PI / 4) * i - Math.PI / 2;
  return { x: 50 + RING * Math.cos(a), y: 50 + RING * Math.sin(a) };
};
const img = (name, alt = '') => `<img src="${imgSrc(name)}" alt="${alt}" draggable="false">`;

function boardHtml(withStar) {
  let slots = '';
  if (withStar) {
    for (let i = 0; i < 8; i++) {
      const { x, y } = slotPos(i);
      slots += `<button class="sp-card sp-slot" type="button" data-slot="${i}" style="left:${x}%;top:${y}%" disabled aria-label="${i + 1}번 카드"><span class="face"></span></button>`;
    }
  }
  return `
    <div class="progress"><i id="sp-bar" style="width:0%"></i></div>
    <p class="sp-status" id="sp-status" aria-live="polite">&nbsp;</p>
    <div class="sp-board ${withStar ? '' : 'solo'}" id="sp-board">
      ${slots}
      <div class="sp-card sp-center" id="sp-center"><span class="face"></span><span class="cd" id="sp-cd"></span></div>
    </div>
    <div class="sp-answer" id="sp-answer"></div>`;
}

export default {
  id: 'speed',
  name: '순간 포착',
  icon: '⚡',
  desc: '잠깐 뒤집힌 카드 알아보기 · 시각 처리속도',
  async run(stage) {
    const st = store.get();
    const lv = st.levels.speed;
    const withStar = lv.stage >= 1;
    const distract = lv.stage >= 2;

    await stage.howto({
      title: `순간 포착 · ${lv.stage + 1}단계`,
      steps: [
        '가운데 카드에 <b>3, 2, 1</b> 숫자가 나오면 가운데 카드를 바라보세요.',
        withStar
          ? '"톡" 소리와 함께 카드들이 <b>잠깐 뒤집혔다가</b> 다시 덮입니다. 가운데에는 <b>사과나 바나나</b>, 바깥 카드 하나에는 <b>별</b>이 있어요.'
          : '"톡" 소리와 함께 카드가 <b>잠깐 뒤집혔다가</b> 다시 덮입니다. <b>사과</b>인지 <b>바나나</b>인지 봐 두세요.',
        withStar ? '가운데 그림을 고른 다음, <b>별이 있던 카드</b>를 눌러 주세요.' : '아래에서 무엇이었는지 골라 주세요.',
        distract ? '이번 단계에는 바깥 카드에 <b>회색 그림</b>도 섞여 나옵니다. 별만 찾으세요.' : '잘 맞히면 카드가 조금씩 더 빨리 덮이고, 어려우면 천천히 덮여요.',
      ],
      tip: '<b>빨리 누르는 게임이 아니에요.</b> 답은 천천히 고르셔도 됩니다. 얼마나 짧게 보고도 알아보는지를 키우는 훈련이에요. 틀려도 저절로 쉬워지니 걱정 마세요.',
      start: '카드 보기 시작',
    });

    // 그림을 미리 풀어 두어야 짧은 순간 표시가 늦어지지 않는다
    await Promise.all([...CENTER.map(c => c.img), SPEED.star].map(n => {
      const im = new Image(); im.src = imgSrc(n); return im.decode().catch(() => {});
    }));

    stage.render(boardHtml(withStar));
    const $ = sel => stage.body.querySelector(sel);
    const status = $('#sp-status');
    const answer = $('#sp-answer');
    const board = $('#sp-board');
    const center = $('#sp-center');
    const cd = $('#sp-cd');
    const slots = [...stage.body.querySelectorAll('.sp-slot')];
    const say = (html, cls = '') => { status.className = `sp-status ${cls}`; status.innerHTML = html; };

    let ms = Math.min(MAX_MS, Math.max(MIN_MS, lv.ms));
    let streak = 0;
    let lastDir = 0;
    const reversals = [];
    let correctCount = 0;

    for (let t = 0; t < TRIALS; t++) {
      const c = randInt(2);
      const star = withStar ? randInt(8) : -1;
      $('#sp-bar').style.width = `${(t / TRIALS) * 100}%`;

      // 카드 앞면 미리 채워 두기 (덮인 상태라 안 보임)
      center.querySelector('.face').innerHTML = img(CENTER[c].img);
      slots.forEach((s, i) => {
        s.classList.remove('mark-ok', 'mark-bad', 'pickable');
        s.querySelector('.face').innerHTML = i === star ? img(SPEED.star) : distract ? '<span class="dis"></span>' : '';
      });
      board.classList.remove('reveal');
      answer.innerHTML = '';

      // 1) 준비 — 가운데 카드에 3·2·1
      say('가운데 카드를 보세요');
      for (const n of [3, 2, 1]) {
        cd.textContent = n;
        await stage.sleep(COUNT_MS);
      }
      cd.textContent = '';
      await stage.sleep(120);

      // 2) 카드 뒤집기 (화면 주기에 맞춰 ms 동안) → 3) 다시 덮기 = 가림막
      tone(880, 70, 0.1);
      board.classList.add('up');
      await stage.frames(ms);
      board.classList.remove('up');
      await stage.sleep(300);

      // 4) 응답 ① 가운데 그림
      say(withStar ? '① 가운데 카드는 무엇이었나요?' : '가운데 카드는 무엇이었나요?');
      answer.innerHTML = `<div class="choices">${CENTER.map((it, i) =>
        `<button class="choice" type="button" data-c="${i}">${img(it.img)}<small>${esc(it.n)}</small></button>`).join('')}</div>`;
      const cBtn = await stage.click('[data-c]');
      const pickedC = Number(cBtn.dataset.c);
      const centerOk = pickedC === c;
      answer.querySelectorAll('.choice').forEach(b => { b.disabled = true; if (b === cBtn) b.classList.add('chosen'); });

      // 5) 응답 ② 별이 있던 카드 (1단계부터)
      let picked = -1;
      if (withStar) {
        say('② 별은 어느 카드에 있었나요?<br><small>카드를 눌러 주세요</small>');
        slots.forEach(s => { s.disabled = false; s.classList.add('pickable'); });
        const sBtn = await stage.click('[data-slot]');
        picked = Number(sBtn.dataset.slot);
        slots.forEach(s => { s.disabled = true; s.classList.remove('pickable'); });
      }
      const starOk = picked === star;
      const ok = centerOk && starOk;

      // 6) 정답 공개 — 카드를 모두 천천히 뒤집어 보여준다
      board.classList.add('reveal', 'up');
      if (withStar) {
        slots[star].classList.add('mark-ok');
        if (!starOk) slots[picked]?.classList.add('mark-bad');
      }
      answer.querySelectorAll('.choice').forEach((b, i) => {
        if (i === c) b.classList.add('right');
        else if (i === pickedC) b.classList.add('wrong');
      });
      const msg = ok ? '맞았어요!'
        : !centerOk && !starOk ? `가운데는 ${esc(CENTER[c].n)}, 별은 초록 카드였어요`
        : !centerOk ? `가운데는 ${esc(CENTER[c].n)}였어요`
        : '별은 초록 테두리 카드였어요';
      say(msg, ok ? 'ok' : 'bad');
      ok ? soundOk() : soundBad();
      await stage.sleep(ok ? 1200 : 2200);
      board.classList.remove('up');
      await stage.sleep(350);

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
    if (lv.stage === 0 && threshold <= 200) { nextStage = 1; nextMs = 600; }
    else if (lv.stage === 1 && threshold <= 120) { nextStage = 2; nextMs = Math.min(MAX_MS, Math.round(threshold * 2.5)); }
    else if (lv.stage === 1 && threshold >= 1200) { nextStage = 0; nextMs = 600; }
    else if (lv.stage === 2 && threshold >= 700) { nextStage = 1; nextMs = 400; }
    st.levels.speed = { ms: Math.min(MAX_MS, Math.max(MIN_MS, nextMs)), stage: nextStage };
    store.addHistory('speed', threshold, { stage: lv.stage, correct: correctCount, trials: TRIALS });

    const sec = v => `${(v / 1000).toFixed(2)}초`;
    const rows = [['맞힌 횟수', `${TRIALS}번 중 ${correctCount}번`]];
    if (prev && prev.detail?.stage === lv.stage) {
      rows.push(['지난번', sec(prev.metric)]);
    }
    if (nextStage > lv.stage) rows.push(['다음 단계', nextStage === 1 ? '바깥 카드에서 별 찾기가 더해져요' : '회색 방해 그림이 섞여 나와요']);
    const faster = prev && prev.detail?.stage === lv.stage && threshold < prev.metric;

    await stage.result({
      title: faster ? '지난번보다 빨라졌어요!' : '순간 포착 끝',
      big: sec(threshold),
      rows,
      note: `카드가 <b>${sec(threshold)}</b>만 보였다가 덮여도 알아보셨다는 뜻이에요. 숫자가 작을수록 좋아요.`,
    });
    return { metric: threshold };
  },
};
