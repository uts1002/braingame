// 로컬 저장소 — 아버지 휴대폰 한 대에서만 쓰는 앱이므로 서버 없이 localStorage에 둔다.
const KEY = 'braingame.v1';

// 매일 번갈아 나오는 기억 게임 (처리속도 훈련 '순간 포착'은 매일 함께)
export const MEMORY_ROTATION = ['words', 'location', 'sequence'];

function defaults() {
  return {
    v: 2,
    settings: { name: '', scale: 1, sound: true },
    levels: {
      // 시작값 — 2차 조정(너무 쉽다는 피드백): 조금 높게 시작해서 성공하면 바로 오른다
      speed: { ms: 500, stage: 0 },
      words: { n: 5, streak: 0 },
      location: { k: 3, streak: 0 },
      sequence: { span: 3 },
    },
    history: [], // {date, ts, game, metric, detail}
    days: {},    // 'YYYY-MM-DD' -> {plan:[], done:[], recallDone, complete}
    pending: null, // 장보기 목록 나중에 떠올리기 {ids:[], ts, date}
    cards: [],   // 꼭 기억할 것 {id, q, a, box, due}
  };
}

function merge(base, saved) {
  if (!saved || typeof saved !== 'object') return base;
  const out = { ...base, ...saved };
  out.settings = { ...base.settings, ...(saved.settings || {}) };
  if (saved.settings?.big && !saved.settings?.scale) out.settings.scale = 1.15; // 옛 '글씨 크게' 설정
  delete out.settings.big;
  // v1 → v2: 난이도를 올리면서, 이미 저장된 낮은 단계도 새 시작값까지 끌어올린다
  if ((saved.v || 1) < 2) {
    const L = out.levels;
    L.sequence.span = Math.max(L.sequence.span, 3);
    L.words.n = Math.max(L.words.n, 5);
    L.location.k = Math.max(L.location.k, 3);
    if (L.speed.stage === 0) L.speed.ms = Math.min(L.speed.ms, 500);
    out.v = 2;
  }
  out.levels = { ...base.levels };
  for (const k of Object.keys(base.levels)) {
    out.levels[k] = { ...base.levels[k], ...((saved.levels || {})[k] || {}) };
  }
  return out;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return merge(defaults(), raw ? JSON.parse(raw) : null);
  } catch {
    return defaults();
  }
}

let state = load();

export function get() { return state; }

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 사생활 보호 모드 등 */ }
}

export function replaceAll(obj) {
  state = merge(defaults(), obj);
  save();
}

export function resetAll() {
  state = defaults();
  save();
}

// ---------- 날짜 (기기 현지 시간 기준) ----------
export function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
export function keyToDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(key, n) {
  const d = keyToDate(key);
  d.setDate(d.getDate() + n);
  return todayKey(d);
}
export function dayIndex(key) {
  return Math.round(keyToDate(key).getTime() / 86400000);
}

// ---------- 오늘의 계획 ----------
export function ensureDay(key = todayKey()) {
  if (!state.days[key]) {
    const mem = MEMORY_ROTATION[((dayIndex(key) % 3) + 3) % 3];
    state.days[key] = { plan: [mem, 'speed'], done: [], recallDone: false, complete: false };
    save();
  }
  return state.days[key];
}

export function markDone(gameId, key = todayKey()) {
  const day = ensureDay(key);
  if (day.plan.includes(gameId) && !day.done.includes(gameId)) day.done.push(gameId);
  refreshComplete(key);
  save();
}

export function markRecallDone(key = todayKey()) {
  const day = ensureDay(key);
  day.recallDone = true;
  refreshComplete(key);
  save();
}

export function needsRecall(day) {
  return day.plan.includes('words') && day.done.includes('words') && !day.recallDone && !!state.pending;
}

function refreshComplete(key) {
  const day = state.days[key];
  const allGames = day.plan.every(g => day.done.includes(g));
  const recallOk = !day.plan.includes('words') || day.recallDone || !state.pending;
  day.complete = allGames && recallOk;
}

// ---------- 뇌 건강 생활 습관 ----------
// 다영역 개입(FINGER)·Lancet 위원회 위험요인 중 매일 실천할 수 있는 것
export const HABITS = [
  { id: 'walk', img: 'h-walk', name: '30분 걷기' },
  { id: 'talk', img: 'h-talk', name: '대화·전화' },
  { id: 'sleep', img: 'h-sleep', name: '푹 잤어요' },
  { id: 'food', img: 'h-food', name: '골고루 식사' },
];

export function toggleHabit(id, key = todayKey()) {
  const day = ensureDay(key);
  day.habits ||= {};
  day.habits[id] = !day.habits[id];
  save();
  return day.habits[id];
}

export function habitCount(id, days = 7) {
  let n = 0;
  for (let i = 0; i < days; i++) if (state.days[addDays(todayKey(), -i)]?.habits?.[id]) n++;
  return n;
}

// ---------- 점수 ----------
// 저장된 기록(history·days)에서 매번 계산한다 → 따로 저장하지 않으니 어긋날 일이 없고,
// 나중에 서버와 연동해도 같은 데이터만 올리면 같은 점수가 나온다.
// 실력보다 '꾸준함'에 무게: 게임을 하면 오르고, 틀려서 깎이는 일은 없다.
export const POINTS = { game: 20, extraPlay: 5, maxExtra: 3, complete: 50, habit: 10, streakStep: 10, streakMax: 50 };
const SCORED_GAMES = new Set(['speed', 'words', 'recall', 'location', 'sequence', 'cards']);

export const LEVELS = [
  { min: 0, name: '새싹', img: 'lv-1' },
  { min: 300, name: '떡잎', img: 'lv-2' },
  { min: 1000, name: '어린 나무', img: 'lv-3' },
  { min: 2500, name: '나무', img: 'lv-4' },
  { min: 5000, name: '큰 나무', img: 'lv-5' },
  { min: 10000, name: '숲', img: 'lv-6' },
];

function streakAt(key) {
  let n = 0;
  while (state.days[key]?.complete) { n++; key = addDays(key, -1); }
  return n;
}

export function dayScore(key) {
  const plays = {};
  for (const h of state.history) {
    if (h.date === key && SCORED_GAMES.has(h.game)) plays[h.game] = (plays[h.game] || 0) + 1;
  }
  let pts = 0;
  for (const n of Object.values(plays)) pts += POINTS.game + Math.min(n - 1, POINTS.maxExtra) * POINTS.extraPlay;
  const day = state.days[key];
  if (day?.complete) {
    pts += POINTS.complete;
    pts += Math.min(POINTS.streakMax, (streakAt(key) - 1) * POINTS.streakStep);
  }
  pts += Object.values(day?.habits || {}).filter(Boolean).length * POINTS.habit;
  return pts;
}

function scoredKeys() {
  const keys = new Set(Object.keys(state.days));
  for (const h of state.history) keys.add(h.date);
  return [...keys];
}
export function totalScore() {
  return scoredKeys().reduce((sum, k) => sum + dayScore(k), 0);
}
// 이번 주(월요일 시작) 점수
export function weekScore(key = todayKey()) {
  const dow = (keyToDate(key).getDay() + 6) % 7; // 월=0
  let sum = 0;
  for (let i = 0; i <= dow; i++) sum += dayScore(addDays(key, -i));
  return sum;
}
export function levelOf(total = totalScore()) {
  let i = 0;
  while (i + 1 < LEVELS.length && total >= LEVELS[i + 1].min) i++;
  const cur = LEVELS[i];
  const next = LEVELS[i + 1] || null;
  const progress = next ? (total - cur.min) / (next.min - cur.min) : 1;
  return { ...cur, index: i, next, progress, total };
}

// ---------- 기록 ----------
export function addHistory(game, metric, detail = {}) {
  state.history.push({ date: todayKey(), ts: Date.now(), game, metric, detail });
  if (state.history.length > 2000) state.history = state.history.slice(-2000);
  save();
}

export function historyOf(game, limit = 20) {
  return state.history.filter(h => h.game === game).slice(-limit);
}

export function streak() {
  let n = 0;
  let key = todayKey();
  if (!state.days[key]?.complete) key = addDays(key, -1); // 오늘 아직 안 했으면 어제부터 셈
  while (state.days[key]?.complete) { n++; key = addDays(key, -1); }
  return n;
}

// ---------- 꼭 기억할 것 (간격 반복) ----------
// 상자 번호별 다음 복습까지 간격(일). 맞힐수록 간격이 늘어난다.
export const INTERVALS = [0, 1, 2, 4, 7, 15, 30];

export function dueCards(key = todayKey()) {
  return state.cards.filter(c => c.due <= key);
}
export function addCard(q, a) {
  state.cards.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), q, a, box: 0, due: todayKey() });
  save();
}
export function removeCard(id) {
  state.cards = state.cards.filter(c => c.id !== id);
  save();
}
export function gradeCard(id, correct) {
  const c = state.cards.find(x => x.id === id);
  if (!c) return;
  if (correct) {
    c.box = Math.min(c.box + 1, INTERVALS.length - 1);
  } else {
    c.box = 1;
  }
  c.due = addDays(todayKey(), Math.max(1, INTERVALS[c.box]));
  save();
}
