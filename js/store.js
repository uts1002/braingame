// 로컬 저장소 — 아버지 휴대폰 한 대에서만 쓰는 앱이므로 서버 없이 localStorage에 둔다.
const KEY = 'braingame.v1';

// 매일 번갈아 나오는 기억 게임 (처리속도 훈련 '순간 포착'은 매일 함께)
export const MEMORY_ROTATION = ['words', 'location', 'sequence'];

function defaults() {
  return {
    v: 1,
    settings: { name: '', big: false, sound: true },
    levels: {
      speed: { ms: 500, stage: 1 },
      words: { n: 5 },
      location: { k: 3 },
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
