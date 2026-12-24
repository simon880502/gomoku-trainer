// 離線分析棋譜 → data.js（題目 + 弱點統計）。用法：node tools/build.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
(0, eval)((fs.readFileSync(path.join(root, 'games.js'), 'utf8') + fs.readFileSync(path.join(root, 'engine.js'), 'utf8')).replace(/^const /gm, 'var '));

const puzzles = [];
GAMES.forEach((g, gi) => {
  // 有讓子/換色等特殊記號（例如 "--"、"white"）的對局，黑白順序對不上，不出題
  if (g.moves.some(m => !/^[a-o]([1-9]|1[0-5])$/.test(m))) { process.stderr.write('s'); return; }
  const me = myColor(g);
  const { steps } = replay(g);
  steps.forEach((st, k) => {
    if (k < 4) return;
    const b = st.board, c = st.color, o = opp(c);
    let type = null, answers = [];
    const win = winningPoints(b, c);
    const threat = winningPoints(b, o);
    if (win.length) { type = 'win'; answers = win; }
    else if (threat.length === 1) { type = 'block'; answers = threat; }
    else if (threat.length === 0) {
      const kill = killerMoves(b, c), proven = kill.length ? kill.filter(m => forcedWin(b, m, c)) : [];
      if (proven.length && proven.length <= 5) { type = 'attack'; answers = proven; }
      else if (!kill.length && killerMoves(b, o).some(m => forcedWin(b, m, o))) {
        const d = defenses(b, c);
        if (d.length && d.length <= 8) { type = 'defend'; answers = d; }
      }
    }
    if (!type) return;
    puzzles.push({ id: `${gi}-${k}`, g: gi, k, c, type, a: answers,
      b: b.map(String).join(''), last: steps[k - 1].move, mine: c === me, played: st.move, missed: !answers.includes(st.move) });
  });
  process.stderr.write('.');
});

// 弱點統計
const res = { B: { win: 0, loss: 0, draw: 0 }, W: { win: 0, loss: 0, draw: 0 } };
GAMES.forEach(g => res[myColor(g) === BLACK ? 'B' : 'W'][gameOutcome(g)]++);
const miss = {}, total = {};
puzzles.filter(p => p.mine).forEach(p => { total[p.type] = (total[p.type] || 0) + 1; if (p.missed) miss[p.type] = (miss[p.type] || 0) + 1; });
const giveUps = GAMES.filter(g => gameOutcome(g) === 'loss' && replay(g).steps.some(s => s.stray && s.color === myColor(g))).length;
// 進步比較：最近 30 局 vs 之前
const RECENT = 30, cut = Math.max(0, GAMES.length - RECENT);
function period(a, b) {
  const r = { B: { win: 0, loss: 0, draw: 0 }, W: { win: 0, loss: 0, draw: 0 } }, t = {}, m = {};
  for (let i = a; i < b; i++) r[myColor(GAMES[i]) === BLACK ? 'B' : 'W'][gameOutcome(GAMES[i])]++;
  puzzles.filter(p => p.mine && p.g >= a && p.g < b).forEach(p => { t[p.type] = (t[p.type] || 0) + 1; if (p.missed) m[p.type] = (m[p.type] || 0) + 1; });
  return { n: b - a, res: r, total: t, miss: m, from: GAMES[a].date, to: GAMES[b - 1].date };
}
const trend = cut > 0 ? { before: period(0, cut), recent: period(cut, GAMES.length) } : null;
const STATS = { res, miss, total, giveUps, games: GAMES.length, trend };

// ---- AI 自我對局產生「找殺著」題 ----
// 固定亂數種子：每次重建題目相同，答題進度不會亂掉
let seed = 20261224;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
Math.random = rnd;
const GEN_TARGET = 300, seen = new Set(puzzles.map(p => p.b));
let gen = 0, games = 0;
while (gen < GEN_TARGET && games < 3000) {
  games++;
  const b = new Array(N * N).fill(0);
  // 隨機開局：中央附近 3~5 子
  const open = 3 + Math.floor(rnd() * 3);
  let c = BLACK, ok = true;
  for (let k = 0; k < open; k++) {
    let i, tries = 0;
    do { i = (5 + Math.floor(rnd() * 5)) * N + 5 + Math.floor(rnd() * 5); } while (b[i] && ++tries < 50);
    b[i] = c; c = opp(c);
  }
  let took = 0, last = -1;
  for (let ply = open; ply < 60 && ok; ply++) {
    if (winningPoints(b, c).length === 0 && winningPoints(b, opp(c)).length === 0) {
      const key = b.join('');
      const kill = ply >= 8 && !seen.has(key) && rnd() < 0.5 ? killerMoves(b, c).filter(m => forcedWin(b, m, c)) : [];
      if (kill.length >= 1 && kill.length <= 3 && took < 2) {
        seen.add(key);
        puzzles.push({ id: 'gen-' + gen, gen: true, c, type: 'attack', a: kill, b: key, last, mine: false, played: -1, missed: false });
        gen++; took++;
        // 這局之後不再取：避免同一局重複題
        if (took >= 2) break;
      }
    }
    // 讓 AI 偶爾不選最佳手，對局才有變化、殺著才會出現
    let m;
    const t = tacticalMove(b, c);
    if (t >= 0 && rnd() < 0.85) m = t;
    else { const top = rankMoves(b, c).slice(0, 4); m = top[Math.floor(rnd() * top.length)].i; }
    b[m] = c; last = m;
    if (makesFive(b, m, c)) ok = false;
    c = opp(c);
  }
}
process.stderr.write(`\n生成 ${gen} 題（${games} 局）\n`);

fs.writeFileSync(path.join(root, 'data.js'), '// 由 tools/build.js 產生\nconst PUZZLES=' + JSON.stringify(puzzles) + ';\nconst STATS=' + JSON.stringify(STATS) + ';\n');
console.log('\n' + puzzles.length, 'puzzles', JSON.stringify(STATS));
