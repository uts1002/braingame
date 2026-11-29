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
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const view = $('#view');
let deferredInstall = null;

// ---------- 공통 ----------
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
export const TEXT_SCALES = [[1, '보통'], [1.15, '크게'], [1.3, '아주 크게']];

function applySettings() {
  const root = document.documentElement.style;
  root.setProperty('--sys', String(SYS_SCALE));
  root.setProperty('--user', String(store.get().settings.scale || 1));
}

// 매일 바뀌는 뇌 건강 한마디
const TIPS = [
  ['🚶', '빠르게 걷기를 1년 꾸준히 한 노인들은 기억을 맡는 뇌 부위(해마)가 오히려 커졌다는 연구가 있어요.'],
  ['😴', '자는 동안 뇌는 낮에 익힌 것을 정리해 저장합니다. 낮잠은 30분 이내가 좋아요.'],
  ['💬', '사람들과 자주 어울리는 것은 치매 위험을 낮추는 생활 습관으로 꼽힙니다. 오늘 반가운 사람에게 전화 한 통 어떠세요?'],
  ['👂', 'TV 소리를 키운다는 말을 듣거나 말을 자주 되물으신다면 청력 검사를 받아 보세요. 난청을 방치하면 뇌가 쓰는 자극이 줄어듭니다.'],
  ['👓', '눈이 침침하면 안과 검진을 받으세요. 잘 보이는 것도 뇌 건강에 중요합니다.'],
  ['🩺', '혈압·혈당·콜레스테롤 관리는 뇌혈관을 지키는 일입니다. 약은 꾸준히 드세요.'],
  ['🥗', '채소·생선·콩·견과류를 자주, 짜고 단 음식은 줄이는 식사가 뇌에도 좋습니다.'],
  ['🌱', '새로운 것을 배우는 것(악기, 외국어, 새 길로 산책하기)도 뇌에 좋은 자극이 됩니다.'],
  ['🚭', '담배는 끊고, 술은 줄이는 것이 뇌를 지키는 방법입니다.'],
];
function tipOfDay() {
  const i = ((store.dayIndex(store.todayKey()) % TIPS.length) + TIPS.length) % TIPS.length;
  return TIPS[i];
}

function habitsHtml(day) {
  return store.HABITS.map(h => {
    const on = !!day.habits?.[h.id];
    return `<button class="habit" type="button" data-habit="${h.id}" aria-pressed="${on}">
      <span class="hi" aria-hidden="true">${h.icon}</span><span>${h.name}</span><span class="ck" aria-hidden="true">${on ? '✓' : ''}</span>
    </button>`;
  }).join('');
}
function bindHabits(root) {
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-habit]');
    if (!b) return;
    const on = store.toggleHabit(b.dataset.habit);
    b.setAttribute('aria-pressed', String(on));
    b.querySelector('.ck').textContent = on ? '✓' : '';
  });
}
function niceDate(d = new Date()) {
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`;
}
function greeting() {
  const h = new Date().getHours();
  const g = h < 11 ? '좋은 아침이에요' : h < 17 ? '좋은 오후예요' : '편안한 저녁이에요';
  const name = store.get().settings.name.trim();
  return name ? `${esc(name)}, ${g}` : g;
}
function minsAgo(ts) { return Math.round((Date.now() - ts) / 60000); }

// ---------- 게임 실행 ----------
async function withStage(title, fn) {
  const stage = new Stage();
  stage.open(title);
  try {
    await fn(stage);
  } catch (e) {
    if (!(e instanceof QuitError)) { console.error(e); alert('문제가 생겨 훈련을 멈췄어요. 다시 시도해 주세요.'); }
  } finally {
    stage.close();
    render();
  }
}

async function interstitial(stage, { step, total, title, desc, icon, button = '시작하기' }) {
  stage.setTitle('오늘의 훈련');
  stage.render(`
    <div class="grow" style="display:flex;flex-direction:column;justify-content:center;text-align:center">
      ${step ? `<p class="muted">오늘의 훈련 ${step} / ${total}</p>` : ''}
      <div style="font-size:4rem;line-height:1.2">${icon}</div>
      <h1>${esc(title)}</h1>
      <p class="muted">${esc(desc)}</p>
    </div>
    <button class="btn" type="button" data-go>${esc(button)}</button>
  `);
  await stage.click('[data-go]');
}

function runDaily() {
  return withStage('오늘의 훈련', async stage => {
    const key = store.todayKey();
    const day = store.ensureDay(key);
    const total = day.plan.length;
    for (let i = 0; i < total; i++) {
      const gid = day.plan[i];
      if (day.done.includes(gid)) continue;
      const g = GAMES[gid];
      await interstitial(stage, { step: i + 1, total, title: g.name, desc: g.desc, icon: g.icon });
      stage.setTitle(g.name);
      await g.run(stage);
      store.markDone(gid, key);
    }
    if (store.needsRecall(day)) {
      await interstitial(stage, { title: '마지막으로 하나 더', desc: '아까 외운 장보기 물건을 다시 떠올려 볼까요?', icon: '🛒', button: '떠올려 보기' });
      await runRecall(stage);
      store.markRecallDone(key);
    }
    const due = store.dueCards(key);
    if (due.length) {
      stage.setTitle('오늘의 훈련');
      stage.render(`
        <div class="grow" style="display:flex;flex-direction:column;justify-content:center;text-align:center">
          <div style="font-size:4rem;line-height:1.2">📌</div>
          <h1>꼭 기억할 것 ${due.length}장</h1>
          <p class="muted">1분이면 끝나요. 지금 복습할까요?</p>
        </div>
        <div class="row"><button class="btn ghost" type="button" data-skip>나중에</button><button class="btn" type="button" data-go>복습하기</button></div>
      `);
      const b = await stage.click('[data-go],[data-skip]');
      if (b.hasAttribute('data-go')) await runReview(stage);
    }
    stage.setTitle('오늘의 훈련');
    const s = store.streak();
    stage.render(`
      <div class="grow">
        <div class="done-banner">
          <div class="big">🌿</div>
          <h1>오늘 게임 끝!</h1>
          <p class="muted">${s >= 2 ? `<b>${s}일 연속</b>으로 하셨어요. ` : ''}</p>
        </div>
        <div class="card">
          <h3>게임만큼 중요한 생활 습관</h3>
          <p class="muted small">기억력 연구에서 효과가 가장 컸던 건 게임과 생활 습관을 <b>함께</b> 한 경우였어요. 오늘 하신 것을 눌러 주세요. 저녁에 다시 체크하셔도 돼요.</p>
          <div id="habits">${habitsHtml(day)}</div>
        </div>
      </div>
      <button class="btn" type="button" data-go>처음 화면으로</button>
    `);
    bindHabits(stage.body.querySelector('#habits'));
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
    const day = store.ensureDay();
    if (day.done.includes('words')) store.markRecallDone();
  });
}

function runCardsOnly() {
  return withStage('꼭 기억할 것', async stage => { await runReview(stage); });
}

// ---------- 화면: 오늘 ----------
function streakHtml() {
  const st = store.get();
  const today = store.todayKey();
  const cells = [];
  for (let i = 13; i >= 0; i--) {
    const k = store.addDays(today, -i);
    const d = store.keyToDate(k);
    const on = st.days[k]?.complete;
    cells.push(`<div class="d ${on ? 'on' : ''} ${i === 0 ? 'today' : ''}" title="${k}">${d.getDate()}</div>`);
  }
  const heads = [];
  for (let i = 6; i >= 0; i--) heads.push(WEEK[store.keyToDate(store.addDays(today, -i)).getDay()]);
  return `<div class="streak-head">${heads.map(h => `<span>${h}</span>`).join('')}</div><div class="streak">${cells.join('')}</div>`;
}

function homeView() {
  const st = store.get();
  const day = store.ensureDay();
  const doneCount = day.done.length;
  const items = day.plan.map((gid, i) => {
    const g = GAMES[gid];
    const done = day.done.includes(gid);
    return `<li class="${done ? 'done' : ''}"><span class="num">${done ? '✓' : i + 1}</span>
      <div><div class="gname">${g.name}</div><div class="gdesc">${g.desc}</div></div></li>`;
  }).join('');

  let mainBtn;
  if (day.complete) {
    mainBtn = `<div class="done-banner"><div class="big">🌿</div><b>오늘 훈련을 마치셨어요!</b><p class="muted small">더 하고 싶으시면 '게임' 메뉴에서 골라 하세요.</p></div>`;
  } else {
    mainBtn = `<button class="btn" type="button" id="go-daily">${doneCount ? '이어서 하기' : '오늘의 훈련 시작'}</button>
      <p class="center muted small" style="margin:8px 0 0">약 10분 걸려요</p>`;
  }

  // 홈에서 따로 보여줄 '나중에 떠올리기' (오늘의 훈련 흐름이 처리하지 않는 경우만)
  let recallCard = '';
  if (st.pending && !store.needsRecall(day)) {
    const m = minsAgo(st.pending.ts);
    if (m >= 3 || st.pending.date !== store.todayKey()) {
      recallCard = `<div class="card notice"><h3>🛒 아까 외운 물건, 기억나세요?</h3>
        <p class="muted small">시간이 지난 뒤 다시 떠올리면 기억이 더 오래갑니다.</p>
        <button class="btn warm inline" type="button" id="go-recall">떠올려 보기</button></div>`;
    }
  }

  const due = store.dueCards();
  let cardsCard = '';
  if (due.length) {
    cardsCard = `<div class="card"><h3>📌 꼭 기억할 것 · 복습 ${due.length}장</h3>
      <p class="muted small">가족이 등록해 둔 중요한 정보예요.</p>
      <button class="btn secondary inline" type="button" id="go-cards">복습하기</button></div>`;
  } else if (!st.cards.length) {
    cardsCard = `<div class="card"><h3>📌 꼭 기억할 것</h3>
      <p class="muted small">손주 이름, 약 먹는 시간, 다니는 병원처럼 꼭 기억하고 싶은 것을 등록하면, 잊어버릴 즈음에 다시 물어봐 드려요.</p>
      <a class="btn secondary inline" href="#cards">등록하러 가기</a></div>`;
  }

  view.innerHTML = `
    <div class="hello-date">${niceDate()}</div>
    <div class="hello">${greeting()}</div>
    <section class="card">
      <h2>오늘의 훈련</h2>
      <ul class="today-list">${items}</ul>
      ${mainBtn}
    </section>
    ${recallCard}
    <section class="card">
      <h2>오늘의 뇌 건강 습관</h2>
      <p class="muted small">게임과 함께 하면 효과가 가장 커요. 하신 것을 눌러 주세요.</p>
      <div id="habits">${habitsHtml(day)}</div>
      <div class="tip"><span aria-hidden="true">${tipOfDay()[0]}</span> ${tipOfDay()[1]}</div>
    </section>
    ${cardsCard}
    <section class="card">
      <div class="row"><h3 style="margin:0">최근 2주</h3><span class="spacer"></span>
        ${store.streak() ? `<span class="pill">${store.streak()}일 연속</span>` : ''}</div>
      ${streakHtml()}
    </section>
  `;
  bindHabits($('#habits'));
  $('#go-daily')?.addEventListener('click', runDaily);
  $('#go-recall')?.addEventListener('click', runRecallOnly);
  $('#go-cards')?.addEventListener('click', runCardsOnly);
}

// ---------- 화면: 게임 목록 ----------
function gamesView() {
  const st = store.get();
  const lv = st.levels;
  const levelText = {
    speed: `${lv.speed.stage}단계 · 시작 속도 ${lv.speed.ms}ms`,
    words: `물건 ${lv.words.n}개`,
    location: `물건 ${lv.location.k}개`,
    sequence: `${lv.sequence.span}칸부터`,
  };
  view.innerHTML = `
    <h1>게임</h1>
    <p class="muted">오늘의 훈련 말고도 원하는 게임을 골라 할 수 있어요. 실력에 맞춰 난이도가 저절로 바뀝니다.</p>
    ${GAME_ORDER.map(id => {
      const g = GAMES[id];
      return `<div class="card game-item">
        <div class="gi-icon" aria-hidden="true">${g.icon}</div>
        <div style="flex:1">
          <h3>${g.name}</h3>
          <p class="muted small" style="margin-bottom:6px">${g.desc}</p>
          <span class="pill">${levelText[id]}</span>
          <div style="height:10px"></div>
          <button class="btn inline" type="button" data-play="${id}">하기</button>
        </div>
      </div>`;
    }).join('')}
    <div class="card game-item">
      <div class="gi-icon" aria-hidden="true">📌</div>
      <div style="flex:1">
        <h3>꼭 기억할 것</h3>
        <p class="muted small" style="margin-bottom:6px">등록한 카드 ${st.cards.length}장 · 오늘 복습 ${store.dueCards().length}장</p>
        <div class="row wrap">
          ${store.dueCards().length ? '<button class="btn inline" type="button" id="play-cards">복습하기</button>' : ''}
          <a class="btn secondary inline" href="#cards">카드 관리</a>
        </div>
      </div>
    </div>
  `;
  view.querySelectorAll('[data-play]').forEach(b => b.addEventListener('click', () => runSingle(b.dataset.play)));
  $('#play-cards')?.addEventListener('click', runCardsOnly);
}

// ---------- 화면: 기록 ----------
function spark(values, { lowerBetter = false, unit = '' } = {}) {
  if (values.length < 2) return '<p class="muted small">두 번 이상 하면 그래프가 그려져요.</p>';
  const W = 320, H = 120, P = 22;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const x = i => P + (i * (W - P * 2)) / (values.length - 1);
  const y = v => {
    const r = (v - min) / span;
    return lowerBetter ? P + r * (H - P * 2) : H - P - r * (H - P * 2);
  };
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = values[values.length - 1];
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 기록 그래프">
    <line class="ax" x1="${P}" y1="${H - 4}" x2="${W - P}" y2="${H - 4}"/>
    <polyline class="ln" points="${pts}"/>
    ${values.map((v, i) => `<circle class="pt" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${i === values.length - 1 ? 5 : 3}"/>`).join('')}
    <text x="${W - P}" y="14" text-anchor="end">최근 ${last}${unit}</text>
  </svg>`;
}

function recordsView() {
  const st = store.get();
  const days = Object.values(st.days).filter(d => d.complete).length;
  const sections = [
    { id: 'speed', title: '⚡ 순간 포착', unit: 'ms', lowerBetter: true, note: '알아보는 데 필요한 시간 · <b>낮을수록 좋아요</b>' },
    { id: 'words', title: '🛒 장보기 기억', unit: '개', note: '바로 떠올린 물건 수' },
    { id: 'recall', title: '🛒 다시 떠올리기', unit: '개', note: '시간이 지난 뒤 떠올린 물건 수' },
    { id: 'location', title: '🔑 물건 어디 뒀더라', unit: '개', note: '자리를 맞힌 물건 수' },
    { id: 'sequence', title: '🔢 순서 따라하기', unit: '칸', note: '맞힌 가장 긴 순서' },
  ];
  view.innerHTML = `
    <h1>기록</h1>
    <div class="card"><div class="result-row"><span>훈련을 마친 날</span><b>${days}일</b></div>
      <div class="result-row"><span>연속 기록</span><b>${store.streak()}일</b></div></div>
    <div class="card"><h3>생활 습관 · 최근 7일</h3>
      ${store.HABITS.map(h => {
        const n = store.habitCount(h.id, 7);
        return `<div class="result-row"><span>${h.icon} ${h.name}</span><b>${n}일</b></div>`;
      }).join('')}
      <p class="muted small" style="margin:8px 0 0">걷기는 주 5일 이상을 목표로 해 보세요.</p>
    </div>
    ${sections.map(s => {
      const h = store.historyOf(s.id, 20);
      const vals = h.map(x => x.metric);
      return `<div class="card"><h3>${s.title}</h3><p class="muted small" style="margin:0">${s.note} · ${h.length}회</p>${spark(vals, s)}</div>`;
    }).join('')}
    <p class="muted small">점수는 그날 컨디션·잠·기분에 따라 오르내리는 게 정상입니다. 하루하루보다 몇 주 동안의 흐름을 보세요. 난이도가 올라가면 점수가 잠깐 내려갈 수도 있어요.</p>
  `;
}

// ---------- 화면: 꼭 기억할 것 관리 ----------
function cardsView() {
  const st = store.get();
  view.innerHTML = `
    <p><a href="#games">← 게임으로</a></p>
    <h1>꼭 기억할 것</h1>
    <p class="muted">자꾸 잊어버리는 중요한 정보를 질문과 답으로 적어 두세요. 맞힐수록 1일 → 2일 → 4일 → 1주 → 2주 → 한 달 간격으로 다시 물어봅니다. 이런 '간격 반복 떠올리기'는 기억이 약해진 분들께도 효과가 확인된 방법이에요.</p>
    <form class="card" id="card-form" autocomplete="off">
      <label class="field"><span>질문</span><input name="q" required maxlength="80" placeholder="예) 큰손녀 이름은?"></label>
      <label class="field"><span>답</span><input name="a" required maxlength="80" placeholder="예) 서윤이 (2019년생)"></label>
      <button class="btn" type="submit">추가하기</button>
    </form>
    <div class="card">
      <h3>등록된 카드 ${st.cards.length}장</h3>
      ${st.cards.length ? st.cards.map(c => `
        <div class="card-row">
          <div style="flex:1"><div class="q">${esc(c.q)}</div><div class="a">${esc(c.a)} · 다음 복습 ${c.due.slice(5).replace('-', '/')}</div></div>
          <button class="btn danger inline" type="button" data-del="${c.id}" aria-label="삭제">삭제</button>
        </div>`).join('') : '<p class="muted small">아직 없어요. 이런 것들을 추천해요: 가족 이름·생일, 약 먹는 시간, 자주 가는 병원 이름, 주차한 층, 자주 연락할 사람.</p>'}
    </div>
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
    b.textContent = '정말 삭제';
    setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = '삭제'; } }, 3000);
  }));
}

// ---------- 화면: 도움말·설정 ----------
function helpView() {
  const s = store.get().settings;
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  view.innerHTML = `
    <h1>도움말</h1>

    <section class="card">
      <h2>이렇게 쓰세요</h2>
      <p>하루에 한 번, <b>오늘의 훈련</b>(약 10분)만 하시면 됩니다. 매일 <b>순간 포착</b> 1판과, 번갈아 나오는 <b>기억 게임</b> 1판을 합니다. 장보기 기억을 한 날은 마지막에 외운 물건을 한 번 더 떠올립니다.</p>
      <p class="muted small" style="margin:0">모든 게임은 잘하면 어려워지고, 어려우면 쉬워져서 늘 '조금 어려운' 정도를 유지합니다. 그 수준이 가장 훈련 효과가 좋습니다.</p>
    </section>

    ${standalone ? '' : `<section class="card">
      <h2>휴대폰 홈 화면에 앱으로 설치</h2>
      ${deferredInstall ? '<button class="btn" type="button" id="install">지금 설치하기</button><div style="height:10px"></div>' : ''}
      <p class="small"><b>갤럭시(크롬)</b>: 오른쪽 위 ⋮ 메뉴 → <b>홈 화면에 추가</b> 또는 <b>앱 설치</b></p>
      <p class="small"><b>갤럭시(삼성 인터넷)</b>: 아래 ≡ 메뉴 → <b>현재 페이지 추가</b> → 홈 화면</p>
      <p class="small" style="margin:0"><b>아이폰(사파리)</b>: 아래 공유 버튼(□↑) → <b>홈 화면에 추가</b></p>
    </section>`}

    <section class="card evidence">
      <h2>어떤 근거로 만들었나요?</h2>
      <h3>⚡ 순간 포착 — 처리속도 훈련</h3>
      <p class="small">미국 ACTIVE 연구(65~94세 2,800여 명, 평균 70대 중반)에서 이런 '짧게 보고 알아맞히기' 속도 훈련을 받은 그룹은 10년 뒤까지 일상 기능이 더 잘 유지되었고, 후속 분석에서는 치매 진단 위험이 더 낮게 나타났습니다. 연구에서 효과가 확인된 훈련 중 근거가 가장 강한 편이라 매일 넣었습니다.</p>
      <p class="small"><b>빨리 누르는 순발력 게임이 아닙니다.</b> 답은 천천히 골라도 되고, '얼마나 짧게 보고도 알아보는가'만 잽니다. 가운데 그림만 맞히는 1단계부터 시작해, 잘하게 되면 바깥 별 찾기가 더해집니다.</p>
      <p class="ref">Ball et al., JAMA 2002 · Rebok et al., J Am Geriatr Soc 2014 · Edwards et al., Alzheimer's & Dementia: TRCI 2017</p>
      <h3>🛒 장보기 기억 — 기억 전략 + 떠올리기 연습</h3>
      <p class="small">이야기·장면으로 엮는 기억술(정교화)은 노인 대상 메타분석에서 기억 성적을 꾸준히 높였습니다. 또 보기 없이 <b>스스로 떠올려 보는 것</b>(인출 연습)은 다시 읽는 것보다 훨씬 오래 남고, 시간을 두고 다시 떠올리면 효과가 더 커집니다.</p>
      <p class="ref">Verhaeghen et al., Psychol Aging 1992 · Roediger & Karpicke, Psychol Sci 2006 · Karpicke & Roediger, Science 2008</p>
      <h3>🔑 물건 어디 뒀더라 — 장소와 연결하기</h3>
      <p class="small">'어디 뒀는지'를 잊는 것은 물건과 장소를 묶는 연합 기억이 약해져서인 경우가 많습니다. 물건을 장소와 하나의 장면으로 상상하는 전략(장소법·심상 연결)은 고령자에게도 효과가 보고되어 있고, 일상에서 바로 써먹을 수 있습니다.</p>
      <p class="ref">Gross et al., Aging Ment Health 2012 (기억 훈련 메타분석)</p>
      <h3>🔢 순서 따라하기 — 작업기억</h3>
      <p class="small">잠깐 머릿속에 붙잡아 두는 힘(작업기억)을 훈련합니다. 같은 종류의 과제 실력은 확실히 오르지만, 다른 능력까지 넓게 좋아지는지는 연구마다 결과가 엇갈립니다. 그래서 하루 기억 게임 중 하나로만 넣었습니다.</p>
      <p class="ref">Karbach & Verhaeghen, Psychol Sci 2014</p>
      <h3>📌 꼭 기억할 것 — 간격 반복 떠올리기</h3>
      <p class="small">맞힐수록 간격을 늘려 다시 묻는 방법으로, 경도인지장애·치매가 있는 분들도 특정 정보(가족 이름, 약속 등)를 익히는 데 효과가 반복 확인되었습니다.</p>
      <p class="ref">Camp et al., 1996 · Hopper et al., J Med Speech Lang Pathol 2005 (체계적 고찰)</p>
    </section>

    <section class="card">
      <h2>게임 + 생활 습관을 함께</h2>
      <p class="small">게임은 '훈련한 능력'을 확실히 높여 주지만, 게임만으로 기억력 전체가 좋아진다고 장담할 수는 없습니다. 연구에서 가장 효과가 컸던 것은 <b>여러 가지를 함께</b> 한 경우입니다(핀란드 FINGER 연구: 운동·식사·두뇌 훈련·혈관 위험 관리를 2년간 함께 → 인지 기능 유지). 그래서 '오늘' 화면에서 매일 생활 습관도 함께 체크합니다.</p>
      <ul class="small">
        <li><b>몸 움직이기</b> — 빠르게 걷기 하루 30분, 주 5일</li>
        <li><b>잠</b> — 하루 7시간 안팎, 코골이가 심하면 수면무호흡 검사</li>
        <li><b>사람 만나기</b> — 대화·모임·전화가 뇌를 많이 씁니다</li>
        <li><b>잘 듣고 잘 보기</b> — 난청·시력 저하는 치매 위험 요인입니다</li>
        <li><b>혈압·혈당·콜레스테롤</b> 관리, 금연, 술 줄이기</li>
      </ul>
      <p class="ref">Ngandu et al., Lancet 2015 (FINGER) · Livingston et al., Lancet 2024 (치매 위험요인 14가지)</p>
    </section>

    <section class="card">
      <h2>👂 듣기 점검</h2>
      <p class="small">아래 중 하나라도 해당되면 이비인후과에서 청력 검사를 받아 보세요. 난청은 고칠 수 있는 치매 위험 요인 중 영향이 큰 편이고, 보청기를 쓰면 뇌에 들어오는 자극이 다시 늘어납니다.</p>
      <ul class="small" style="margin-bottom:0">
        <li>TV 소리가 크다는 말을 가족에게 듣는다</li>
        <li>말을 자주 되묻거나, 대답이 엉뚱하다는 말을 듣는다</li>
        <li>식당처럼 시끄러운 곳에서 대화를 알아듣기 힘들다</li>
      </ul>
    </section>

    <section class="card">
      <h2>진료가 필요한 경우</h2>
      <p class="small" style="margin:0">기억력이 <b>최근 몇 달 사이 눈에 띄게</b> 나빠졌다면 꼭 진료를 받아 보세요. 갑상선·비타민 B12 부족, 우울, 약 부작용처럼 치료하면 좋아지는 원인도 많습니다. <b>만 60세 이상은 가까운 보건소 치매안심센터에서 무료로 인지 선별검사</b>를 받을 수 있습니다.</p>
    </section>

    <section class="card">
      <h2>설정</h2>
      <label class="field"><span>부르는 이름 (인사말에 표시)</span><input id="set-name" maxlength="12" placeholder="예) 아버지" value="${esc(s.name)}"></label>
      <div class="field"><span>글씨 크기</span>
        <div class="seg" id="set-scale">${TEXT_SCALES.map(([v, label]) => `<button type="button" data-scale="${v}" aria-pressed="${(s.scale || 1) === v}">${label}</button>`).join('')}</div>
        <p class="muted small" style="margin:6px 0 0">휴대폰 설정의 글자 크기를 키우면 앱 글씨도 함께 커집니다. 여기서 한 번 더 키울 수 있어요.</p>
      </div>
      <label class="switch"><span>효과음</span><input type="checkbox" id="set-sound" ${s.sound ? 'checked' : ''}></label>
    </section>

    <section class="card">
      <h2>기록 옮기기</h2>
      <p class="muted small">기록은 이 휴대폰 안에만 저장됩니다. 휴대폰을 바꿀 때는 백업 파일을 저장해 새 휴대폰에서 불러오세요.</p>
      <div class="row wrap">
        <button class="btn secondary inline" type="button" id="backup">백업 파일 저장</button>
        <label class="btn secondary inline" style="cursor:pointer">불러오기<input type="file" id="restore" accept="application/json,.json" hidden></label>
      </div>
      <div style="height:14px"></div>
      <button class="btn danger inline" type="button" id="reset">모든 기록 지우기</button>
    </section>
    <p class="center muted small">매일 기억 훈련 · v1</p>
  `;

  $('#install')?.addEventListener('click', async () => {
    deferredInstall.prompt();
    await deferredInstall.userChoice.catch(() => null);
    deferredInstall = null;
    helpView();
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
      if (!confirm('지금 기록을 백업 파일 내용으로 바꿀까요?')) return;
      store.replaceAll(data);
      applySettings();
      alert('불러왔어요.');
      location.hash = '#home';
    } catch {
      alert('이 파일은 불러올 수 없어요.');
    }
  });
  $('#reset').addEventListener('click', e => {
    const b = e.currentTarget;
    if (!b.dataset.armed) {
      b.dataset.armed = '1';
      b.textContent = '정말 지울까요? 한 번 더 누르세요';
      setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = '모든 기록 지우기'; } }, 3000);
      return;
    }
    store.resetAll();
    applySettings();
    location.hash = '#home';
  });
}

// ---------- 라우터 ----------
const ROUTES = { home: homeView, games: gamesView, records: recordsView, help: helpView, cards: cardsView };

function render() {
  const name = (location.hash || '#home').slice(1);
  const fn = ROUTES[name] || homeView;
  fn();
  const tab = name === 'cards' ? 'games' : (ROUTES[name] ? name : 'home');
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
  if ((location.hash || '#home') === '#help') helpView();
});

applySettings();
render();

// 그림을 한 번씩 미리 받아 두면 서비스워커가 저장해서 오프라인·느린 망에서도 바로 뜬다
const warm = () => ALL_IMAGES.forEach(n => { const im = new Image(); im.src = imgSrc(n); });
(window.requestIdleCallback || (f => setTimeout(f, 1500)))(warm);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
