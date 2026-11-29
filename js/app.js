import * as store from './store.js';
import { Stage, QuitError, esc, $ } from './ui.js';
import speed from './games/speed.js';
import words, { runRecall } from './games/words.js';
import locationGame from './games/location.js';
import sequence from './games/sequence.js';
import { runReview } from './games/cards.js';
import { ALL_IMAGES, imgSrc } from './items.js';

const GAMES = { words, location: locationGame, sequence, speed };
const GAME_ORDER = ['speed', 'words', 'location', 'sequence'];
const TILE = { speed: 'tile-speed', words: 'tile-words', location: 'obj-key', sequence: 'tile-sequence' };
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const view = $('#view');
let deferredInstall = null;

// ---------- 글자 크기 ----------
// 글자 크기 = 기본(131%) × 휴대폰 시스템 글자 크기 × 앱 안 설정(보통/크게/아주 크게)
// 안드로이드 크롬·삼성 인터넷은 시스템 글꼴 크기를 브라우저가 알아서 곱해 준다.
// 아이폰은 웹에 자동 적용이 안 되므로 -apple-system-body(다이내믹 타입) 크기를 재서 비율을 구한다.
function systemScale() {
  try {
    if (!CSS.supports('font', '-apple-system-body')) return 1;
    const probe = document.createElement('span');
    probe.style.cssText = 'font:-apple-system-body;position:absolute;visibility:hidden';
    probe.textContent = '가';
    document.body.appendChild(probe);
    const px = parseFloat(getComputedStyle(probe).fontSize) || 17;
    probe.remove();
    return Math.min(1.6, Math.max(0.9, px / 17));
  } catch { return 1; }
}
const SYS_SCALE = systemScale();
const TEXT_SCALES = [[1, '보통'], [1.15, '크게'], [1.3, '아주 크게']];

function applySettings() {
  const root = document.documentElement.style;
  root.setProperty('--sys', String(SYS_SCALE));
  root.setProperty('--user', String(store.get().settings.scale || 1));
}

// ---------- 공통 조각 ----------
const pic = (name, cls = '') => `<img class="${cls}" src="${imgSrc(name)}" alt="" draggable="false">`;

function habitsHtml(day) {
  return `<div class="habits">${store.HABITS.map(h => {
    const on = !!day.habits?.[h.id];
    return `<button class="habit" type="button" data-habit="${h.id}" aria-pressed="${on}">
      ${pic(h.img)}<span>${h.name}</span><i class="ck" aria-hidden="true">✓</i></button>`;
  }).join('')}</div>`;
}
function bindHabits(root, onChange) {
  root?.addEventListener('click', e => {
    const b = e.target.closest('[data-habit]');
    if (!b) return;
    b.setAttribute('aria-pressed', String(store.toggleHabit(b.dataset.habit)));
    onChange?.();
  });
}
const fmt = n => n.toLocaleString('ko-KR');
function scoreHtml() {
  const lv = store.levelOf();
  return `<a class="score" href="#records">
    ${pic(lv.img, 'score-img')}
    <span class="score-main"><b>${lv.name}</b><span>${fmt(lv.total)}점</span>
      ${lv.next ? `<i class="bar" aria-hidden="true"><i style="width:${Math.round(lv.progress * 100)}%"></i></i>` : ''}</span>
    <span class="score-week">이번 주<b>${fmt(store.weekScore())}</b></span>
  </a>`;
}
function weekDots() {
  const today = store.todayKey();
  const cells = [];
  for (let i = 6; i >= 0; i--) {
    const k = store.addDays(today, -i);
    const on = store.get().days[k]?.complete;
    cells.push(`<span class="wd ${on ? 'on' : ''} ${i === 0 ? 'today' : ''}"><b>${WEEK[store.keyToDate(k).getDay()]}</b><i></i></span>`);
  }
  return `<div class="week">${cells.join('')}</div>`;
}
function niceDate(d = new Date()) {
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`;
}
function minsAgo(ts) { return Math.round((Date.now() - ts) / 60000); }

// ---------- 게임 실행 ----------
async function withStage(title, fn) {
  const stage = new Stage();
  stage.open(title);
  try {
    await fn(stage);
  } catch (e) {
    if (!(e instanceof QuitError)) { console.error(e); alert('문제가 생겨 멈췄어요. 다시 해 주세요.'); }
  } finally {
    stage.close();
    render();
  }
}

function runDaily() {
  return withStage('오늘의 훈련', async stage => {
    const key = store.todayKey();
    const day = store.ensureDay(key);
    const levelBefore = store.levelOf().index;
    const total = day.plan.length;
    for (let i = 0; i < total; i++) {
      const gid = day.plan[i];
      if (day.done.includes(gid)) continue;
      stage.setTitle(`${i + 1}/${total} · ${GAMES[gid].name}`);
      await GAMES[gid].run(stage);
      store.markDone(gid, key);
    }
    if (store.needsRecall(day)) {
      stage.setTitle('다시 떠올리기');
      await runRecall(stage);
      store.markRecallDone(key);
    }
    const due = store.dueCards(key);
    if (due.length) {
      stage.setTitle('기억 카드');
      stage.render(`
        <div class="grow intro">${pic('tile-cards', 'intro-img')}<h1>기억 카드 ${due.length}장</h1><p>지금 볼까요?</p></div>
        <div class="row"><button class="btn ghost" type="button" data-skip>나중에</button><button class="btn" type="button" data-go>보기</button></div>
      `);
      const b = await stage.click('[data-go],[data-skip]');
      if (b.hasAttribute('data-go')) await runReview(stage);
    }
    stage.setTitle('오늘의 훈련');
    const lv = store.levelOf();
    if (lv.index > levelBefore) {
      stage.render(`
        <div class="grow intro">${pic(lv.img, 'intro-img')}<p class="result-title">한 단계 자랐어요</p><div class="result-big">${lv.name}</div></div>
        <button class="btn" type="button" data-go>확인</button>
      `);
      await stage.click('[data-go]');
    }
    stage.render(`
      <div class="grow">
        <div class="intro" style="padding-top:8px"><h1>오늘 훈련 끝</h1>
          <div class="result-big" id="today-pts">+${fmt(store.dayScore(key))}점</div>
          <p class="muted">오늘 하신 것도 눌러 주세요</p></div>
        <div id="habits">${habitsHtml(day)}</div>
      </div>
      <button class="btn" type="button" data-go>확인</button>
    `);
    bindHabits(stage.body.querySelector('#habits'), () => {
      stage.body.querySelector('#today-pts').textContent = `+${fmt(store.dayScore(key))}점`;
    });
    await stage.click('[data-go]');
  });
}

function runSingle(gid) {
  const g = GAMES[gid];
  return withStage(g.name, async stage => {
    await g.run(stage);
    store.markDone(gid);
  });
}
function runRecallOnly() {
  return withStage('다시 떠올리기', async stage => {
    await runRecall(stage);
    if (store.ensureDay().done.includes('words')) store.markRecallDone();
  });
}
function runCardsOnly() {
  return withStage('기억 카드', async stage => { await runReview(stage); });
}

// ---------- 화면: 오늘 ----------
function homeView() {
  const st = store.get();
  const day = store.ensureDay();
  const name = st.settings.name.trim();

  const plan = day.plan.map(gid => {
    const done = day.done.includes(gid);
    return `<li class="${done ? 'done' : ''}">${pic(TILE[gid])}<span>${GAMES[gid].name}</span><i class="ck" aria-label="${done ? '완료' : ''}">✓</i></li>`;
  }).join('');

  const main = day.complete
    ? '<p class="done-line">오늘 훈련 완료</p>'
    : `<button class="btn big" type="button" id="go-daily">${day.done.length ? '이어서 하기' : '시작하기'}</button>`;

  const extra = [];
  if (st.pending && !store.needsRecall(day) && (minsAgo(st.pending.ts) >= 3 || st.pending.date !== store.todayKey())) {
    extra.push('<button class="btn warm" type="button" id="go-recall">아까 외운 물건 떠올리기</button>');
  }
  const due = store.dueCards().length;
  if (due) extra.push(`<button class="btn secondary" type="button" id="go-cards">기억 카드 ${due}장</button>`);

  view.innerHTML = `
    <p class="h-date">${niceDate()}</p>
    <h1 class="h-title">${name ? `${esc(name)}, ` : ''}오늘의 훈련</h1>
    <div id="score">${scoreHtml()}</div>
    <ul class="plan">${plan}</ul>
    ${main}
    ${extra.length ? `<div class="stack" style="margin-top:12px">${extra.join('')}</div>` : ''}
    <h2 class="sec">오늘 한 일</h2>
    <div id="habits">${habitsHtml(day)}</div>
    <h2 class="sec">이번 주</h2>
    ${weekDots()}
  `;
  bindHabits($('#habits'), () => { $('#score').innerHTML = scoreHtml(); });
  $('#go-daily')?.addEventListener('click', runDaily);
  $('#go-recall')?.addEventListener('click', runRecallOnly);
  $('#go-cards')?.addEventListener('click', runCardsOnly);
}

// ---------- 화면: 게임 ----------
function gamesView() {
  const due = store.dueCards().length;
  view.innerHTML = `
    <h1 class="h-title">게임</h1>
    <div class="tiles-grid">
      ${GAME_ORDER.map(id => `<button class="tile" type="button" data-play="${id}">${pic(TILE[id])}<span>${GAMES[id].name}</span></button>`).join('')}
      <button class="tile" type="button" id="tile-cards">${pic('tile-cards')}<span>기억 카드${due ? ` <b class="badge">${due}</b>` : ''}</span></button>
    </div>
  `;
  view.querySelectorAll('[data-play]').forEach(b => b.addEventListener('click', () => runSingle(b.dataset.play)));
  $('#tile-cards').addEventListener('click', () => {
    if (due) runCardsOnly();
    else location.hash = '#cards';
  });
}

// ---------- 화면: 기록 ----------
function spark(values, lowerBetter = false) {
  if (values.length < 2) return '';
  const W = 120, H = 36, P = 4;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const x = i => P + (i * (W - P * 2)) / (values.length - 1);
  const y = v => { const r = (v - min) / span; return lowerBetter ? P + r * (H - P * 2) : H - P - r * (H - P * 2); };
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline class="ln" points="${pts}"/></svg>`;
}

function recordsView() {
  const rows = [
    { id: 'speed', name: '순간 포착', fmt: v => `${(v / 1000).toFixed(2)}초`, low: true },
    { id: 'words', name: '장보기 기억', fmt: v => `${v}개` },
    { id: 'recall', name: '다시 떠올리기', fmt: v => `${v}개` },
    { id: 'location', name: '어디 뒀더라', fmt: v => `${v}개` },
    { id: 'sequence', name: '순서 따라하기', fmt: v => `${v}칸` },
  ].map(r => {
    const vals = store.historyOf(r.id, 14).map(h => h.metric);
    if (!vals.length) return '';
    return `<li><span class="rn">${r.name}</span>${spark(vals, r.low)}<b>${r.fmt(vals[vals.length - 1])}</b></li>`;
  }).join('');
  const days = Object.values(store.get().days).filter(d => d.complete).length;

  view.innerHTML = `
    <h1 class="h-title">기록</h1>
    ${scoreHtml()}
    <div class="stat-row three">
      <div><b>${fmt(store.weekScore())}</b><span>이번 주 점수</span></div>
      <div><b>${days}</b><span>훈련한 날</span></div>
      <div><b>${store.streak()}</b><span>연속</span></div>
    </div>
    ${rows ? `<ul class="rec">${rows}</ul>` : '<p class="muted">게임을 하면 여기에 기록이 쌓여요.</p>'}
    <h2 class="sec">생활 습관 · 7일</h2>
    <ul class="rec">${store.HABITS.map(h => `<li>${pic(h.img, 'rec-ic')}<span class="rn">${h.name}</span><b>${store.habitCount(h.id, 7)}일</b></li>`).join('')}</ul>
  `;
}

// ---------- 화면: 기억 카드 관리 ----------
function cardsView() {
  const st = store.get();
  view.innerHTML = `
    <p><a href="#settings">← 설정</a></p>
    <h1 class="h-title">기억 카드</h1>
    <p class="muted">꼭 기억할 것을 적어 두면, 잊을 즈음 다시 물어봐요.</p>
    <form id="card-form" autocomplete="off" class="stack">
      <label class="field"><span>질문</span><input name="q" required maxlength="80" placeholder="큰손녀 이름은?"></label>
      <label class="field"><span>답</span><input name="a" required maxlength="80" placeholder="서윤이"></label>
      <button class="btn" type="submit">추가</button>
    </form>
    ${st.cards.length ? `<ul class="rec" style="margin-top:20px">${st.cards.map(c => `
      <li><span class="rn"><b>${esc(c.q)}</b><br><span class="muted">${esc(c.a)}</span></span>
      <button class="btn danger inline" type="button" data-del="${c.id}">삭제</button></li>`).join('')}</ul>` : ''}
  `;
  $('#card-form').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const q = String(f.get('q')).trim(), a = String(f.get('a')).trim();
    if (!q || !a) return;
    store.addCard(q, a);
    cardsView();
    $('#card-form input[name=q]').focus();
  });
  view.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.armed) { store.removeCard(b.dataset.del); cardsView(); return; }
    b.dataset.armed = '1';
    b.textContent = '정말요?';
    setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = '삭제'; } }, 3000);
  }));
}

// ---------- 화면: 설정 ----------
function settingsView() {
  const s = store.get().settings;
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  view.innerHTML = `
    <h1 class="h-title">설정</h1>

    <div class="set-list">
      <label class="set-row"><span>이름</span><input id="set-name" maxlength="12" placeholder="아버지" value="${esc(s.name)}"></label>
      <div class="set-row col"><span>글씨 크기</span>
        <div class="seg" id="set-scale">${TEXT_SCALES.map(([v, label]) => `<button type="button" data-scale="${v}" aria-pressed="${(s.scale || 1) === v}">${label}</button>`).join('')}</div>
      </div>
      <label class="set-row"><span>효과음</span><input type="checkbox" id="set-sound" ${s.sound ? 'checked' : ''}></label>
      <a class="set-row link" href="#cards"><span>기억 카드 관리</span><b>${store.get().cards.length}장 ›</b></a>
    </div>

    ${standalone ? '' : `<details class="more">
      <summary>홈 화면에 설치하기</summary>
      ${deferredInstall ? '<button class="btn" type="button" id="install">설치</button>' : ''}
      <p>갤럭시: 크롬 ⋮ 메뉴 → <b>홈 화면에 추가</b></p>
      <p>아이폰: 사파리 공유 버튼 → <b>홈 화면에 추가</b></p>
    </details>`}

    <details class="more">
      <summary>왜 이 게임들인가요</summary>
      <p><b>순간 포착</b> — 짧게 보고 알아보는 처리속도 훈련. 미국 ACTIVE 연구(65~94세)에서 10년 뒤 일상 기능이 더 잘 유지됐어요. 순발력 게임이 아니에요.</p>
      <p><b>장보기 기억</b> — 이야기로 엮어 외우고, 스스로 떠올리고, 시간이 지난 뒤 다시 떠올리기.</p>
      <p><b>어디 뒀더라</b> — 물건과 장소를 한 장면으로 묶는 연습.</p>
      <p><b>순서 따라하기</b> — 잠깐 붙잡아 두는 작업기억 훈련.</p>
      <p><b>기억 카드</b> — 맞힐수록 간격을 늘려 다시 묻는 방법. 기억이 약해진 분들께도 효과가 확인됐어요.</p>
      <p><b>생활 습관</b> — 운동·식사·두뇌 훈련을 함께 했을 때 효과가 가장 컸어요(FINGER 연구). 잘 안 들리면 청력 검사도 꼭 받아 보세요.</p>
      <p class="ref">Ball 2002 · Rebok 2014 · Edwards 2017 · Verhaeghen 1992 · Roediger & Karpicke 2006 · Karbach & Verhaeghen 2014 · Hopper 2005 · Ngandu 2015 · Livingston 2024</p>
    </details>

    <details class="more">
      <summary>진료가 필요할 때</summary>
      <p>최근 몇 달 사이 눈에 띄게 나빠졌다면 진료를 받아 보세요. 만 60세 이상은 <b>보건소 치매안심센터</b>에서 무료로 검사받을 수 있어요.</p>
    </details>

    <details class="more">
      <summary>기록 옮기기 · 지우기</summary>
      <div class="row wrap">
        <button class="btn secondary inline" type="button" id="backup">백업 저장</button>
        <label class="btn secondary inline" style="cursor:pointer">불러오기<input type="file" id="restore" accept="application/json,.json" hidden></label>
        <button class="btn danger inline" type="button" id="reset">모두 지우기</button>
      </div>
    </details>
  `;

  $('#install')?.addEventListener('click', async () => {
    deferredInstall.prompt();
    await deferredInstall.userChoice.catch(() => null);
    deferredInstall = null;
    settingsView();
  });
  $('#set-name').addEventListener('change', e => { store.get().settings.name = e.target.value.trim(); store.save(); });
  $('#set-scale').addEventListener('click', e => {
    const b = e.target.closest('[data-scale]');
    if (!b) return;
    store.get().settings.scale = Number(b.dataset.scale);
    store.save();
    applySettings();
    $('#set-scale').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  });
  $('#set-sound').addEventListener('change', e => { store.get().settings.sound = e.target.checked; store.save(); });
  $('#backup').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(store.get(), null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `기억훈련-백업-${store.todayKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  $('#restore').addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || typeof data !== 'object' || !data.levels) throw new Error('형식 오류');
      if (!confirm('지금 기록을 백업 파일로 바꿀까요?')) return;
      store.replaceAll(data);
      applySettings();
      location.hash = '#home';
    } catch {
      alert('이 파일은 불러올 수 없어요.');
    }
  });
  $('#reset').addEventListener('click', e => {
    const b = e.currentTarget;
    if (!b.dataset.armed) {
      b.dataset.armed = '1';
      b.textContent = '한 번 더 누르면 삭제';
      setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = '모두 지우기'; } }, 3000);
      return;
    }
    store.resetAll();
    applySettings();
    location.hash = '#home';
  });
}

// ---------- 라우터 ----------
const ROUTES = { home: homeView, games: gamesView, records: recordsView, settings: settingsView, help: settingsView, cards: cardsView };
const TAB_OF = { cards: 'settings', help: 'settings' };

function render() {
  const name = (location.hash || '#home').slice(1);
  (ROUTES[name] || homeView)();
  const tab = TAB_OF[name] || (ROUTES[name] ? name : 'home');
  document.querySelectorAll('.tabbar a').forEach(a => {
    if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', render);
// 자정이 지나거나 앱으로 돌아오면 '오늘'을 다시 그린다
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && $('#stage').hidden) render();
});
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredInstall = e;
  if (['#settings', '#help'].includes(location.hash)) settingsView();
});

applySettings();
render();

// 그림을 한 번씩 미리 받아 두면 서비스워커가 저장해서 오프라인·느린 망에서도 바로 뜬다
const warm = () => ALL_IMAGES.forEach(n => { const im = new Image(); im.src = imgSrc(n); });
(window.requestIdleCallback || (f => setTimeout(f, 1500)))(warm);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
