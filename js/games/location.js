// 물건 어디 뒀더라 — 방 그림 속 물건-장소 연합 기억 (장소법·심상 연결 전략)
// 70대 기준: 물건 2개부터, 두 번 연속 다 맞혀야 하나 늘고, 절반 넘게 틀리면 하나 준다.
import * as store from '../store.js';
import { BELONGINGS, ROOMS, imgSrc } from '../items.js';
import { esc, sample, shuffle, soundOk, soundBad, praise, josa } from '../ui.js';

const MIN_K = 2;
const MAX_K = 6;

function sceneHtml(room, { placed = new Map(), picking = false, extraCls = '' } = {}) {
  let order = 0;
  const spots = room.spots.map(s => {
    const obj = placed.get(s.id);
    if (obj) {
      // 흰 원 배지 위에 물건 — 하나씩 차례로 튀어나온다
      return `<div class="scene-obj" style="left:${s.x}%;top:${s.y}%;animation-delay:${0.2 + 0.45 * order++}s" data-spot="${s.id}">
        <img src="${imgSrc(obj.img)}" alt="${esc(obj.n)}"><span class="tag">${esc(obj.n)}</span></div>`;
    }
    if (picking) {
      return `<button class="scene-spot" type="button" style="left:${s.x}%;top:${s.y}%" data-spot="${s.id}" aria-label="${esc(s.n)}">
        <span class="tag">${esc(s.n)}</span></button>`;
    }
    return '';
  }).join('');
  return `<div class="scene ${extraCls}"><img class="scene-bg" src="${imgSrc(room.img)}" alt="${esc(room.name)} 그림">${spots}</div>`;
}

export default {
  id: 'location',
  name: '어디 뒀더라',
  icon: '🔑',
  desc: '방 안 어디에 물건을 뒀는지 기억하기',
  async run(stage) {
    const st = store.get();
    const lv = st.levels.location;
    const k = Math.min(MAX_K, Math.max(MIN_K, lv.k));
    const room = shuffle(ROOMS.filter(r => r.id !== lv.lastRoom))[0] || ROOMS[0];

    await stage.howto({
      title: '어디 뒀더라',
      img: 'obj-key',
      lines: [`방에 물건 <b>${k}개</b>가 놓여 있어요.`, '어디 있었는지 맞혀 보세요.'],
    });

    const objs = sample(BELONGINGS, k);
    const spots = sample(room.spots, k);
    const placed = new Map();
    const answer = new Map();
    objs.forEach((o, i) => { placed.set(spots[i].id, o); answer.set(o.id, spots[i]); });

    // 외우기 — 기본 5초 + 물건당 5초, 다 외웠으면 먼저 넘어가기
    const studyMs = 5000 + k * 5000;
    stage.render(`
      <p class="prompt" style="margin-bottom:6px">어디에 무엇이 있나요?</p>
      <div class="progress"><i id="bar" style="width:100%;transition:width ${studyMs}ms linear"></i></div>
      ${sceneHtml(room, { placed, extraCls: 'study' })}
      <div style="height:12px"></div>
      <button class="btn secondary" type="button" data-go>다 외웠어요</button>
    `);
    requestAnimationFrame(() => requestAnimationFrame(() => { const b = stage.body.querySelector('#bar'); if (b) b.style.width = '0%'; }));
    await stage.clickOrTimeout('[data-go]', studyMs);

    // 떠올리기
    let correct = 0;
    const order = shuffle(objs);
    for (let i = 0; i < order.length; i++) {
      const o = order[i];
      const ans = answer.get(o.id);
      stage.render(`
        <div class="ask-obj row" style="justify-content:center">
          <img src="${imgSrc(o.img)}" alt="" style="width:3.4rem;height:3.4rem">
          <p class="prompt" style="margin:0" id="askq">${esc(josa(o.n, '는', '은'))} 어디 있었나요?</p>
        </div>
        ${sceneHtml(room, { picking: true, extraCls: 'picking' })}
        <p class="sub small" style="margin-top:8px">${i + 1} / ${order.length}</p>
      `);
      const btn = await stage.click('[data-spot]');
      const ok = Number(btn.dataset.spot) === ans.id;
      const scene = stage.body.querySelector('.scene');
      scene.querySelectorAll('.scene-spot').forEach(b => (b.disabled = true));
      const right = scene.querySelector(`[data-spot="${ans.id}"]`);
      right.classList.add('ok');
      right.innerHTML = `<img src="${imgSrc(o.img)}" alt=""><span class="tag">${esc(ans.n)}</span>`;
      if (ok) { correct++; soundOk(); stage.body.querySelector('#askq').innerHTML = '<span style="color:var(--good)">맞았어요!</span>'; }
      else {
        btn.classList.add('wrong');
        stage.body.querySelector('#askq').innerHTML = `<span style="color:var(--bad)">${esc(ans.n)}에 있었어요</span>`;
        soundBad();
      }
      await stage.sleep(ok ? 900 : 2000);
    }

    const perfect = correct === k;
    let streak = perfect ? (lv.streak || 0) + 1 : 0;
    let nextK = k;
    if (streak >= 2) { nextK = k + 1; streak = 0; }
    else if (correct / k < 0.5) nextK = k - 1;
    st.levels.location = { k: Math.min(MAX_K, Math.max(MIN_K, nextK)), streak, lastRoom: room.id };
    store.addHistory('location', correct, { k, room: room.id });

    await stage.result({
      title: praise(correct / k),
      big: `${k}개 중 ${correct}개`,
      note: nextK > k ? '다음엔 물건이 하나 늘어요' : '',
    });
    return { metric: correct };
  },
};
