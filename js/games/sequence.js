// 순서 따라하기 — 공간 작업기억 폭 과제(코르시 블록 과제 형식)
// 3칸부터, 두 번 연속 맞히면 한 칸 늘고, 한 번 틀리면 한 칸 준다 (2-up/1-down → 정답률 약 71%). 다음 판은 최고 기록-1(최소 3)에서 시작.
import * as store from '../store.js';
import { randInt, tone, soundOk, soundBad, praise } from '../ui.js';

const TRIALS = 8;
const MIN_SPAN = 2;
const MAX_SPAN = 8;
const ON_MS = 800;
const GAP_MS = 350;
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
      img: 'tile-sequence',
      lines: ['불이 켜진 순서를 잘 보고', '똑같이 눌러 주세요.'],
    });

    let best = 0;
    let wins = 0;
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
        status.innerHTML = '<span style="color:var(--good)">맞았어요!</span>';
        soundOk();
        await stage.sleep(900);
        wins++;
        if (wins >= 2) { span = Math.min(MAX_SPAN, span + 1); wins = 0; }
      } else {
        status.innerHTML = '<span style="color:var(--bad)">정답은 이 순서예요</span>';
        soundBad();
        await stage.sleep(600);
        for (const n of seq) { // 정답 다시 보여주기
          tiles[n].classList.add('lit');
          await stage.sleep(420);
          tiles[n].classList.remove('lit');
          await stage.sleep(120);
        }
        await stage.sleep(400);
        wins = 0;
        span = Math.max(MIN_SPAN, span - 1);
      }
    }

    const prevBest = Math.max(0, ...store.historyOf('sequence', 100).map(h => h.metric));
    // 다음 판은 오늘 맞힌 최고 길이보다 한 칸 짧게 시작 (첫 문제는 거의 맞히도록)
    st.levels.sequence.span = Math.min(MAX_SPAN, Math.max(3, best ? best - 1 : span));
    store.addHistory('sequence', best, { correct: correctCount, trials: TRIALS });

    await stage.result({
      title: praise(correctCount / TRIALS),
      big: best ? `${best}칸` : '연습 완료',
      note: best > prevBest && prevBest > 0 ? '최고 기록이에요' : '',
    });
    return { metric: best };
  },
};
