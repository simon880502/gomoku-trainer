// 離線分析棋譜 → data.js（題目 + 弱點統計）。用法：node tools/build.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
(0, eval)((fs.readFileSync(path.join(root, 'games.js'), 'utf8') + fs.readFileSync(path.join(root, 'engine.js'), 'utf8')).replace(/^const /gm, 'var '));

const puzzles = [];
GAMES.forEach((g, gi) => {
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
const STATS = { res, miss, total, giveUps, games: GAMES.length };

fs.writeFileSync(path.join(root, 'data.js'), '// 由 tools/build.js 產生\nconst PUZZLES=' + JSON.stringify(puzzles) + ';\nconst STATS=' + JSON.stringify(STATS) + ';\n');
console.log('\n' + puzzles.length, 'puzzles', JSON.stringify(STATS));
