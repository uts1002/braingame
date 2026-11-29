// Codex CLI 이미지 생성기 — image-prompts.mjs 의 묶음을 동시에 3개씩 돌리고, 결과 PNG를 img/src/ 로 복사한다.
// 실행: node tools/gen-images.mjs [묶음번호...]     (이미 만든 파일은 건너뜀)
// 그다음: python tools/process-images.py  (배경 제거·크기 줄이기 → img/*.webp)
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, copyFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { BATCHES } from './image-prompts.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'img', 'src');
mkdirSync(OUT, { recursive: true });
const pick = process.argv.slice(2).map(Number);

function runBatch(idx, items) {
  const todo = items.filter(it => !existsSync(join(OUT, `${it.file}.png`)));
  if (!todo.length) return Promise.resolve(`#${idx} 이미 완료`);
  const lastMsg = join(tmpdir(), `codex-img-${idx}-${Date.now()}.txt`);
  const prompt = [
    `Use your image generation tool to generate ${todo.length} separate images, one per item below, in order.`,
    'Do NOT try to copy, move or save files yourself and do not run shell commands.',
    'When all are generated, reply with ONLY lines of the form  NAME=ABSOLUTE_PATH_OF_GENERATED_PNG  (one per image).',
    '',
    ...todo.map(it => `NAME ${it.file} (${it.kind === 'room' ? 'portrait 1024x1536' : 'square 1024x1024'}): ${it.prompt}`),
  ].join('\n');
  return new Promise(res => {
    const p = spawn('codex', ['exec', '--skip-git-repo-check', '--ephemeral', '-o', lastMsg, '-'], { cwd: OUT, shell: true });
    p.stdin.end(prompt);
    p.stdout.on('data', () => {});
    p.stderr.on('data', () => {});
    p.on('close', () => {
      let msg = '';
      try { msg = readFileSync(lastMsg, 'utf8'); rmSync(lastMsg); } catch { /* 없음 */ }
      let n = 0;
      for (const line of msg.split(/\r?\n/)) {
        const m = line.match(/^\s*`?([\w-]+)\s*=\s*`?(.+?\.png)`?\s*$/i);
        if (m && existsSync(m[2])) { copyFileSync(m[2], join(OUT, `${m[1]}.png`)); n++; }
      }
      res(`#${idx} ${n}/${todo.length}장 저장`);
    });
  });
}

const queue = BATCHES.map((b, i) => [i, b]).filter(([i]) => !pick.length || pick.includes(i));
const workers = Array.from({ length: 3 }, async () => {
  while (queue.length) {
    const [i, b] = queue.shift();
    console.log(await runBatch(i, b));
  }
});
await Promise.all(workers);
console.log('끝');
