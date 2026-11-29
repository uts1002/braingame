// 꼭 기억할 것 — 간격 반복 인출(spaced retrieval)
// 가족이 넣어 둔 '꼭 기억해야 할 정보'를 맞힐수록 점점 긴 간격(1→2→4→7→15→30일)으로 다시 묻는다.
import * as store from '../store.js';
import { esc, soundOk } from '../ui.js';

export async function runReview(stage) {
  const due = store.dueCards();
  if (!due.length) return null;
  stage.setTitle('꼭 기억할 것');

  const queue = due.map(c => ({ ...c, retried: false }));
  let right = 0;
  let total = 0;

  while (queue.length) {
    const c = queue.shift();
    total++;
    stage.render(`
      <p class="sub">남은 카드 ${queue.length + 1}장</p>
      <div class="grow" style="display:flex;flex-direction:column;justify-content:center">
        <div class="flash"><div class="q">${esc(c.q)}</div></div>
        <p class="sub">답을 먼저 마음속으로, 또는 소리 내어 말해 보세요.</p>
      </div>
      <button class="btn" type="button" data-go>답 확인하기</button>
    `);
    await stage.click('[data-go]');

    stage.render(`
      <p class="sub">남은 카드 ${queue.length + 1}장</p>
      <div class="grow" style="display:flex;flex-direction:column;justify-content:center">
        <div class="flash"><div class="q">${esc(c.q)}</div><div class="a">${esc(c.a)}</div></div>
        <p class="prompt">맞히셨나요?</p>
      </div>
      <div class="row">
        <button class="btn secondary" type="button" data-g="0">다시 볼게요</button>
        <button class="btn" type="button" data-g="1">맞혔어요</button>
      </div>
    `);
    const g = await stage.click('[data-g]');
    const ok = g.dataset.g === '1';
    if (ok) { right++; soundOk(); }
    if (!c.retried) store.gradeCard(c.id, ok);
    // 틀린 카드는 이번 복습 끝에 한 번 더 (기록은 처음 답 기준)
    if (!ok && !c.retried) queue.push({ ...c, retried: true });
  }

  await stage.result({
    title: '복습 끝',
    big: `${total}번 중 ${right}번 맞힘`,
    note: '맞힌 카드는 며칠 뒤에, 헷갈린 카드는 내일 다시 나옵니다.',
  });
  return { right, total };
}
