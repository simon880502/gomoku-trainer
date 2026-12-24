// ---------- 共用 ----------
const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('gt.' + k)) ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem('gt.' + k, JSON.stringify(v)); },
};
// ---------- 音效（Web Audio 合成，不需音檔）----------
const sfx = (() => {
  let ctx = null;
  const on = () => store.get('sound', true);
  const ac = () => { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  const tone = (freq, dur, type = 'sine', vol = .2, delay = 0) => {
    if (!on()) return;
    const a = ac(), t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur);
  };
  const knock = (delay = 0) => { // 落子：短促的木頭聲
    if (!on()) return;
    const a = ac(), t = a.currentTime + delay, len = .06, buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = buf.getChannelData(0);
    for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / d.length, 4);
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = buf; f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 1.2; g.gain.value = .9;
    src.connect(f).connect(g).connect(a.destination); src.start(t);
    tone(520, .05, 'sine', .12, delay);
  };
  return {
    click: () => tone(880, .04, 'triangle', .08),
    stone: knock,
    ok: () => { tone(660, .12, 'sine', .15); tone(990, .18, 'sine', .15, .1); },
    bad: () => tone(180, .22, 'sawtooth', .08),
    win: () => [523, 659, 784, 1047].forEach((f, k) => tone(f, .2, 'triangle', .15, k * .12)),
    lose: () => [392, 330, 262].forEach((f, k) => tone(f, .25, 'triangle', .12, k * .15)),
    warn: () => { tone(740, .08, 'square', .06); tone(740, .08, 'square', .06, .14); },
  };
})();
document.addEventListener('click', e => { if (e.target.closest('button, nav button, select, input[type=checkbox]')) sfx.click(); }, true);
const sndBtn = document.getElementById('sndBtn');
const sndShow = () => { sndBtn.textContent = store.get('sound', true) ? '🔊' : '🔇'; };
sndBtn.onclick = () => { store.set('sound', !store.get('sound', true)); sndShow(); };
sndShow();

// ---------- 配色主題 ----------
const THEMES = {
  light: { name: '亮色', board: '#dcb36a', line: '#5a4020', black: '#111', white: '#fff', bEdge: null, wEdge: '#111', mark: '#c8551b', hint: 'rgba(47,125,74,.8)', wrong: 'rgba(200,40,30,.85)', meta: '#2b2118' },
  dark: { name: '深色', board: '#3b3226', line: '#9c8866', black: '#050505', white: '#e6e1d8', bEdge: '#8a7c66', wEdge: '#000', mark: '#ff8a4c', hint: 'rgba(92,196,138,.9)', wrong: 'rgba(255,95,85,.9)', meta: '#0d0b09' },
  eink: { name: '閱讀器', board: '#fff', line: '#000', black: '#000', white: '#fff', bEdge: null, wEdge: '#000', mark: '#000', hint: '#000', wrong: '#000', meta: '#ffffff', eink: true },
};
const theme = () => THEMES[store.get('theme', 'light')] || THEMES.light;
function applyTheme(k) {
  if (k) store.set('theme', k);
  const t = store.get('theme', 'light');
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name=theme-color]').content = THEMES[t].meta;
  document.querySelectorAll('.themes button').forEach(b => b.classList.toggle('on', b.dataset.theme === t));
}
applyTheme();

const CNAME = c => c === BLACK ? '黑' : '白';

document.querySelectorAll('nav button, #setBtn').forEach(btn => btn.onclick = () => {
  document.querySelectorAll('nav button, #setBtn, .tab').forEach(e => e.classList.remove('on'));
  btn.classList.add('on'); $(btn.dataset.tab).classList.add('on');
  if (btn.dataset.tab === 'weak') renderWeak();
  if (btn.dataset.tab === 'puzzle' && !pz.cur) nextPuzzle();
  if (btn.dataset.tab === 'ai') aiDraw();
  if (btn.dataset.tab === 'log') renderLog();
  if (btn.dataset.tab === 'terms') renderTerms();
  if (btn.dataset.tab === 'settings') renderSettings();
});

// 畫棋盤；marks: {last, hints:[], five:[], wrong}
function drawBoard(cv, b, marks = {}) {
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth;
  if (cv.width !== W * dpr) { cv.width = cv.height = W * dpr; }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cell = W / (N + 1), o = cell;
  const T = theme(), lw = T.eink ? 1.5 : 1;
  g.fillStyle = T.board; g.fillRect(0, 0, W, W);
  g.strokeStyle = T.line; g.lineWidth = lw;
  for (let k = 0; k < N; k++) {
    g.beginPath(); g.moveTo(o, o + k * cell); g.lineTo(o + (N - 1) * cell, o + k * cell); g.stroke();
    g.beginPath(); g.moveTo(o + k * cell, o); g.lineTo(o + k * cell, o + (N - 1) * cell); g.stroke();
  }
  g.fillStyle = T.line; g.font = `${T.eink ? 'bold ' : ''}${cell * 0.32}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let k = 0; k < N; k++) {
    g.fillText(String.fromCharCode(97 + k), o + k * cell, o + (N - 1) * cell + cell * 0.6);
    g.fillText(k + 1, o - cell * 0.62, o + (N - 1 - k) * cell);
  }
  for (const [x, y] of [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]]) { g.beginPath(); g.arc(o + x * cell, o + y * cell, 3, 0, 7); g.fill(); }
  const pos = i => [o + (i % N) * cell, o + (N - 1 - Math.floor(i / N)) * cell];
  for (let i = 0; i < N * N; i++) if (b[i]) {
    const [x, y] = pos(i);
    g.beginPath(); g.arc(x, y, cell * .45, 0, 7);
    g.fillStyle = b[i] === BLACK ? T.black : T.white; g.fill();
    const edge = b[i] === BLACK ? T.bEdge : T.wEdge;
    if (edge) { g.strokeStyle = edge; g.lineWidth = T.eink ? 2 : 1; g.stroke(); }
  }
  // 手順數字
  if (marks.nums) {
    g.font = `bold ${cell * .4}px sans-serif`;
    marks.nums.forEach((i, n) => { if (i < 0 || !b[i]) return; const [x, y] = pos(i); g.fillStyle = b[i] === BLACK ? T.white : T.black; g.fillText(n + 1, x, y + 1); });
  }
  const ring = (i, col, r = .2, fill = true) => { const [x, y] = pos(i); g.beginPath(); g.arc(x, y, cell * r, 0, 7); if (fill) { g.fillStyle = col; g.fill(); } else { g.strokeStyle = col; g.lineWidth = 3; g.stroke(); } };
  if (T.eink) {
    // 電子紙：不靠顏色區分，改用形狀（最後一手＝反色方塊、提示＝空心粗圈、錯誤＝叉）
    if (marks.last >= 0) { const [x, y] = pos(marks.last), r = cell * .13; g.fillStyle = b[marks.last] === BLACK ? '#fff' : '#000'; g.fillRect(x - r, y - r, r * 2, r * 2); }
    g.lineWidth = 3;
    (marks.five || []).forEach(i => { const [x, y] = pos(i); g.strokeStyle = b[i] === BLACK ? '#fff' : '#000'; g.beginPath(); g.arc(x, y, cell * .3, 0, 7); g.stroke(); });
    (marks.hints || []).forEach(i => { const [x, y] = pos(i); g.strokeStyle = '#000'; g.beginPath(); g.arc(x, y, cell * .3, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y, cell * .08, 0, 7); g.fillStyle = '#000'; g.fill(); });
    if (marks.wrong >= 0) { const [x, y] = pos(marks.wrong), r = cell * .28; g.strokeStyle = '#000'; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); }
  } else {
    if (marks.last >= 0) ring(marks.last, T.mark, .14);
    (marks.five || []).forEach(i => ring(i, T.mark, .46, false));
    (marks.hints || []).forEach(i => ring(i, T.hint, .22));
    if (marks.wrong >= 0) ring(marks.wrong, T.wrong, .22);
  }
}

function boardIndexFromEvent(cv, e) {
  const r = cv.getBoundingClientRect(), cell = r.width / (N + 1);
  const x = Math.round((e.clientX - r.left) / cell - 1), y = N - 1 - Math.round((e.clientY - r.top) / cell - 1);
  return inside(x, y) ? y * N + x : -1;
}

// ---------- 弱點 ----------
function renderWeak() {
  const prog = store.get('prog', {});
  const S = STATS, r = S.res;
  const rate = o => { const n = o.win + o.loss + o.draw; return n ? Math.round(o.win / n * 100) : 0; };
  const T = { win: '一手勝', block: '擋四', attack: '找殺著（活四/四三/三三）', defend: '化解對手殺著' };
  const mineDefend = PUZZLES.filter(p => p.mine && p.type === 'defend');
  const done = Object.values(prog).filter(v => v.ok > 0).length;
  const rows = Object.keys(T).map(t => {
    const tot = S.total[t] || 0, m = S.miss[t] || 0, pct = tot ? Math.round(m / tot * 100) : 0;
    return `<div class="row"><span>${T[t]}</span><small>失誤 ${m}/${tot}（${pct}%）</small></div><div class="meter"><i style="width:${pct}%"></i></div>`;
  }).join('');
  $('weak').innerHTML = `
  <div class="card"><small>以下分析來自棋譜主人 <b>tmsimonzh</b> 的 PlayOK 對局；練習題大家共用，答題進度各自記錄。</small></div>
  <div class="card"><h3>戰績（${S.games} 局）</h3>
    <div class="row"><span>執黑（先手）</span><b>${r.B.win} 勝 ${r.B.loss} 敗 · ${rate(r.B)}%</b></div>
    <div class="row"><span>執白（後手）</span><b>${r.W.win} 勝 ${r.W.loss} 敗 · ${rate(r.W)}%</b></div>
  </div>
  <div class="card"><h3>實戰關鍵局面的失誤率</h3>${rows}
    <small>逐手分析棋譜：輪到棋譜主人下時，盤面是否有必勝/必防的手，以及有沒有下對。</small></div>
  ${trendCard(S)}
  ${diagCard(S, rate)}
  <div class="card"><h3>練習進度</h3><div class="row"><span>已解題</span><b>${done} / ${PUZZLES.length}</b></div>
    <div class="meter"><i class="good" style="width:${done / PUZZLES.length * 100}%"></i></div>
    <small>其中來自棋譜主人實戰、需要化解殺著的題：${mineDefend.length} 題</small></div>`;
}

// 進步比較卡：最近 30 局 vs 之前
const TYPE_NAME = { win: '一手勝', block: '擋四', attack: '找殺著', defend: '化解殺著' };
const pct = (m, t) => t ? Math.round((m || 0) / t * 100) : null;
const winPct = o => { const n = o.win + o.loss + o.draw; return n ? Math.round(o.win / n * 100) : null; };
function trendCard(S) {
  const T = S.trend; if (!T) return '';
  const b = T.before, r = T.recent;
  const arrow = (x, y, lowerBetter) => {
    if (x == null || y == null) return '';
    const d = y - x; if (Math.abs(d) < 3) return '<small>持平</small>';
    const good = lowerBetter ? d < 0 : d > 0;
    return `<b class="${good ? 'c-ok' : 'c-acc'}">${good ? '▲ 進步' : '▼ 退步'}</b>`;
  };
  const line = (label, x, y, lowerBetter) => `<div class="row"><span>${label}</span><span>${x ?? '–'}% → <b>${y ?? '–'}%</b> ${arrow(x, y, lowerBetter)}</span></div>`;
  return `<div class="card"><h3>進步比較</h3>
    <small>之前 ${b.n} 局（${b.from}–${b.to}）→ 最近 ${r.n} 局（${r.from}–${r.to}）</small>
    <p style="margin:6px 0 2px"><b>勝率</b></p>
    ${line('執黑', winPct(b.res.B), winPct(r.res.B))}${line('執白', winPct(b.res.W), winPct(r.res.W))}
    <p style="margin:6px 0 2px"><b>失誤率（越低越好）</b></p>
    ${['defend', 'attack', 'block', 'win'].map(t => line(TYPE_NAME[t], pct(b.miss[t], b.total[t]), pct(r.miss[t], r.total[t]), true)).join('')}
  </div>`;
}
// 診斷：依最近表現排出弱點
function diagCard(S, rate) {
  const R = S.trend ? S.trend.recent : S, rr = S.trend ? R.res : S.res;
  const items = [];
  const wB = winPct(rr.B), wW = winPct(rr.W);
  if (wW != null && wB != null && wW < wB) items.push([100 - wW, `<b>執白（後手）勝率較低</b>：最近執白 ${wW}%、執黑 ${wB}%。後手要先守住對手的活三，再找反擊。`]);
  const att = pct(R.miss.attack, R.total.attack), def = pct(R.miss.defend, R.total.defend), blk = pct(R.miss.block, R.total.block);
  if (att != null) items.push([att, `<b>有殺著卻沒下</b>：自己能做活四/四三/三三時，錯過率 ${att}%。下子前先問自己：「我有沒有一手就贏定的棋？」`]);
  if (def != null) items.push([def, `<b>沒提前化解對手殺著</b>：失誤率 ${def}%。對手有活三或快成四三時，要先擋關鍵點。`]);
  if (blk != null && blk >= 10) items.push([blk, `<b>擋四失誤</b>：${blk}%。對手的四一定要擋，沒有例外。`]);
  items.sort((x, y) => y[0] - x[0]);
  const order = items.map(x => x[1]).slice(0, 3);
  const top = items[0] && items[0][1].includes('殺著卻沒下') ? '「進攻：找殺著」→「防守：化解對手殺著」' : '「防守：化解對手殺著」→「進攻：找殺著」';
  return `<div class="card"><h3>診斷（棋譜主人${S.trend ? '・最近 ' + R.n + ' 局' : ''}）</h3>
    ${order.map((t, i) => `<p>${i + 1}. ${t}</p>`).join('')}
    <p>建議順序：${top} → AI 對戰執白，開教練提醒。</p></div>`;
}

// ---------- 練習題 ----------
const pz = { cur: null, shown: false, tries: 0 };
const PROMPT = {
  win: '一手勝：下哪裡成五？',
  block: '對手有四，擋哪裡？',
  attack: '有殺著：找出活四、四三或雙活三',
  defend: '對手下一手有殺著，化解它（衝四爭先也可以，前提是之後仍安全）',
};
function pool() {
  const f = $('pzFilter').value;
  if (f === 'all') return PUZZLES;
  if (f === 'attackReal') return PUZZLES.filter(p => p.type === 'attack' && !p.gen);
  if (f === 'focus') return PUZZLES.filter(p => p.type === 'defend' || p.type === 'attack' || (p.mine && p.missed));
  return PUZZLES.filter(p => p.type === f);
}
function nextPuzzle() {
  const prog = store.get('prog', {}), P = pool();
  // 依熟練度加權：沒做過、錯過、你實戰失誤的優先
  const w = p => { const s = prog[p.id] || { ok: 0, bad: 0 }; return (1 + s.bad * 2 + (p.mine && p.missed ? 4 : 0) + (p.mine ? 1 : 0)) / (1 + s.ok * 3); };
  let tot = P.reduce((a, p) => a + w(p), 0), r = Math.random() * tot, pick = P[0];
  for (const p of P) { r -= w(p); if (r <= 0) { pick = p; break; } }
  if (pz.cur && P.length > 1 && pick.id === pz.cur.id) return nextPuzzle();
  pz.cur = pick; pz.shown = false; pz.tries = 0; pz.board = pick.b.split('').map(Number);
  const g = pick.gen ? null : GAMES[pick.g];
  const who = pick.mine ? '棋譜主人實戰中' + (pick.missed ? '<b class="c-acc">下錯了</b>' : '下對了') : '對手的局面';
  $('pzPrompt').innerHTML = `${CNAME(pick.c)}方 · ${PROMPT[pick.type]}`;
  $('pzMsg').className = 'msg'; $('pzMsg').innerHTML = g ? `<small>${g.date} 第 ${pick.k + 1} 手 · ${who}</small>` : '<small>AI 對局生成的殺著題</small>';
  updateScore();
  drawBoard($('pzBoard'), pz.board, { last: pick.last });
}
function updateScore() {
  const prog = store.get('prog', {}); let ok = 0, bad = 0;
  Object.values(prog).forEach(v => { ok += v.ok; bad += v.bad; });
  $('pzScore').textContent = `答對 ${ok} · 答錯 ${bad}`;
}
function record(ok) {
  const prog = store.get('prog', {}), s = prog[pz.cur.id] || { ok: 0, bad: 0 };
  ok ? s.ok++ : s.bad++; prog[pz.cur.id] = s; store.set('prog', prog); updateScore();
}
$('pzBoard').onclick = e => {
  const p = pz.cur; if (!p || pz.shown) return;
  const i = boardIndexFromEvent($('pzBoard'), e); if (i < 0 || pz.board[i]) return;
  if (p.a.includes(i)) {
    if (pz.tries === 0) record(true);
    pz.shown = true;
    const b = pz.board.slice(); b[i] = p.c;
    drawBoard($('pzBoard'), b, { last: i, hints: p.a.filter(x => x !== i), five: findFive(b) || [] });
    let extra = p.a.length > 1 ? `（其他正解：${p.a.filter(x => x !== i).map(moveName).join('、')}）` : '';
    if (p.mine && p.missed) extra += `<br>實戰中下的是 ${p.played >= 0 ? moveName(p.played) : '放棄'}。`;
    sfx.stone(); sfx.ok();
    $('pzMsg').className = 'msg ok'; $('pzMsg').innerHTML = `✓ 正確 ${moveName(i)} ${extra}`;
  } else {
    if (pz.tries === 0) record(false);
    pz.tries++;
    drawBoard($('pzBoard'), pz.board, { last: p.last, wrong: i });
    sfx.bad();
    $('pzMsg').className = 'msg bad'; $('pzMsg').textContent = `✗ ${moveName(i)} 不對，再想想（看對手的三和四）`;
  }
};
$('pzHint').onclick = () => {
  const p = pz.cur; if (!p) return;
  const a = p.a[0], x = a % N, y = Math.floor(a / N);
  $('pzMsg').className = 'msg'; $('pzMsg').textContent = `提示：答案在 ${String.fromCharCode(97 + Math.max(0, x - 1))}–${String.fromCharCode(97 + Math.min(14, x + 1))} 欄、${Math.max(1, y)}–${Math.min(15, y + 2)} 列附近`;
};
$('pzShow').onclick = () => {
  const p = pz.cur; if (!p) return;
  if (!pz.shown && pz.tries === 0) record(false);
  pz.shown = true;
  drawBoard($('pzBoard'), pz.board, { last: p.last, hints: p.a });
  $('pzMsg').className = 'msg'; $('pzMsg').textContent = `答案：${p.a.map(moveName).join('、')}`;
};
$('pzNext').onclick = nextPuzzle;
$('pzFilter').onchange = nextPuzzle;

// ---------- AI 對戰 ----------
const ai = { b: null, hist: [], me: WHITE, over: false };
function aiChoose(b, c, level) {
  const t = tacticalMove(b, c); if (t >= 0) return t;
  if (level !== 'easy') {
    const k = killerMoves(b, c); if (k.length) return k[0];
    if (killerMoves(b, opp(c)).length) {
      const d = defenses(b, c);
      if (d.length) { const rk = rankMoves(b, c); return rk.find(m => d.includes(m.i))?.i ?? d[0]; }
    }
  }
  return aiMove(b, c, level);
}
// 存一局到本機紀錄
function aiSave(result) {
  if (ai.saved || !ai.hist || ai.hist.length < (ai.me === WHITE ? 3 : 2)) return;
  const log = store.get('aiLog', []);
  log.unshift({ t: Date.now(), me: ai.me, level: $('aiLevel').value, result, moves: ai.hist.map(moveName) });
  store.set('aiLog', log.slice(0, 300));
  ai.saved = true;
  if (store.get('ghToken', '')) gistSync(true);
}
function aiNew() {
  if (ai.b && !ai.over) aiSave('未完');
  ai.saved = false;
  ai.b = new Array(N * N).fill(0); ai.hist = []; ai.over = false;
  ai.me = +$('aiColor').value;
  if (ai.me === WHITE) aiPlay(7 * N + 7, BLACK, true);
  $('aiMsg').textContent = ai.me === BLACK ? '你先手（黑），請下。' : '你執白，輪到你。';
  aiDraw(); aiRecordText();
}
function aiPlay(i, c, silent) { ai.b[i] = c; ai.hist.push(i); if (!silent) sfx.stone(); }
function aiDraw(extra = {}) {
  if (!ai.b) return aiNew();
  drawBoard($('aiBoard'), ai.b, { last: ai.hist[ai.hist.length - 1], five: findFive(ai.b) || [], ...extra });
}
function aiRecordText() {
  const r = store.get('aiRec', { w: 0, l: 0 });
  $('aiRecord').textContent = `對 AI：${r.w} 勝 ${r.l} 敗`;
}
function aiEnd(iWon) {
  ai.over = true;
  aiSave(iWon ? '勝' : '負');
  const r = store.get('aiRec', { w: 0, l: 0 }); iWon ? r.w++ : r.l++; store.set('aiRec', r); aiRecordText();
  setTimeout(iWon ? sfx.win : sfx.lose, 150);
  $('aiMsg').textContent = iWon ? '你贏了！' : 'AI 勝。按悔棋看看哪一步沒防到。';
}
function coachBefore() {
  // 輪到你下之前：提醒威脅
  ai.oppThreat = false;
  if (!$('aiCoach').checked) return '';
  const me = ai.me, o = opp(me);
  if (winningPoints(ai.b, me).length) return '你有一手成五！';
  if (winningPoints(ai.b, o).length) return '⚠ 對手有四，必須擋。';
  if (killerMoves(ai.b, me).some(m => forcedWin(ai.b, m, me))) return '你有殺著，找找看。';
  if (killerMoves(ai.b, o).some(m => forcedWin(ai.b, m, o))) { ai.oppThreat = true; setTimeout(sfx.warn, 150); return '⚠ 對手下一手有殺著（活四/四三/三三），先化解！'; }
  return '';
}
$('aiBoard').onclick = e => {
  if (ai.over || ai.busy) return;
  const i = boardIndexFromEvent($('aiBoard'), e); if (i < 0 || ai.b[i]) return;
  const me = ai.me, o = opp(me);
  // 先畫出你的子，重的計算放到下一個畫面之後，避免手機卡頓
  const needDefend = $('aiCoach').checked && ai.oppThreat;
  aiPlay(i, me);
  if (makesFive(ai.b, i, me)) { aiDraw(); return aiEnd(true); }
  ai.busy = true; aiDraw();
  $('aiMsg').textContent = 'AI 思考中…';
  setTimeout(() => {
    // 判斷這手有沒有化解：衝四爭先，或下完後對手已無殺著
    const defOk = !needDefend || winsNear(ai.b, i, me).length > 0 || !killerMoves(ai.b, o).length;
    const m = aiChoose(ai.b, o, $('aiLevel').value);
    aiPlay(m, o); ai.busy = false;
    if (makesFive(ai.b, m, o)) { aiDraw(); return aiEnd(false); }
    aiDraw();
    const tip = coachBefore();
    $('aiMsg').textContent = defOk ? (tip || `AI 下 ${moveName(m)}，輪到你。`) : `✗ 上一手沒化解對手殺著，可以悔棋重下。 ${tip}`;
  }, 20);
};
$('aiUndo').onclick = () => {
  if (ai.busy) return;
  const keep = ai.me === WHITE ? 1 : 0;
  do { const i = ai.hist.pop(); ai.b[i] = 0; } while (ai.hist.length > keep && ai.b && (ai.hist.length % 2) !== (ai.me === BLACK ? 0 : 1));
  ai.over = false; ai.saved = false; aiDraw(); $('aiMsg').textContent = coachBefore() || '已悔棋，輪到你。';
};
$('aiNew').onclick = aiNew;
$('aiColor').onchange = aiNew;

// ---------- 對戰紀錄 ----------
const LV = { easy: '簡單', normal: '普通', hard: '困難' };
const lg = { game: null, step: 0 };
function renderLog() {
  $('logView').hidden = true; $('logList').hidden = false;
  const log = store.get('aiLog', []);
  if (!log.length) { $('logList').innerHTML = syncCard() + '<div class="card">還沒有紀錄。和 AI 下完一局（或下到一半按新局）就會自動存檔。</div>'; bindSync(); return; }
  const by = {}; log.forEach(g => { const k = (g.me === BLACK ? '黑' : '白') + LV[g.level]; by[k] = by[k] || { w: 0, l: 0 }; if (g.result === '勝') by[k].w++; if (g.result === '負') by[k].l++; });
  const sum = Object.entries(by).map(([k, v]) => `<div class="row"><span>執${k}</span><b>${v.w} 勝 ${v.l} 敗</b></div>`).join('');
  $('logList').innerHTML = syncCard() + `<div class="card"><h3>對 AI 戰績</h3>${sum}</div>` + log.map((g, n) => {
    const d = new Date(g.t), ds = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const col = g.result === '勝' ? 'var(--ok)' : g.result === '負' ? 'var(--acc)' : 'var(--muted)';
    return `<div class="card logItem" data-n="${n}" style="cursor:pointer"><div class="row"><span>${ds} · 執${g.me === BLACK ? '黑' : '白'} · ${LV[g.level]}</span><b style="color:${col}">${g.result}</b></div><small>${g.moves.length} 手 · 點擊回放</small></div>`;
  }).join('') + '<div class="bar"><button id="logExport">匯出紀錄 (JSON)</button><button id="logClear">清除全部</button></div>';
  document.querySelectorAll('.logItem').forEach(el => el.onclick = () => openLog(log[+el.dataset.n]));
  $('logExport').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(log, null, 1)], { type: 'application/json' })); a.download = 'gomoku-ai-log.json'; a.click(); };
  bindSync();
  $('logClear').onclick = () => { if (confirm('確定清除全部對戰紀錄？無法復原。')) { store.set('aiLog', []); renderLog(); } };
}
function openLog(g) {
  lg.game = g; lg.idx = g.moves.map(parseMove); lg.step = lg.idx.length;
  $('logList').hidden = true; $('logView').hidden = false;
  $('logTitle').textContent = `執${g.me === BLACK ? '黑' : '白'} · ${LV[g.level]} · ${g.result}`;
  drawLog();
}
function drawLog() {
  const b = new Array(N * N).fill(0), shown = lg.idx.slice(0, lg.step);
  shown.forEach((i, k) => { b[i] = k % 2 === 0 ? BLACK : WHITE; });
  drawBoard($('logBoard'), b, { last: $('logNums').checked ? -1 : shown[shown.length - 1], five: findFive(b) || [], nums: $('logNums').checked ? shown : null });
  $('logStep').textContent = `${lg.step} / ${lg.idx.length}`;
}
const logGo = s => { lg.step = Math.max(0, Math.min(lg.idx.length, s)); drawLog(); };
$('logFirst').onclick = () => logGo(0);
$('logPrev').onclick = () => logGo(lg.step - 1);
$('logNext').onclick = () => logGo(lg.step + 1);
$('logLast').onclick = () => logGo(lg.idx.length);
$('logNums').onchange = drawLog;
$('logBack').onclick = renderLog;

window.addEventListener('resize', () => { if (pz.cur) drawBoard($('pzBoard'), pz.board, { last: pz.cur.last }); aiDraw(); });
renderWeak();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
// 離開頁面時保存未完對局
window.addEventListener('pagehide', () => { if (ai.b && !ai.over) aiSave('未完'); });

// ---------- GitHub Gist 雲端同步 ----------
// token 只存在本機 localStorage，不會送到 api.github.com 以外的地方
// vault.json：用密碼加密的 token（tools/encrypt-token.mjs 產生），PBKDF2-SHA256 + AES-GCM
let VAULT = null;
fetch('vault.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(v => { VAULT = v; if ($('log').classList.contains('on')) renderLog(); }).catch(() => {});
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function vaultDecrypt(v, pw) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(v.salt), iterations: v.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(v.iv) }, key, unb64(v.ct)));
}
const GIST_DESC = 'gomoku-trainer-sync', GIST_FILE = 'gomoku-sync.json';
// 檔名：每個使用者一個檔案，存在擁有者的同一個 gist
function userFile(name) {
  const n = name.trim().toLowerCase();
  if (/^[a-z0-9_-]{1,40}$/.test(n)) return `u-${n}.json`;
  return 'u-x' + [...new TextEncoder().encode(n)].map(b => b.toString(16).padStart(2, '0')).join('') + '.json';
}
function syncCard() {
  const tok = store.get('ghToken', ''), last = store.get('syncAt', 0), name = store.get('syncName', '');
  const lastTxt = last ? new Date(last).toLocaleString() : '尚未同步';
  if (tok) return `<div class="card"><h3>雲端同步</h3>
    <div class="row"><span>使用者</span><b>${name ? escapeHtml(name) : '（擁有者 token）'}</b></div>
    <div class="row"><span>上次同步</span><small id="syncAt">${lastTxt}</small></div>
    <div class="bar"><button id="ghSync" class="primary">立即同步</button><button id="ghLogout">登出</button></div>
    <p id="syncMsg" class="msg"></p></div>`;
  if (VAULT) return `<div class="card"><h3>雲端同步</h3>
    <p style="margin:4px 0"><small>輸入你的名字和共用密碼。紀錄依名字分開保存，換手機用同一個名字登入就能接著用。</small></p>
    <div class="bar"><input id="syncNameIn" type="text" placeholder="你的名字（例如 amy）" autocomplete="username" maxlength="20" style="flex:1;font:inherit;padding:8px 12px;border-radius:8px;border:var(--bw) solid var(--border);background:var(--btn);color:var(--ink)"></div>
    <div class="bar"><input id="vaultPw" type="password" placeholder="共用密碼" autocomplete="current-password" style="flex:1">
    <button id="vaultOpen" class="primary">登入並同步</button></div><p id="syncMsg" class="msg"></p></div>`;
  return `<div class="card"><h3>雲端同步</h3><p><small>尚未設定。紀錄目前只存在這台裝置，可用下方「匯出紀錄」備份。</small></p></div>`;
}
function escapeHtml(t) { return t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
function bindSync() {
  const msg = t => { const m = $('syncMsg'); if (m) m.textContent = t; };
  if ($('vaultOpen')) {
    $('syncNameIn').value = store.get('lastName', '');
    const go = async () => {
      const name = $('syncNameIn').value.trim(), pw = $('vaultPw').value;
      if (!name) return msg('請輸入名字');
      if (!pw) return msg('請輸入密碼');
      msg('登入中…');
      let t;
      try { t = await vaultDecrypt(VAULT, pw); } catch { return msg('密碼錯誤'); }
      store.set('ghToken', t); store.set('syncName', name); store.set('lastName', name); store.set('gistId', '');
      msg('同步中…');
      const r = await gistSync(); if (r !== true) { store.set('ghToken', ''); store.set('syncName', ''); msg(r); } else renderLog();
    };
    $('vaultOpen').onclick = go;
    $('vaultPw').onkeydown = e => { if (e.key === 'Enter') go(); };
  }
  if ($('ghSync')) $('ghSync').onclick = async () => { msg('同步中…'); const r = await gistSync(); r === true ? renderLog() : msg(r); };
  if ($('ghLogout')) $('ghLogout').onclick = () => {
    if (!confirm('登出這台裝置的雲端同步？雲端的 gist 不會被刪除。')) return;
    const wipe = confirm('要不要同時清除這台裝置上的紀錄與練習進度？\n（換別人用這台裝置時請按「確定」，避免紀錄混到別人名下）');
    ['ghToken', 'gistId', 'ghUser', 'syncAt', 'syncName'].forEach(k => store.set(k, ''));
    if (wipe) ['aiLog', 'prog', 'aiRec'].forEach(k => localStorage.removeItem('gt.' + k));
    aiRecordText(); updateScore(); renderLog();
  };
}
async function gh(path, opt = {}) {
  const r = await fetch('https://api.github.com' + path, { ...opt, cache: 'no-store', headers: { Authorization: 'Bearer ' + store.get('ghToken', ''), Accept: 'application/vnd.github+json', ...(opt.body ? { 'Content-Type': 'application/json' } : {}) } });
  if (!r.ok) {
    let m = ''; try { m = (await r.json()).message || ''; } catch { }
    if (/Enterprise Managed/i.test(m)) throw new Error('這是公司（企業託管）帳號，不能用 gist。請改用個人帳號的 token，並刪掉這個 token。');
    throw new Error(r.status === 401 ? 'token 無效或已撤銷' : r.status === 403 || r.status === 404 ? 'token 沒有 gist 權限（建立時要勾 gist）' : 'GitHub 錯誤 ' + r.status);
  }
  return r.json();
}
function mergeData(remote) {
  const byT = new Map();
  [...(remote.aiLog || []), ...store.get('aiLog', [])].forEach(g => byT.set(g.t, g));
  const log = [...byT.values()].sort((a, b) => b.t - a.t).slice(0, 300);
  const prog = { ...(remote.prog || {}) };
  Object.entries(store.get('prog', {})).forEach(([id, v]) => {
    const r = prog[id] || { ok: 0, bad: 0 };
    prog[id] = { ok: Math.max(r.ok, v.ok), bad: Math.max(r.bad, v.bad) };
  });
  const aiRec = { w: log.filter(g => g.result === '勝').length, l: log.filter(g => g.result === '負').length };
  return { v: 1, aiLog: log, prog, aiRec };
}
let syncing = null;
async function gistSync(silent) {
  if (syncing) return syncing;
  syncing = (async () => {
    try {
      const FILE = store.get('syncName', '') ? userFile(store.get('syncName', '')) : GIST_FILE;
      let id = store.get('gistId', ''), remote = {};
      if (!id) {
        for (let page = 1; page <= 5 && !id; page++) {
          const list = await gh(`/gists?per_page=100&page=${page}`);
          const f = list.find(x => x.description === GIST_DESC); if (f) id = f.id;
          if (list.length < 100) break;
        }
      }
      if (id) {
        const g = await gh('/gists/' + id);
        const f = g.files[FILE];
        if (f) { let txt = f.content; if (f.truncated) txt = await (await fetch(f.raw_url, { cache: 'no-store' })).text(); try { remote = JSON.parse(txt); } catch { } }
      }
      const data = mergeData(remote);
      const body = JSON.stringify({ description: GIST_DESC, files: { [FILE]: { content: JSON.stringify(data) } } });
      if (id) await gh('/gists/' + id, { method: 'PATCH', body });
      else id = (await gh('/gists', { method: 'POST', body: JSON.stringify({ ...JSON.parse(body), public: false }) })).id;
      store.set('gistId', id); store.set('aiLog', data.aiLog); store.set('prog', data.prog); store.set('aiRec', data.aiRec);
      store.set('syncAt', Date.now());
      aiRecordText(); updateScore();
      return true;
    } catch (e) {
      return silent ? false : (navigator.onLine ? e.message : '離線中，稍後再同步');
    } finally { setTimeout(() => { syncing = null; }, 0); }
  })();
  return syncing;
}
if (store.get('ghToken', '')) gistSync(true);

// ---------- 手機長按放大鏡瞄準 ----------
// 按住約 0.25 秒出現放大鏡（在手指上方），移動手指對準交叉點，放開即落子；
// 輕點仍照原本方式落子。手指移出棋盤後放開則取消。
function attachLoupe(cv) {
  const SIZE = 110, ZOOM = 1.3;
  const lp = document.createElement('canvas');
  lp.className = 'loupe';
  Object.assign(lp.style, { position: 'fixed', display: 'none', width: SIZE + 'px', height: SIZE + 'px', pointerEvents: 'none', zIndex: 10, borderRadius: '50%', boxShadow: '0 4px 16px #0006' });
  lp.width = lp.height = SIZE * (window.devicePixelRatio || 1);
  document.body.appendChild(lp);
  let timer = null, active = false, target = -1, start = null;

  const snap = (cx, cy) => {
    const r = cv.getBoundingClientRect(), cell = r.width / (N + 1);
    const x = Math.round((cx - r.left) / cell - 1), yy = Math.round((cy - r.top) / cell - 1);
    if (!inside(x, yy)) return null;
    return { i: (N - 1 - yy) * N + x, px: r.left + (x + 1) * cell, py: r.top + (yy + 1) * cell, cell, r };
  };
  const draw = (cx, cy) => {
    const s = snap(cx, cy);
    target = s ? s.i : -1;
    const dpr = window.devicePixelRatio || 1, g = lp.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, lp.width, lp.height);
    g.save(); g.beginPath(); g.arc(lp.width / 2, lp.height / 2, lp.width / 2 - 2, 0, 7); g.clip();
    const T = theme();
    g.fillStyle = T.board; g.fillRect(0, 0, lp.width, lp.height);
    const r = cv.getBoundingClientRect(), k = cv.width / r.width;
    // 以對準的交叉點（沒有則用手指位置）為中心放大
    const fx = s ? s.px : cx, fy = s ? s.py : cy;
    const srcW = (SIZE / ZOOM) * k;
    g.drawImage(cv, (fx - r.left) * k - srcW / 2, (fy - r.top) * k - srcW / 2, srcW, srcW, 0, 0, lp.width, lp.height);
    const c = lp.width / 2, ok = s && canPlace(cv, s.i);
    if (s) {
      const rad = s.cell * ZOOM * dpr * .45;
      g.beginPath(); g.arc(c, c, rad, 0, 7);
      g.strokeStyle = ok ? T.mark : '#888'; g.lineWidth = 3 * dpr; g.stroke();
    }
    g.strokeStyle = T.mark; g.lineWidth = (T.eink ? 2 : 1.5) * dpr;
    g.beginPath(); g.moveTo(c, 6 * dpr); g.lineTo(c, lp.height - 6 * dpr); g.moveTo(6 * dpr, c); g.lineTo(lp.width - 6 * dpr, c); g.stroke();
    g.restore();
    g.beginPath(); g.arc(c, c, lp.width / 2 - 2, 0, 7); g.strokeStyle = T.eink ? '#000' : T.line; g.lineWidth = 3 * dpr; g.stroke();
    if (s) { g.fillStyle = T.eink ? '#000' : T.line; g.font = `bold ${14 * dpr}px sans-serif`; g.textAlign = 'center'; g.fillText(moveName(s.i) + (ok ? '' : ' ✗'), c, lp.height - 14 * dpr); }
    // 放在手指上方；太靠上時改放側邊
    let lx = cx - SIZE / 2, ly = cy - SIZE - 40;
    if (ly < 4) { ly = Math.max(4, cy - SIZE / 2); lx = cx < innerWidth / 2 ? cx + 50 : cx - SIZE - 50; }
    lp.style.left = Math.max(4, Math.min(innerWidth - SIZE - 4, lx)) + 'px';
    lp.style.top = ly + 'px';
  };
  const end = () => { clearTimeout(timer); timer = null; active = false; lp.style.display = 'none'; };

  cv.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) return end();
    const t = e.touches[0]; start = { x: t.clientX, y: t.clientY };
    timer = setTimeout(() => {
      active = true; lp.style.display = 'block'; draw(start.x, start.y);
      if (navigator.vibrate) navigator.vibrate(10);
    }, 250);
  }, { passive: true });
  cv.addEventListener('touchmove', e => {
    const t = e.touches[0];
    if (active) { e.preventDefault(); draw(t.clientX, t.clientY); }
    else if (timer && Math.hypot(t.clientX - start.x, t.clientY - start.y) > 10) { clearTimeout(timer); timer = null; }
  }, { passive: false });
  cv.addEventListener('touchend', e => {
    if (active) {
      e.preventDefault(); // 擋掉之後的 click
      const i = target; end();
      if (i >= 0 && cv.onclick) {
        const r = cv.getBoundingClientRect(), cell = r.width / (N + 1);
        cv.onclick({ clientX: r.left + (i % N + 1) * cell, clientY: r.top + (N - Math.floor(i / N)) * cell });
      }
    } else end();
  }, { passive: false });
  cv.addEventListener('touchcancel', end);
  cv.addEventListener('contextmenu', e => e.preventDefault());
}
function canPlace(cv, i) {
  if (cv.id === 'aiBoard') return !ai.b[i] && !ai.over;
  if (cv.id === 'pzBoard') return !pz.board[i] && !pz.shown;
  return false;
}
attachLoupe($('aiBoard'));
attachLoupe($('pzBoard'));

// ---------- 名詞說明 ----------
// 圖例：每列字串，X 黑、O 白、. 空、* 關鍵點（下這裡）、| 棋盤邊或被擋
const TERMS = [
  ['基本', [
    ['連五', '同色五子連成一線（橫、直、斜），就贏了。本站規則五子以上都算贏。', ['.XXXXX.']],
    ['先手 / 後手', '黑先下是先手，白是後手。先手有主動權；後手要先防守，再找機會反擊。你執白勝率較低，就是後手防守還不夠。', null],
  ]],
  ['四（下一手就能成五）', [
    ['活四', '兩端都空的四連。對手只能擋一頭，下一手必勝。', ['.XXXX.']],
    ['衝四（死四）', '只剩一個點能成五的四，一頭被擋或中間有空格。對手擋住那一點就沒事，但對手「必須」擋，所以衝四能爭取先手。', ['OXXXX*', 'XX*XX', 'X*XXX']],
  ]],
  ['三（再下一手會變成四）', [
    ['活三', '兩端都空的三子，再下一手能變活四。對手必須立刻處理，否則就輸。分「連三」和中間空一格的「跳三」。', ['..XXX..', '.X.XX.']],
    ['眠三', '一頭被擋的三子，最多只能變衝四，威脅小，不必急著擋。', ['OXXX..']],
    ['活二 / 眠二', '兩端空的兩子是活二，能發展成活三；被擋一頭是眠二。開局時多做活二，替之後的活三鋪路。', ['..XX..']],
  ]],
  ['殺著（必勝手）', [
    ['四三', '一手同時做出一個四和一個活三。對手擋四，你就把活三變活四，必勝。最常見的勝法，也是你最常被殺的方式。', null],
    ['雙四', '一手做出兩個四，對手只能擋一個。', null],
    ['三三', '一手做出兩個活三。對手只擋得了一個，另一個變活四。', null],
    ['殺著', '本站把活四、雙四、四三、三三統稱「殺著」：下了之後對手怎麼擋都輸。練習題「進攻：找殺著」就是在練找這一手。', null],
  ]],
  ['防守', [
    ['擋四', '對手有四，一定要擋在成五的那一點，沒有例外。', ['OOOO*']],
    ['化解殺著', '對手下一手就有殺著時，要提前破壞：擋在他的關鍵點，或擋住他的活三。這是你的最大弱點（實戰失誤率約 40%），練習題「防守」專練這個。', null],
    ['衝四爭先', '自己衝四，逼對手擋，一來一往搶到先手再去防守或進攻。前提是衝完之後自己仍然安全。', null],
    ['活三要擋哪', '連三擋兩端其中一頭；跳三通常擋中間的空格最有效，因為一次破壞整條線。', ['.X*XX.']],
  ]],
  ['其他', [
    ['禁手', '正式「連珠」規則限制黑棋不能下三三、四四、長連。本站和 PlayOK 五子棋都沒有禁手，黑白都能用三三。', null],
    ['棋盤座標', '橫向 a–o，縱向 1–15，例如天元是 h8。', null],
  ]],
];
function miniBoard(rows) {
  const W = rows[0].length, H = rows.length, c = 26;
  const cv = document.createElement('canvas'), dpr = window.devicePixelRatio || 1;
  cv.width = (W * c + 8) * dpr; cv.height = (H * c + 8) * dpr; cv.style.width = (W * c + 8) + 'px'; cv.style.height = (H * c + 8) + 'px';
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const T = theme();
  g.fillStyle = T.board; g.fillRect(0, 0, W * c + 8, H * c + 8);
  g.strokeStyle = T.line; g.lineWidth = T.eink ? 1.5 : 1;
  for (let y = 0; y < H; y++) { g.beginPath(); g.moveTo(4, 4 + y * c + c / 2); g.lineTo(4 + W * c, 4 + y * c + c / 2); g.stroke(); }
  for (let x = 0; x < W; x++) { g.beginPath(); g.moveTo(4 + x * c + c / 2, 4); g.lineTo(4 + x * c + c / 2, 4 + H * c); g.stroke(); }
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    const px = 4 + x * c + c / 2, py = 4 + y * c + c / 2;
    if (ch === 'X' || ch === 'O') { g.beginPath(); g.arc(px, py, c * .42, 0, 7); g.fillStyle = ch === 'X' ? T.black : T.white; g.fill(); const e = ch === 'X' ? T.bEdge : T.wEdge; if (e) { g.strokeStyle = e; g.lineWidth = T.eink ? 2 : 1; g.stroke(); g.strokeStyle = T.line; g.lineWidth = T.eink ? 1.5 : 1; } }
    if (ch === '*') { g.beginPath(); g.arc(px, py, c * .22, 0, 7); if (T.eink) { g.lineWidth = 3; g.strokeStyle = '#000'; g.stroke(); g.lineWidth = 1.5; } else { g.fillStyle = T.mark; g.fill(); } }
  }));
  return cv;
}
function renderTerms() {
  const el = $('terms'); if (el.dataset.done) return; el.dataset.done = 1;
  el.innerHTML = `<div class="card"><small>圖例：黑子、白子，${theme().eink ? '<b>空心粗圈</b>' : '<b class="c-acc">橘點</b>'}＝關鍵點（該下或該擋的地方）。</small></div>`;
  TERMS.forEach(([sec, items]) => {
    const card = document.createElement('div'); card.className = 'card';
    card.innerHTML = `<h3>${sec}</h3>`;
    items.forEach(([name, desc, pic]) => {
      const d = document.createElement('div'); d.style.margin = '10px 0';
      d.innerHTML = `<b>${name}</b><p style="margin:4px 0">${desc}</p>`;
      const PICS = {
        '活四': [['.XXXX.']], '四三': [['........', '........', '.....X..', '.....X..', '.OXXX*..', '........', '........']],
        '三三': [['.......', '...X...', '...X...', '.XX*...', '.......']], '雙四': [['XXX.*.XXX']],
      };
      const pics = PICS[name] || (pic ? pic.map(r => [r]) : []);
      const wrap = document.createElement('div'); wrap.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';
      pics.forEach(p => wrap.appendChild(miniBoard(p)));
      d.appendChild(wrap); card.appendChild(d);
    });
    el.appendChild(card);
  });
}

// 鎖定縮放：iOS Safari 不理 user-scalable=no，另外擋雙指與連點放大
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
let lastTouchEnd = 0;
document.addEventListener('touchend', e => {
  const now = Date.now();
  if (now - lastTouchEnd < 350 && !e.target.closest('input, select, textarea')) e.preventDefault();
  lastTouchEnd = now;
}, { passive: false });

// ---------- 設定 ----------
function renderSettings() {
  const t = store.get('theme', 'light');
  $('settings').innerHTML = `<div class="card"><h3>配色</h3><div class="themes">${Object.entries(THEMES).map(([k, v]) =>
    `<button data-theme="${k}" class="${k === t ? 'on' : ''}"><span class="swatch" style="background:${v.board};${k === 'dark' ? '' : ''}"></span>${v.name}</button>`).join('')}</div>
    <p><small>閱讀器模式給電子紙閱讀器（Kindle、Kobo、Boox 等）用：純黑白、粗線、無陰影，最後一手、提示、錯誤改用形狀標示，不靠顏色。</small></p></div>
    <div class="card"><h3>音效</h3><div class="bar"><button id="sndSet">${store.get('sound', true) ? '🔊 開' : '🔇 關'}</button></div></div>`;
  document.querySelectorAll('.themes button').forEach(b => b.onclick = () => { applyTheme(b.dataset.theme); redrawAll(); });
  $('sndSet').onclick = () => { store.set('sound', !store.get('sound', true)); sndShow(); renderSettings(); };
}
function redrawAll() {
  if (pz.cur) drawBoard($('pzBoard'), pz.board, { last: pz.cur.last });
  if (ai.b) aiDraw();
  if (lg.idx) drawLog();
  const te = $('terms'); delete te.dataset.done; te.innerHTML = ''; if (te.classList.contains('on')) renderTerms();
}
