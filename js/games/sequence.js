// 순서 따라하기 — 공간 작업기억 폭 과제(코르시 블록 과제 형식)
// 맞히면 한 칸 늘고, 같은 길이에서 두 번 연속 틀리면 한 칸 준다.
import * as store from '../store.js';
import { randInt, tone, soundOk, soundBad, praise } from '../ui.js';

const TRIALS = 8;
const MIN_SPAN = 2;
const MAX_SPAN = 9;
const ON_MS = 650;
const GAP_MS = 300;
const NOTES = [262, 294, 330, 349, 392, 440, 494, 523, 587];

function makeSeq(len) {
  const seq = [];
  while (seq.length < len) {
    const n = randInt(9);
    if (n !== seq[seq.length - 1]) seq.push(n);
  }
  return seq;
}

export default {
  id: 'sequence',
  name: '순서 따라하기',
  icon: '🔢',
  desc: '불이 켜진 순서대로 누르기 · 작업기억',
  async run(stage) {
    const st = store.get();
    let span = Math.min(MAX_SPAN, Math.max(MIN_SPAN, st.levels.sequence.span));

    await stage.howto({
      title: '순서 따라하기',
      steps: [
        '네모 9개 중 몇 개에 <b>차례로 불</b>이 켜집니다.',
        '불이 다 꺼지면 <b>켜진 순서 그대로</b> 눌러 주세요.',
        `모두 ${TRIALS}번 합니다. 맞히면 하나씩 길어져요.`,
      ],
      tip: '"왼쪽 위, 가운데, 오른쪽 아래"처럼 속으로 길을 말하거나, 손가락으로 그림을 그리듯 기억해 보세요.',
    });

    let best = 0;
    let fails = 0;
    let correctCount = 0;

    for (let t = 0; t < TRIALS; t++) {
      const seq = makeSeq(span);
      stage.render(`
        <div class="progress"><i style="width:${(t / TRIALS) * 100}%"></i></div>
        <p class="seq-status" id="ss">잘 보세요 · ${span}칸</p>
        <div class="tiles locked" id="tl">${Array.from({ length: 9 }, (_, i) => `<button class="t" type="button" data-t="${i}" aria-label="${i + 1}번 칸"></button>`).join('')}</div>
      `);
      const tiles = [...stage.body.querySelectorAll('.t')];
      const status = stage.body.querySelector('#ss');
      await stage.sleep(900);

      for (const n of seq) {
        tiles[n].classList.add('lit');
        tone(NOTES[n], ON_MS - 100, 0.12);
        await stage.sleep(ON_MS);
        tiles[n].classList.remove('lit');
        await stage.sleep(GAP_MS);
      }

      status.textContent = '이제 순서대로 누르세요';
      stage.body.querySelector('#tl').classList.remove('locked');
      let ok = true;
      for (let i = 0; i < seq.length; i++) {
        const b = await stage.click('[data-t]');
        const n = Number(b.dataset.t);
        b.classList.add('tap');
        tone(NOTES[n], 140, 0.12);
        setTimeout(() => b.classList.remove('tap'), 220);
        if (n !== seq[i]) { ok = false; break; }
        status.textContent = `${i + 1} / ${seq.length}`;
      }
      stage.body.querySelector('#tl').classList.add('locked');

      if (ok) {
        correctCount++;
        best = Math.max(best, span);
        fails = 0;
        status.innerHTML = '<span style="color:var(--good)">맞았어요!</span>';
        soundOk();
        await stage.sleep(900);
        span = Math.min(MAX_SPAN, span + 1);
      } else {
        status.innerHTML = '<span style="color:var(--bad)">아까운걸요! 정답은 이 순서예요</span>';
        soundBad();
        await stage.sleep(600);
        for (const n of seq) { // 정답 다시 보여주기
          tiles[n].classList.add('lit');
          await stage.sleep(420);
          tiles[n].classList.remove('lit');
          await stage.sleep(120);
        }
        await stage.sleep(400);
        fails++;
        if (fails >= 2) { span = Math.max(MIN_SPAN, span - 1); fails = 0; }
      }
    }

    const prevBest = Math.max(0, ...store.historyOf('sequence', 100).map(h => h.metric));
    st.levels.sequence.span = Math.max(MIN_SPAN, (best || span) - 1);
    store.addHistory('sequence', best, { correct: correctCount, trials: TRIALS });

    await stage.result({
      title: praise(correctCount / TRIALS),
      big: best ? `${best}칸` : '연습 완료',
      rows: [
        ['맞힌 횟수', `${TRIALS}번 중 ${correctCount}번`],
        ['지금까지 최고', `${Math.max(prevBest, best)}칸`],
      ],
      note: best > prevBest && prevBest > 0 ? '최고 기록을 새로 세우셨어요!' : '이 과제는 보통 4~6칸 정도를 기억합니다.',
    });
    return { metric: best };
  },
};
