// 장보기 기억 — 이야기 만들기(정교화 부호화) + 소리 내어 떠올리기(인출 연습)
// + 다른 게임을 한 뒤 다시 떠올리기(지연 회상). 기억 전략 훈련 계열.
import * as store from '../store.js';
import { GROCERY, imgSrc } from '../items.js';
import { esc, sample, shuffle, soundOk, praise, josa } from '../ui.js';

const SHOW_MS = 4000;
const MIN_N = 3;
const MAX_N = 8;

// 고르기 판 — 정답 ids + 섞을 오답 수
async function pickRound(stage, { title, targetIds, avoidIds = [] }) {
  const n = targetIds.length;
  const pool = GROCERY.filter(g => !targetIds.includes(g.id) && !avoidIds.includes(g.id));
  const distract = sample(pool, n);
  const cards = shuffle([...targetIds.map(id => GROCERY[id]), ...distract]);
  const cols4 = cards.length > 12;

  stage.render(`
    <p class="prompt">${esc(title)}</p>
    <p class="sub">기억나는 물건을 모두 누르세요 (${n}개)</p>
    <div class="grid-pick ${cols4 ? 'cols4' : ''}" id="pg">
      ${cards.map(c => `<button class="pick" type="button" data-id="${c.id}"><img src="${imgSrc(c.img)}" alt=""><small>${esc(c.n)}</small></button>`).join('')}
    </div>
    <div style="height:14px"></div>
    <button class="btn" type="button" data-go>다 골랐어요</button>
  `);
  const grid = stage.body.querySelector('#pg');
  grid.addEventListener('click', e => {
    const b = e.target.closest('.pick');
    if (b && !grid.dataset.locked) b.classList.toggle('sel');
  });
  await stage.click('[data-go]');
  grid.dataset.locked = '1';

  let hits = 0, fa = 0;
  grid.querySelectorAll('.pick').forEach(b => {
    const id = Number(b.dataset.id);
    const isT = targetIds.includes(id);
    const sel = b.classList.contains('sel');
    if (isT && sel) { hits++; b.classList.add('ok'); }
    else if (isT && !sel) b.classList.add('miss');
    else if (!isT && sel) { fa++; b.classList.add('wrong'); }
    b.classList.remove('sel');
  });
  if (hits === n && fa === 0) soundOk();
  const btn = stage.body.querySelector('[data-go]');
  btn.textContent = '결과 보기';
  stage.body.querySelector('.sub').innerHTML = '초록 = 맞힘 · 점선 = 놓친 물건 · 빨강 = 목록에 없던 물건';
  await stage.click('[data-go]');
  return { hits, fa, n };
}

async function sayOutLoud(stage, text) {
  stage.render(`
    <div class="grow stack" style="justify-content:center;display:flex;flex-direction:column">
      <div class="item-show"><div class="emo">🗣️</div></div>
      <p class="prompt">${text}</p>
      <p class="sub">보기 없이 먼저 떠올려 보는 것이 기억을 단단하게 만듭니다.<br>이야기를 되짚어 보세요.</p>
    </div>
    <button class="btn" type="button" data-go>다 말했어요</button>
  `);
  await stage.click('[data-go]');
}

export default {
  id: 'words',
  name: '장보기 기억',
  icon: '🛒',
  desc: '물건을 이야기로 엮어 외우고 나중에 다시 떠올리기',
  async run(stage) {
    const st = store.get();
    const n = Math.min(MAX_N, Math.max(MIN_N, st.levels.words.n));

    await stage.howto({
      title: '장보기 기억',
      steps: [
        `장 볼 물건 <b>${n}개</b>를 하나씩 보여드립니다.`,
        '물건들을 엮어 <b>엉뚱한 이야기</b>를 머릿속에 그려 보세요.',
        '다 보면 먼저 <b>소리 내어</b> 말해 보고, 그다음 보기에서 고릅니다.',
        '오늘 훈련 마지막에 <b>한 번 더</b> 물어볼 거예요.',
      ],
      tip: '예) <b>사과</b>가 굴러가다 <b>우산</b>에 부딪혔는데, 우산 속에서 <b>우유</b>가 쏟아졌다! — 장면이 생생하고 엉뚱할수록 오래 남습니다.',
    });

    const items = sample(GROCERY, n);
    for (let i = 0; i < n; i++) {
      const it = items[i];
      stage.render(`
        <div class="progress"><i style="width:${((i + 1) / n) * 100}%"></i></div>
        <p class="sub">${i + 1} / ${n}</p>
        <div class="grow" style="display:flex;align-items:center;justify-content:center">
          <div class="item-show"><img class="emo-img" src="${imgSrc(it.img)}" alt=""><div class="nm">${esc(it.n)}</div></div>
        </div>
        <p class="sub">${i === 0 ? '이야기의 시작!' : `앞의 ${esc(josa(items[i - 1].n, '와', '과'))} 어떻게 이어질까요?`}</p>
      `);
      await stage.sleep(SHOW_MS);
    }

    await sayOutLoud(stage, `방금 본 물건 ${n}개를<br>소리 내어 말해 보세요`);
    const ids = items.map(i => i.id);
    const r = await pickRound(stage, { title: '어떤 물건이 있었나요?', targetIds: ids });

    // 난이도 조절
    // 두 번 연속 완벽하면 하나 늘리고, 절반 넘게 놓치면 하나 줄인다
    let nextN = n;
    const perfect = r.hits === n && r.fa === 0;
    let streak = perfect ? (st.levels.words.streak || 0) + 1 : 0;
    if (streak >= 2) { nextN = n + 1; streak = 0; }
    else if (r.hits / n < 0.5) nextN = n - 1;
    st.levels.words = { n: Math.min(MAX_N, Math.max(MIN_N, nextN)), streak };
    st.pending = { ids, ts: Date.now(), date: store.todayKey() };
    store.addHistory('words', r.hits, { n, fa: r.fa });

    await stage.result({
      title: praise(r.hits / n),
      big: `${n}개 중 ${r.hits}개`,
      rows: r.fa ? [['목록에 없던 물건 고름', `${r.fa}개`]] : [],
      note: nextN > n ? '다음에는 물건이 하나 늘어납니다.' : '이 이야기를 잠깐 마음속에 간직해 두세요. 이따 다시 물어볼게요.',
    });
    return { metric: r.hits };
  },
};

// 지연 회상 — 다른 게임을 하고 난 뒤 (또는 나중에 홈 화면에서)
export async function runRecall(stage) {
  const st = store.get();
  const p = st.pending;
  if (!p) return null;
  const mins = Math.round((Date.now() - p.ts) / 60000);
  const when = p.date !== store.todayKey() ? '지난번에' : mins >= 60 ? `${Math.floor(mins / 60)}시간 전에` : mins >= 2 ? `${mins}분 전에` : '아까';
  stage.setTitle('다시 떠올리기');

  await sayOutLoud(stage, `${when} 외운 장보기 물건,<br>기억나세요? 소리 내어 말해 보세요`);
  const r = await pickRound(stage, { title: `${when} 외운 물건은?`, targetIds: p.ids });

  st.pending = null;
  store.addHistory('recall', r.hits, { n: r.n, fa: r.fa, mins });

  await stage.result({
    title: praise(r.hits / r.n),
    big: `${r.n}개 중 ${r.hits}개`,
    rows: [['외운 뒤 지난 시간', mins >= 60 ? `약 ${Math.floor(mins / 60)}시간` : `약 ${Math.max(1, mins)}분`]],
    note: '시간이 지난 뒤 다시 떠올리는 연습이 기억을 오래가게 합니다.',
  });
  return { metric: r.hits };
}
