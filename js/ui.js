import * as store from './store.js';

export class QuitError extends Error {
  constructor() { super('quit'); this.name = 'QuitError'; }
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const sample = (arr, n) => shuffle(arr).slice(0, n);
export const randInt = n => Math.floor(Math.random() * n);

// ---------- 소리 ----------
let actx = null;
function audio() {
  if (!store.get().settings.sound) return null;
  try {
    actx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    return actx;
  } catch { return null; }
}
export function tone(freq = 520, ms = 160, vol = 0.18) {
  const ctx = audio();
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'sine';
  o.frequency.value = freq;
  const t = ctx.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + ms / 1000 + 0.05);
}
export const soundOk = () => { tone(660, 120); setTimeout(() => tone(880, 180), 110); };
export const soundBad = () => tone(220, 260, 0.14);

// ---------- 음성 안내 ----------
export function speak(text) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return false;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ko-KR';
    u.rate = 0.92;
    const ko = synth.getVoices().find(v => v.lang?.toLowerCase().startsWith('ko'));
    if (ko) u.voice = ko;
    synth.speak(u);
    return true;
  } catch { return false; }
}
export function stopSpeak() {
  try { window.speechSynthesis?.cancel(); } catch { /* 없음 */ }
}

// ---------- 게임 무대 ----------
// 게임은 stage.sleep / stage.click 으로만 기다린다. '그만하기'를 누르면 QuitError로 빠져나온다.
export class Stage {
  constructor() {
    this.root = $('#stage');
    this.body = $('#stage-body');
    this.titleEl = $('#stage-title');
    this.quitBtn = $('#stage-quit');
    this.ctrl = new AbortController();
    this._armed = false;
    this.quitBtn.onclick = () => this._onQuit();
  }
  open(title = '') {
    this.setTitle(title);
    this.root.hidden = false;
    document.body.style.overflow = 'hidden';
    $('#tabbar').hidden = true;
    audio(); // 사용자 탭 직후라 오디오 잠금 해제
  }
  close() {
    this.ctrl.abort();
    stopSpeak();
    this.root.hidden = true;
    this.body.innerHTML = '';
    document.body.style.overflow = '';
    $('#tabbar').hidden = false;
  }
  setTitle(t) { this.titleEl.textContent = t; }
  get signal() { return this.ctrl.signal; }
  _onQuit() {
    if (!this._armed) {
      this._armed = true;
      this.quitBtn.textContent = '한 번 더 누르면 종료';
      this.quitBtn.style.borderColor = 'var(--bad)';
      this.quitBtn.style.color = 'var(--bad)';
      clearTimeout(this._armTimer);
      this._armTimer = setTimeout(() => this._disarm(), 3000);
      return;
    }
    this._disarm();
    this.ctrl.abort();
  }
  _disarm() {
    this._armed = false;
    this.quitBtn.textContent = '그만하기';
    this.quitBtn.style.borderColor = '';
    this.quitBtn.style.color = '';
  }
  check() { if (this.signal.aborted) throw new QuitError(); }
  render(html) {
    this.check();
    this.body.innerHTML = html;
    this.body.scrollTop = 0;
    return this.body;
  }
  sleep(ms) {
    return new Promise((resolve, reject) => {
      if (this.signal.aborted) return reject(new QuitError());
      const t = setTimeout(() => { this.signal.removeEventListener('abort', onAbort); resolve(); }, ms);
      const onAbort = () => { clearTimeout(t); reject(new QuitError()); };
      this.signal.addEventListener('abort', onAbort, { once: true });
    });
  }
  // 화면 그리기와 맞춘 정밀 대기 (처리속도 훈련용). 실제 경과 ms를 돌려준다.
  frames(ms) {
    return new Promise((resolve, reject) => {
      if (this.signal.aborted) return reject(new QuitError());
      let t0 = null;
      const step = t => {
        if (this.signal.aborted) return reject(new QuitError());
        if (t0 === null) t0 = t;
        if (t - t0 >= ms - 6) resolve(t - t0);
        else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
  // selector에 맞는 요소가 눌릴 때까지 기다린 뒤 그 요소를 돌려준다.
  click(selector) {
    return new Promise((resolve, reject) => {
      if (this.signal.aborted) return reject(new QuitError());
      const onClick = e => {
        const el = e.target.closest(selector);
        if (!el || !this.body.contains(el) || el.disabled) return;
        cleanup();
        resolve(el);
      };
      const onAbort = () => { cleanup(); reject(new QuitError()); };
      const cleanup = () => {
        this.body.removeEventListener('click', onClick);
        this.signal.removeEventListener('abort', onAbort);
      };
      this.body.addEventListener('click', onClick);
      this.signal.addEventListener('abort', onAbort, { once: true });
    });
  }
  // 버튼이 눌리거나 시간이 다 되면 진행 (true = 눌림)
  clickOrTimeout(selector, ms) {
    return new Promise((resolve, reject) => {
      if (this.signal.aborted) return reject(new QuitError());
      const done = v => { cleanup(); resolve(v); };
      const t = setTimeout(() => done(false), ms);
      const onClick = e => { const el = e.target.closest(selector); if (el && this.body.contains(el)) done(true); };
      const onAbort = () => { cleanup(); reject(new QuitError()); };
      const cleanup = () => {
        clearTimeout(t);
        this.body.removeEventListener('click', onClick);
        this.signal.removeEventListener('abort', onAbort);
      };
      this.body.addEventListener('click', onClick);
      this.signal.addEventListener('abort', onAbort, { once: true });
    });
  }
  // 게임 안내 — 그림 하나 + 짧은 두 줄 + 시작 버튼
  async howto({ title, img, lines, start = '시작' }) {
    const speech = [title, ...lines].join('. ').replace(/<[^>]+>/g, '');
    this.render(`
      <div class="grow intro">
        ${img ? `<img class="intro-img" src="img/${img}.webp" alt="">` : ''}
        <h1>${esc(title)}</h1>
        ${lines.map(l => `<p>${l}</p>`).join('')}
        <button class="speak-btn" type="button" data-speak aria-label="소리로 듣기">🔊 듣기</button>
      </div>
      <button class="btn" type="button" data-go>${esc(start)}</button>
    `);
    const onSpeak = e => { if (e.target.closest('[data-speak]')) speak(speech); };
    this.body.addEventListener('click', onSpeak);
    try { await this.click('[data-go]'); } finally { this.body.removeEventListener('click', onSpeak); stopSpeak(); }
  }
  // 결과 — 큰 숫자 하나 + 한 줄
  async result({ title, big, note = '', next = '확인' }) {
    this.render(`
      <div class="grow intro">
        <p class="result-title">${esc(title)}</p>
        ${big ? `<div class="result-big">${big}</div>` : ''}
        ${note ? `<p class="muted">${note}</p>` : ''}
      </div>
      <button class="btn" type="button" data-go>${esc(next)}</button>
    `);
    await this.click('[data-go]');
  }
}

// 한국어 조사: 받침 있으면 b, 없으면 a  (예: josa('사과','와','과') → '사과와')
export function josa(word, a, b) {
  const code = String(word).charCodeAt(String(word).length - 1) - 0xac00;
  const has = code >= 0 && code <= 11171 && code % 28 !== 0;
  return word + (has ? b : a);
}

export function praise(ratio) {
  if (ratio >= 1) return '다 맞히셨어요';
  if (ratio >= 0.8) return '아주 잘하셨어요';
  if (ratio >= 0.5) return '잘하셨어요';
  return '괜찮아요';
}
