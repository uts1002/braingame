// 물건 어디 뒀더라 — 물건-장소 연합 기억 (장소법·심상 연결 전략)
import * as store from '../store.js';
import { BELONGINGS, PLACES } from '../items.js';
import { esc, sample, shuffle, soundOk, soundBad, praise, josa } from '../ui.js';

const MIN_K = 2;
const MAX_K = 8;

const placeCount = k => (k <= 3 ? 6 : k <= 5 ? 9 : 12);

function roomHtml(places, placed, { picking = false } = {}) {
  return `<div class="room ${picking ? 'picking' : ''}" style="grid-template-columns:repeat(3,1fr)">
    ${places.map(p => {
      const obj = placed.get(p.id);
      return `<button class="place ${obj ? 'has-obj' : ''}" type="button" data-place="${p.id}" ${picking ? '' : 'tabindex="-1"'}>
        ${obj ? `<span class="obj">${obj.e}</span>` : ''}
        <span class="pl-nm"><span class="pl-emo">${p.e}</span> ${esc(p.n)}</span>
      </button>`;
    }).join('')}
  </div>`;
}

export default {
  id: 'location',
  name: '물건 어디 뒀더라',
  icon: '🔑',
  desc: '집 안 어디에 물건을 뒀는지 기억하기',
  async run(stage) {
    const st = store.get();
    const k = Math.min(MAX_K, Math.max(MIN_K, st.levels.location.k));

    await stage.howto({
      title: '물건 어디 뒀더라',
      steps: [
        `집 안 여러 곳에 물건 <b>${k}개</b>가 놓여 있습니다.`,
        '어느 물건이 어디에 있는지 잘 봐 두세요.',
        '물건이 사라지면, 물건마다 <b>있던 자리</b>를 눌러 주세요.',
      ],
      tip: '물건과 장소를 하나의 장면으로 상상하세요. 예) "<b>소파</b>에 앉았더니 <b>안경</b>이 엉덩이에 깔렸다!" 평소에도 물건을 내려놓을 때 이렇게 한마디 해 보시면 도움이 됩니다.',
    });

    const places = sample(PLACES, placeCount(k));
    const objs = sample(BELONGINGS, k);
    const spots = sample(places, k);
    const placed = new Map(); // placeId -> obj
    const answer = new Map(); // objId -> placeId
    objs.forEach((o, i) => { placed.set(spots[i].id, o); answer.set(o.id, spots[i].id); });

    // 외우기 — 물건 1개당 3초 + 기본 3초, 다 외웠으면 먼저 넘어갈 수 있음
    const studyMs = 3000 + k * 3000;
    stage.render(`
      <p class="prompt">어디에 무엇이 있나요?</p>
      <div class="progress"><i id="bar" style="width:100%;transition:width ${studyMs}ms linear"></i></div>
      ${roomHtml(places, placed)}
      <div style="height:14px"></div>
      <button class="btn secondary" type="button" data-go>다 외웠어요</button>
    `);
    requestAnimationFrame(() => requestAnimationFrame(() => { const b = stage.body.querySelector('#bar'); if (b) b.style.width = '0%'; }));
    await stage.clickOrTimeout('[data-go]', studyMs);

    // 떠올리기
    let correct = 0;
    const order = shuffle(objs);
    for (let i = 0; i < order.length; i++) {
      const o = order[i];
      stage.render(`
        <div class="progress"><i style="width:${(i / order.length) * 100}%"></i></div>
        <div class="ask-obj"><div class="emo">${o.e}</div><p class="prompt" style="margin:0">${esc(josa(o.n, '는', '은'))} 어디 있었나요?</p></div>
        ${roomHtml(places, new Map(), { picking: true })}
      `);
      const btn = await stage.click('[data-place]');
      const pid = Number(btn.dataset.place);
      const ok = pid === answer.get(o.id);
      if (ok) { correct++; btn.classList.add('ok'); soundOk(); }
      else {
        btn.classList.add('wrong');
        stage.body.querySelector(`[data-place="${answer.get(o.id)}"]`)?.classList.add('answer');
        stage.body.querySelector('.ask-obj .prompt').innerHTML = '<span style="color:var(--bad)">초록 테두리 자리였어요</span>';
        soundBad();
      }
      stage.body.querySelectorAll('.place').forEach(p => (p.disabled = true));
      await stage.sleep(ok ? 700 : 1600);
    }

    let nextK = k;
    if (correct === k) nextK = k + 1;
    else if (correct / k < 0.5) nextK = k - 1;
    st.levels.location.k = Math.min(MAX_K, Math.max(MIN_K, nextK));
    store.addHistory('location', correct, { k });

    await stage.result({
      title: praise(correct / k),
      big: `${k}개 중 ${correct}개`,
      note: nextK > k ? '다음에는 물건이 하나 늘어납니다.' : '오늘 집에서 열쇠나 안경을 내려놓을 때도 장면을 떠올려 보세요.',
    });
    return { metric: correct };
  },
};
