// 用你的密碼加密 gist token，產生 vault.json（可公開，只有密碼能解開）
// 用法：node tools/encrypt-token.mjs
// token 與密碼只在本機使用，不會印出、不會寫入任何檔案。
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import readline from 'node:readline';

const ITER = 600000;
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let prompt = '', plain = false;
rl._writeToOutput = s => { if (plain) return rl.output.write(s); if (s.includes(prompt) && prompt) rl.output.write(prompt); else if (s.includes('\n') || s.includes('\r')) rl.output.write('\n'); else rl.output.write('*'); };
const lines = [];
let waiter = null;
rl.on('line', l => { if (waiter) { const w = waiter; waiter = null; w(l.trim()); } else lines.push(l.trim()); });
function askHidden(q) {
  prompt = q; rl.output.write(q);
  return new Promise(res => { if (lines.length) { rl.output.write('\n'); res(lines.shift()); } else waiter = res; });
}
const b64 = u8 => Buffer.from(u8).toString('base64');

const token = await askHidden('貼上 gist token（不會顯示）：');
if (!/^(ghp_|github_pat_|gho_)/.test(token)) { console.error('看起來不是 GitHub token，已中止。'); process.exit(1); }
// 先確認 token 屬於哪個帳號、能不能用 gist，避免用錯帳號
const H = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' };
const me = await fetch('https://api.github.com/user', { headers: H });
if (!me.ok) { console.error('token 無效（HTTP ' + me.status + '），已中止。'); process.exit(1); }
const login = (await me.json()).login;
const gp = await fetch('https://api.github.com/gists?per_page=1', { headers: H });
if (!gp.ok) { const m = (await gp.json().catch(() => ({}))).message || ''; console.error(`帳號 ${login} 不能使用 gist（${m || 'HTTP ' + gp.status}），已中止。請刪掉這個 token。`); process.exit(1); }
prompt = '';
rl.output.write(`\n這個 token 屬於 GitHub 帳號：${login}\n`);
plain = true;
const ok = await new Promise(res => { prompt = '確定所有人的紀錄都存在這個帳號的 gist？(y/N) '; rl.output.write(prompt); if (lines.length) { rl.output.write('\n'); res(lines.shift()); } else waiter = res; });
plain = false;
if (!/^y(es)?$/i.test(ok)) { console.error('已取消。'); process.exit(1); }
const pw = await askHidden('設定共用密碼（給朋友用，建議 12 字以上）：');
if (pw.length < 10) { console.error('密碼太短（至少 10 字），已中止。'); process.exit(1); }
const pw2 = await askHidden('再輸入一次密碼：');
if (pw !== pw2) { console.error('兩次密碼不同，已中止。'); process.exit(1); }
rl.close();

const { subtle } = globalThis.crypto, getRandomValues = a => globalThis.crypto.getRandomValues(a);
const salt = getRandomValues(new Uint8Array(16)), iv = getRandomValues(new Uint8Array(12));
const base = await subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
const key = await subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(token)));

writeFileSync(path.join(root, 'vault.json'), JSON.stringify({ v: 1, kdf: 'PBKDF2-SHA256', iter: ITER, salt: b64(salt), iv: b64(iv), ct: b64(ct) }, null, 1) + '\n');
console.log('完成：已寫入 vault.json（只含加密後資料）。');
