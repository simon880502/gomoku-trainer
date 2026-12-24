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
      const kill = killerMoves(b, c);
      if (kill.length && kill.length <= 5) { type = 'attack'; answers = kill; }
      else if (!kill.length && killerMoves(b, o).length) {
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

fs.writeFileSync(path.join(root, 'data.js'), '// 由 tools/build.js 產生\nconst PUZZLES=' + JSON.stringify(puzzles) + ';\nconst STATS=' + JSON.stringify(STATS) + ';\n');
console.log('\n' + puzzles.length, 'puzzles', JSON.stringify(STATS));
