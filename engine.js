// 五子棋核心：棋盤、勝負判定、戰術偵測、AI
const N = 15;
const EMPTY = 0, BLACK = 1, WHITE = 2;
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
const opp = c => 3 - c;

// "h8" -> index；字母為欄 a-o，數字為列 1-15
function parseMove(s) {
  const x = s.charCodeAt(0) - 97, y = parseInt(s.slice(1), 10) - 1;
  if (x < 0 || x >= N || !(y >= 0 && y < N)) return -1;
  return y * N + x;
}
function moveName(i) { return String.fromCharCode(97 + (i % N)) + (Math.floor(i / N) + 1); }

function inside(x, y) { return x >= 0 && y >= 0 && x < N && y < N; }

// 落子在 i 是否成五（含長連）
function makesFive(b, i, c) {
  const x = i % N, y = Math.floor(i / N);
  for (const [dx, dy] of DIRS) {
    let n = 1;
    for (let s = 1; s < 5; s++) { const a = x + dx * s, b2 = y + dy * s; if (inside(a, b2) && b[b2 * N + a] === c) n++; else break; }
    for (let s = 1; s < 5; s++) { const a = x - dx * s, b2 = y - dy * s; if (inside(a, b2) && b[b2 * N + a] === c) n++; else break; }
    if (n >= 5) return true;
  }
  return false;
}

// 找出盤上成五的五顆子（標示用）
function findFive(b) {
  for (let i = 0; i < N * N; i++) {
    const c = b[i]; if (!c) continue;
    const x = i % N, y = Math.floor(i / N);
    for (const [dx, dy] of DIRS) {
      const line = [i];
      for (let s = 1; s < 5; s++) { const a = x + dx * s, b2 = y + dy * s; if (inside(a, b2) && b[b2 * N + a] === c) line.push(b2 * N + a); else break; }
      if (line.length === 5) return line;
    }
  }
  return null;
}

function hasNeighbor(b, i, r) {
  const x = i % N, y = Math.floor(i / N);
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (!dx && !dy) continue;
    const a = x + dx, b2 = y + dy;
    if (inside(a, b2) && b[b2 * N + a]) return true;
  }
  return false;
}

function candidates(b, r = 2) {
  const out = [];
  let any = false;
  for (let i = 0; i < N * N; i++) if (b[i]) { any = true; break; }
  if (!any) return [7 * N + 7];
  for (let i = 0; i < N * N; i++) if (!b[i] && hasNeighbor(b, i, r)) out.push(i);
  return out;
}

// 下一手可成五的點
function winningPoints(b, c) {
  const out = [];
  for (let i = 0; i < N * N; i++) if (!b[i] && hasNeighbor(b, i, 1) && makesFive(b, i, c)) out.push(i);
  return out;
}

// 經過 i 的四條線上、距離 4 以內的點（不含 i）
const LINE_CACHE = [];
function linePoints(i) {
  if (LINE_CACHE[i]) return LINE_CACHE[i];
  const x = i % N, y = Math.floor(i / N), out = [];
  for (const [dx, dy] of DIRS) for (let s = -4; s <= 4; s++) {
    if (!s) continue;
    const a = x + dx * s, b2 = y + dy * s;
    if (inside(a, b2)) out.push(b2 * N + a);
  }
  return (LINE_CACHE[i] = out);
}
// i 落子後，在經過 i 的線上新出現的成五點
function winsNear(b, i, c) {
  const out = [];
  for (const j of linePoints(i)) if (!b[j] && makesFive(b, j, c)) out.push(j);
  return out;
}
// 下在 i 之後會有 >=2 個成五點（活四或雙四）
function makesDoubleFour(b, i, c) {
  if (b[i]) return false;
  b[i] = c;
  let n = 0;
  for (const j of linePoints(i)) if (!b[j] && makesFive(b, j, c) && ++n >= 2) break;
  b[i] = 0;
  return n >= 2;
}
// 下在 i 之後：一個四 + 對手擋完後仍能做活四（四三）
function makesFourThree(b, i, c) {
  if (b[i]) return false;
  b[i] = c;
  let ok = false;
  const w = winsNear(b, i, c);
  if (w.length === 1) {
    b[w[0]] = opp(c);
    for (const j of linePoints(i)) if (!b[j] && makesDoubleFour(b, j, c)) { ok = true; break; }
    b[w[0]] = 0;
  }
  b[i] = 0;
  return ok;
}
// 三三：下完後沒有四，但兩條不同的線都能再做出活四
function makesDoubleThree(b, i, c) {
  if (b[i]) return false;
  b[i] = c;
  const dirs = new Set();
  if (!winsNear(b, i, c).length) {
    const x = i % N, y = Math.floor(i / N);
    for (const j of linePoints(i)) {
      if (b[j] || !makesDoubleFour(b, j, c)) continue;
      const dx = Math.sign(j % N - x), dy = Math.sign(Math.floor(j / N) - y);
      dirs.add(DIRS.findIndex(([p, q]) => (p === dx && q === dy) || (p === -dx && q === -dy)));
      if (dirs.size >= 2) break;
    }
  }
  b[i] = 0;
  return dirs.size >= 2;
}
const isKiller = (b, i, c) => makesDoubleFour(b, i, c) || makesFourThree(b, i, c) || makesDoubleThree(b, i, c);
// 必勝手（活四/雙四/四三/三三）
function killerMoves(b, c) {
  return candidates(b, 2).filter(i => isKiller(b, i, c));
}
// 驗證殺著：攻方下 m 後，對手任何應手（含反衝四）攻方都能在 depth 步殺著內連五（保守判斷）
function forcedWin(b, m, c, depth = 2) {
  const o = opp(c); b[m] = c; let res;
  if (makesFive(b, m, c)) res = true;
  else {
    const w = winningPoints(b, c);
    if (w.length >= 2) res = true;
    else if (depth <= 0) res = false;
    else if (w.length === 1) {
      if (winningPoints(b, o).length) res = false;
      else { b[w[0]] = o; res = hasForcedWin(b, c, depth - 1); b[w[0]] = 0; }
    } else {
      // 三類威脅：對手的有效應手只會在經過 m 的線上，或是對手自己衝四（保守算失敗）
      res = true;
      const onLine = new Set(linePoints(m));
      for (const r of candidates(b, 2)) {
        if (b[r]) continue;
        b[r] = o;
        const counter = winsNear(b, r, o).length > 0;
        let ok;
        if (counter) ok = false;
        else if (!onLine.has(r)) ok = true; // 不在威脅線上也沒衝四：擋不住，不必細算
        else ok = hasForcedWin(b, c, depth - 1);
        b[r] = 0; if (!ok) { res = false; break; }
      }
    }
  }
  b[m] = 0; return res;
}
function hasForcedWin(b, c, depth) {
  if (winningPoints(b, c).length) return true;
  for (const k of candidates(b, 2)) if (isKiller(b, k, c) && forcedWin(b, k, c, depth)) return true;
  return false;
}
// 驗證過的必勝殺著
function provenKillers(b, c) { return killerMoves(b, c).filter(m => forcedWin(b, m, c)); }
// 對手有必勝手時，哪些應手能化解（只看對手殺著所在線上的點，加上自己衝四的點）
function defenses(b, c) {
  const o = opp(c), kills = killerMoves(b, o);
  if (!kills.length) return [];
  const cand = new Set();
  kills.forEach(k => { cand.add(k); linePoints(k).forEach(j => { if (!b[j]) cand.add(j); }); });
  candidates(b, 2).forEach(j => { b[j] = c; if (winsNear(b, j, c).length) cand.add(j); b[j] = 0; });
  const out = [];
  for (const m of cand) {
    b[m] = c;
    let safe;
    const w = winsNear(b, m, c);
    if (w.length >= 2) safe = true;
    else if (w.length === 1) {
      b[w[0]] = o;
      safe = !winningPoints(b, o).length && !killerMoves(b, o).length;
      b[w[0]] = 0;
    } else safe = !killerMoves(b, o).length;
    b[m] = 0;
    if (safe) out.push(m);
  }
  return out;
}

// ---- 評估 ----
const W_OWN = [0, 2, 20, 220, 2600, 1e6];
function pointScore(b, i, c) {
  const x = i % N, y = Math.floor(i / N), o = opp(c);
  let atk = 0, def = 0;
  for (const [dx, dy] of DIRS) {
    for (let k = -4; k <= 0; k++) {
      let mine = 0, theirs = 0, ok = true;
      for (let s = 0; s < 5; s++) {
        const a = x + dx * (k + s), b2 = y + dy * (k + s);
        if (!inside(a, b2)) { ok = false; break; }
        const v = b[b2 * N + a];
        if (v === c) mine++; else if (v === o) theirs++;
      }
      if (!ok) continue;
      if (!theirs) atk += W_OWN[mine + 1];
      if (!mine) def += W_OWN[theirs + 1];
    }
  }
  return { atk, def };
}

function rankMoves(b, c) {
  return candidates(b).map(i => {
    const { atk, def } = pointScore(b, i, c);
    return { i, s: atk + def * 0.92 };
  }).sort((p, q) => q.s - p.s);
}

// 戰術優先：成五 > 擋五 > 做活四 > 擋活四/雙威脅
function tacticalMove(b, c) {
  const o = opp(c);
  const win = winningPoints(b, c); if (win.length) return win[0];
  const blk = winningPoints(b, o); if (blk.length) return blk[0];
  const cand = candidates(b, 2);
  for (const i of cand) if (makesDoubleFour(b, i, c)) return i;
  return -1;
}

function aiMove(b, c, level) {
  const t = tacticalMove(b, c);
  if (t >= 0) return t;
  const ranked = rankMoves(b, c);
  if (level === 'easy') {
    const top = ranked.slice(0, 6);
    return top[Math.floor(Math.random() * top.length)].i;
  }
  if (level === 'normal') return ranked[0].i;
  // hard：兩層，避開讓對手做出活四/成五的手
  const o = opp(c);
  let best = ranked[0].i, bestVal = -Infinity;
  for (const { i, s } of ranked.slice(0, 10)) {
    b[i] = c;
    let val;
    if (winningPoints(b, c).length >= 2) val = 1e9;
    else {
      const reply = tacticalMove(b, o);
      let r;
      if (reply >= 0) {
        b[reply] = o;
        r = winningPoints(b, o).length >= 2 ? 1e8 : pointScore(b, reply, o).atk;
        b[reply] = 0;
      } else {
        const rr = rankMoves(b, o)[0];
        r = rr ? rr.s : 0;
      }
      val = s - r * 0.7;
    }
    b[i] = 0;
    if (val > bestVal) { bestVal = val; best = i; }
  }
  return best;
}

// ---- 棋譜分析 ----
// 回傳 { boards:[每手前局面], moves:[index 或 -1 代表棄子/超時] }
function replay(game) {
  const b = new Array(N * N).fill(0);
  const steps = [];
  game.moves.forEach((m, k) => {
    const c = k % 2 === 0 ? BLACK : WHITE;
    let i = parseMove(m);
    // PlayOK 在角落的孤立落子多半是放棄/超時前的亂下，不算正常手
    const stray = i >= 0 && k > 4 && !hasNeighbor(b, i, 3);
    if (i >= 0 && b[i]) i = -1;
    steps.push({ board: b.slice(), color: c, move: stray ? -1 : i, raw: m, stray });
    if (i >= 0) b[i] = c;
  });
  return { steps, final: b };
}

function myColor(game) { return game.black === '我' ? BLACK : game.white === '我' ? WHITE : 0; }

function gameOutcome(game) {
  if (game.result === '1/2-1/2') return 'draw';
  const winner = game.result === '1-0' ? BLACK : WHITE;
  return winner === myColor(game) ? 'win' : 'loss';
}

