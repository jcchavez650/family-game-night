// ================= Games part 1: board games =================
const DIRS8 = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const firstOf = (n, p) => p ? ((p.first || 0) + 1) % n : 0;
function lineLen(b, R, C, r, c) {
  const p = b[r * C + c]; let best = 0;
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    let k = 1;
    for (const sg of [1, -1]) { let rr = r + dr * sg, cc = c + dc * sg; while (rr >= 0 && rr < R && cc >= 0 && cc < C && b[rr * C + cc] === p) { k++; rr += dr * sg; cc += dc * sg; } }
    best = Math.max(best, k);
  }
  return best;
}
// The cells of the winning line through (r,c), or null if shorter than `need`.
function winLine(b, R, C, r, c, need) {
  const p = b[r * C + c];
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const cells = [r * C + c];
    for (const sg of [1, -1]) { let rr = r + dr * sg, cc = c + dc * sg; while (rr >= 0 && rr < R && cc >= 0 && cc < C && b[rr * C + cc] === p) { cells.push(rr * C + cc); rr += dr * sg; cc += dc * sg; } }
    if (cells.length >= need) return cells;
  }
  return null;
}

// ---------- 1. Checkers ----------
function ckMoves(b, i, capsOnly) {
  const p = b[i]; if (!p) return [];
  const r = i >> 3, c = i & 7;
  const dirs = p.k ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : (p.p === 0 ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]]);
  const out = [];
  for (const [dr, dc] of dirs) {
    const r1 = r + dr, c1 = c + dc; if (r1 < 0 || r1 > 7 || c1 < 0 || c1 > 7) continue;
    const t = b[r1 * 8 + c1];
    if (!t) { if (!capsOnly) out.push({ to: r1 * 8 + c1 }); }
    else if (t.p !== p.p) { const r2 = r1 + dr, c2 = c1 + dc; if (r2 >= 0 && r2 < 8 && c2 >= 0 && c2 < 8 && !b[r2 * 8 + c2]) out.push({ to: r2 * 8 + c2, cap: r1 * 8 + c1 }); }
  }
  return out;
}
const ckAny = (b, p) => range(64).some(i => b[i] && b[i].p === p && ckMoves(b, i).length);
// All legal moves for player p. House rule: jumping is optional.
function ckLegal(s, p) {
  const out = [];
  for (let i = 0; i < 64; i++) { if (!s.b[i] || s.b[i].p !== p) continue; if (s.chain != null && s.chain !== i) continue; for (const m of ckMoves(s.b, i, s.chain != null)) out.push({ from: i, to: m.to, cap: m.cap }); }
  return out;
}
reg({
  id: 'checkers', name: 'Checkers', emoji: '🔴', min: 2, max: 2, blurb: 'Jump pieces, get kinged, clear the board.',
  init: (n, p) => { const f = firstOf(2, p); const b = Array(64).fill(null); for (let i = 0; i < 64; i++) { const r = i >> 3, c = i & 7; if ((r + c) % 2) { if (r < 3) b[i] = { p: 1, k: false }; if (r > 4) b[i] = { p: 0, k: false }; } } return { b, turn: f, first: f, chain: null, last: null, quiet: 0, winners: null }; },
  score: (s, i) => s.b.filter(x => x && x.p === i).length + ' pcs',
  render(c) {
    const s = c.s, ui = c.ui, flip = c.me === 1;
    if (s.chain != null && c.my) ui.sel = s.chain;
    if (!c.my) ui.sel = null;
    const legal = c.my ? ckLegal(s, c.me) : [];
    const tg = ui.sel != null ? legal.filter(m => m.from === ui.sel) : [];
    const tap = i => {
      if (!c.my) return;
      const m = tg.find(m => m.to === i);
      if (m) {
        const from = ui.sel; ui.sel = null;
        c.act(s => G.checkers.move(s, c.me, { from, to: m.to }, c.nm));
        return;
      }
      if (s.chain != null) return;
      if (s.b[i] && s.b[i].p === c.me) {
        if (!legal.some(m => m.from === i)) return;
        ui.sel = i; render();
      }
    };
    c.el.append(grid(8, 8, (vr, vc) => {
      const r = flip ? 7 - vr : vr, col = flip ? 7 - vc : vc, i = r * 8 + col, p = s.b[i];
      const dk = (r + col) % 2 === 1;
      return h('button', { class: 'cell ' + (dk ? 'dk' : 'lt') + (ui.sel === i ? ' sel' : '') + (tg.some(m => m.to === i) ? ' tgt' : '') + (s.last && s.last.includes(i) ? ' lastmv' : ''), onclick: () => tap(i) }, p ? dot(SEAT[p.p], p.k ? '👑' : null) : null);
    }, 'checker'));
    if (c.my) c.el2.append(h('p', { class: 'muted center' }, s.chain != null ? 'Jump again with the same piece.' : 'Tap your piece, then tap where to move.'));
  }
});

// ---------- 2. Chess ----------
const CHG = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
function chInit() { const b = Array(64).fill(null), back = 'RNBQKBNR'; for (let c = 0; c < 8; c++) { b[c] = 'b' + back[c]; b[8 + c] = 'bP'; b[48 + c] = 'wP'; b[56 + c] = 'w' + back[c]; } return b; }
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const inb = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
function chAttacked(b, sq, by) {
  const r = sq >> 3, c = sq & 7;
  const pr = by === 'w' ? r + 1 : r - 1;
  for (const dc of [-1, 1]) { const cc = c + dc; if (inb(pr, cc) && b[pr * 8 + cc] === by + 'P') return true; }
  for (const [dr, dc] of KN) { const rr = r + dr, cc = c + dc; if (inb(rr, cc) && b[rr * 8 + cc] === by + 'N') return true; }
  for (const [dr, dc] of DIRS8) { const rr = r + dr, cc = c + dc; if (inb(rr, cc) && b[rr * 8 + cc] === by + 'K') return true; }
  for (const [dr, dc] of DIRS8) {
    const diag = dr && dc; let rr = r + dr, cc = c + dc;
    while (inb(rr, cc)) { const p = b[rr * 8 + cc]; if (p) { if (p[0] === by && (p[1] === 'Q' || (diag ? p[1] === 'B' : p[1] === 'R'))) return true; break; } rr += dr; cc += dc; }
  }
  return false;
}
function chPseudo(s, sq) {
  const b = s.b, p = b[sq]; if (!p) return [];
  const col = p[0], t = p[1], r = sq >> 3, c = sq & 7, opp = col === 'w' ? 'b' : 'w', out = [];
  const add = (rr, cc, ex) => out.push(Object.assign({ from: sq, to: rr * 8 + cc }, ex || {}));
  if (t === 'P') {
    const d = col === 'w' ? -1 : 1, start = col === 'w' ? 6 : 1;
    if (inb(r + d, c) && !b[(r + d) * 8 + c]) { add(r + d, c); if (r === start && !b[(r + 2 * d) * 8 + c]) add(r + 2 * d, c, { dbl: true }); }
    for (const dc of [-1, 1]) { const rr = r + d, cc = c + dc; if (!inb(rr, cc)) continue; const tp = b[rr * 8 + cc]; if (tp && tp[0] === opp) add(rr, cc); else if (s.ep === rr * 8 + cc) add(rr, cc, { ep: true }); }
  } else if (t === 'N' || t === 'K') {
    for (const [dr, dc] of (t === 'N' ? KN : DIRS8)) { const rr = r + dr, cc = c + dc; if (inb(rr, cc) && (!b[rr * 8 + cc] || b[rr * 8 + cc][0] === opp)) add(rr, cc); }
    if (t === 'K' && sq === (col === 'w' ? 60 : 4) && !chAttacked(b, sq, opp)) {
      if (s.castle[col + 'K'] && !b[sq + 1] && !b[sq + 2] && b[sq + 3] === col + 'R' && !chAttacked(b, sq + 1, opp) && !chAttacked(b, sq + 2, opp)) add(r, c + 2, { castle: 'K' });
      if (s.castle[col + 'Q'] && !b[sq - 1] && !b[sq - 2] && !b[sq - 3] && b[sq - 4] === col + 'R' && !chAttacked(b, sq - 1, opp) && !chAttacked(b, sq - 2, opp)) add(r, c - 2, { castle: 'Q' });
    }
  } else {
    const ds = t === 'R' ? [[0, 1], [0, -1], [1, 0], [-1, 0]] : t === 'B' ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : DIRS8;
    for (const [dr, dc] of ds) { let rr = r + dr, cc = c + dc; while (inb(rr, cc)) { const tp = b[rr * 8 + cc]; if (!tp) add(rr, cc); else { if (tp[0] === opp) add(rr, cc); break; } rr += dr; cc += dc; } }
  }
  return out;
}
function chApply(s, m) {
  const b = s.b, p = b[m.from], col = p[0];
  if (b[m.to] || m.ep) { s.cap = s.cap || { w: [], b: [] }; s.cap[col].push(m.ep ? (col === 'w' ? 'bP' : 'wP') : b[m.to]); }
  b[m.to] = p; b[m.from] = null;
  if (m.ep) b[m.to + (col === 'w' ? 8 : -8)] = null;
  if (m.castle === 'K') { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = null; }
  if (m.castle === 'Q') { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = null; }
  if (p[1] === 'P' && (m.to < 8 || m.to >= 56)) b[m.to] = col + 'Q';
  s.ep = m.dbl ? (m.from + m.to) / 2 : null;
  if (p[1] === 'K') { s.castle[col + 'K'] = false; s.castle[col + 'Q'] = false; }
  for (const [sq, key] of [[63, 'wK'], [56, 'wQ'], [7, 'bK'], [0, 'bQ']]) if (m.from === sq || m.to === sq) s.castle[key] = false;
}
// Draw rules: not enough pieces to checkmate, 50 moves each with no capture or pawn move, or the same position 3 times.
function chInsufficient(b) {
  const pcs = b.filter(Boolean).filter(p => p[1] !== 'K');
  if (pcs.some(p => 'PQR'.includes(p[1]))) return false;
  if (pcs.length <= 1) return true; // K v K, K+B v K, K+N v K
  if (pcs.every(p => p[1] === 'B')) { const sq = b.map((p, i) => p && p[1] === 'B' ? ((i >> 3) + (i & 7)) % 2 : -1).filter(x => x >= 0); return sq.every(x => x === sq[0]); } // bishops all on one color
  return false;
}
const chKey = (s, col) => s.b.map(p => p || '.').join('') + col + Object.values(s.castle).map(Number).join('') + (s.ep ?? '');
function chLegal(s, col) {
  const out = [], opp = col === 'w' ? 'b' : 'w';
  for (let sq = 0; sq < 64; sq++) {
    if (!s.b[sq] || s.b[sq][0] !== col) continue;
    for (const m of chPseudo(s, sq)) { const t = { b: s.b.slice(), castle: { ...s.castle }, ep: s.ep }; chApply(t, m); if (!chAttacked(t.b, t.b.indexOf(col + 'K'), opp)) out.push(m); }
  }
  return out;
}
reg({
  id: 'chess', name: 'Chess', emoji: '♟️', min: 2, max: 2, blurb: 'The classic. Pawns auto-promote to queens.',
  init: (n, p) => { const f = firstOf(2, p); return { b: chInit(), castle: { wK: true, wQ: true, bK: true, bQ: true }, ep: null, white: f, turn: f, first: f, check: false, last: null, cap: { w: [], b: [] }, winners: null }; },
  render(c) {
    const s = c.s, ui = c.ui;
    const colOf = i => (i === s.white ? 'w' : 'b');
    const myCol = c.me >= 0 ? colOf(c.me) : 'w', flip = myCol === 'b';
    const legal = c.my ? chLegal(s, myCol) : [];
    if (!c.my) ui.sel = null;
    const tg = ui.sel != null ? legal.filter(m => m.from === ui.sel) : [];
    const kingSq = s.check ? s.b.indexOf(colOf(s.turn) + 'K') : -1;
    const tap = i => {
      if (!c.my) return;
      const m = tg.find(m => m.to === i);
      if (m) {
        ui.sel = null;
        c.act(s => G.chess.move(s, c.me, { from: m.from, to: m.to }, c.nm));
        return;
      }
      if (s.b[i] && s.b[i][0] === myCol) { ui.sel = i; render(); }
    };
    const capRow = col => h('div', { class: 'center', style: { minHeight: '22px', fontSize: '18px' } }, (s.cap[col] || []).map(p => h('span', { class: p[0] === 'w' ? 'pw' : 'pb' }, CHG[p[1]] + '︎')));
    c.el.append(capRow(flip ? 'w' : 'b'));
    c.el.append(grid(8, 8, (vr, vc) => {
      const r = flip ? 7 - vr : vr, col = flip ? 7 - vc : vc, i = r * 8 + col, p = s.b[i];
      return h('button', { class: 'cell ' + ((r + col) % 2 ? 'dk' : 'lt') + (ui.sel === i ? ' sel' : '') + (tg.some(m => m.to === i) ? ' tgt' : '') + (s.last && s.last.includes(i) ? ' lastmv' : '') + (i === kingSq ? ' chk' : ''), onclick: () => tap(i) },
        p ? h('span', { class: 'piece-t ' + (p[0] === 'w' ? 'pw' : 'pb') }, CHG[p[1]] + '︎') : null);
    }, 'checker chess'));
    c.el.append(capRow(flip ? 'b' : 'w'));
    if (c.me >= 0) c.el2.append(h('p', { class: 'muted center' }, `You are ${myCol === 'w' ? 'White ♔' : 'Black ♚'}. Tap a piece, then a dot.`));
  }
});

// Shared move rules (used by the board and by Robo).
G.chess.move = function (s, me, mv0, nm) {
  if (s.winners || s.turn !== me) return false;
  const myCol = me === s.white ? 'w' : 'b';
  const mv = chLegal(s, myCol).find(x => x.from === mv0.from && x.to === mv0.to); if (!mv) return false;
  const quietMove = s.b[mv.from][1] !== 'P' && !s.b[mv.to] && !mv.ep;
  chApply(s, mv); s.last = [mv.from, mv.to];
  s.hm = quietMove ? (s.hm || 0) + 1 : 0;
  const o = 1 - me, oc = myCol === 'w' ? 'b' : 'w';
  s.rep = s.rep || {}; const key = chKey(s, oc); s.rep[key] = (s.rep[key] || 0) + 1;
  if (!quietMove) s.rep = { [key]: 1 }; // positions before a capture/pawn move can't come back
  const inCheck = chAttacked(s.b, s.b.indexOf(oc + 'K'), myCol);
  if (!chLegal(s, oc).length) { s.winners = inCheck ? [me] : []; s.msg = inCheck ? 'Checkmate!' : 'Stalemate — no legal moves. It\'s a draw! 🤝'; }
  else if (chInsufficient(s.b)) { s.winners = []; s.msg = 'Not enough pieces left to checkmate — it\'s a draw! 🤝'; }
  else if (s.hm >= 100) { s.winners = []; s.msg = '50 moves with no capture or pawn move — it\'s a draw! 🤝'; }
  else if (s.rep[key] >= 3) { s.winners = []; s.msg = 'Same position three times — it\'s a draw! 🤝'; }
  else { s.turn = o; s.check = inCheck; s.msg = inCheck ? 'Check!' : null; }
};

// ---------- 3. Battleship ----------
const BS_SHIPS = [5, 4, 3, 3, 2];
function bsPlace() {
  const occ = Array(100).fill(false), ships = [];
  for (const len of BS_SHIPS) for (; ;) {
    const hz = rand(2), r = rand(hz ? 10 : 11 - len), c = rand(hz ? 11 - len : 10);
    const cells = range(len).map(k => hz ? r * 10 + c + k : (r + k) * 10 + c);
    if (cells.every(i => !occ[i])) { cells.forEach(i => occ[i] = true); ships.push(cells); break; }
  }
  return ships;
}
reg({
  id: 'battleship', name: 'Battleship', emoji: '🚢', min: 2, max: 2, blurb: 'Hide your fleet, hunt theirs. Hit and fire again!',
  init: (n, p) => { const f = firstOf(2, p); return { phase: 'setup', ships: [bsPlace(), bsPlace()], ready: [false, false], shots: [Array(100).fill(0), Array(100).fill(0)], turn: f, first: f, winners: null }; },
  needs: (s, i) => s.phase === 'setup' ? !s.ready[i] : s.turn === i,
  score: (s, i) => s.ships[i].filter(sh => !sh.every(k => s.shots[i][k] === 2)).length + ' 🚢',
  render(c) {
    const s = c.s, me = c.me, o = me >= 0 ? 1 - me : 1, view = me >= 0 ? me : 0;
    const sunk = (pl, k) => s.ships[pl].some(sh => sh.includes(k) && sh.every(x => s.shots[pl][x] === 2));
    const fleet = (pl, small) => grid(10, 10, (r, col) => {
      const k = r * 10 + col, ship = s.ships[pl].some(sh => sh.includes(k)), sh = s.shots[pl][k];
      return h('div', { class: 'cell' + (ship ? ' ship' : '') + (sh === 2 ? (sunk(pl, k) ? ' sunk' : ' hit') : sh === 1 ? ' miss' : '') });
    }, 'sea' + (small ? ' small' : ''));
    const fleetBoats = (pl, small) => bsAddBoats(fleet(pl, small), s.ships[pl], s.shots[pl], { color: SEAT[pl] });
    if (s.phase === 'setup') {
      if (me < 0) { c.el.append(h('p', { class: 'center' }, 'Players are placing their ships…')); return; }
      if (s.ready[me]) c.el.append(h('h3', { class: 'center' }, 'Your fleet'), fleetBoats(me));
      else {
        // Arrange your own fleet: tap a ship to pick it up, tap water to move it, Rotate to turn it.
        const ui = c.ui, mine = s.ships[me];
        const cellShip = k => mine.findIndex(sh => sh.includes(k));
        const isHz = sh => sh.length > 1 && sh[1] === sh[0] + 1;
        const fit = (ships, idx, r, col, hz) => {
          const len = BS_SHIPS[idx]; r = Math.min(r, hz ? 9 : 10 - len); col = Math.min(col, hz ? 10 - len : 9);
          const cells = range(len).map(q => hz ? r * 10 + col + q : (r + q) * 10 + col);
          return cells.every(k => ships.every((sh, j) => j === idx || !sh.includes(k))) ? cells : null;
        };
        const put = (idx, cells) => c.act(s => { if (s.ready[me]) return false; s.ships[me][idx] = cells; });
        c.el.append(h('h3', { class: 'center' }, 'Arrange your fleet'));
        c.el.append(grid(10, 10, (r, col) => {
          const k = r * 10 + col, si = cellShip(k);
          return h('button', {
            class: 'cell' + (si >= 0 ? ' ship' : '') + (si >= 0 && si === ui.sel ? ' sel' : ''),
            onclick: () => {
              if (si >= 0) { ui.sel = si === ui.sel ? null : si; render(); return; }
              if (ui.sel == null) return toast('Tap a ship first');
              const cells = fit(mine, ui.sel, r, col, isHz(mine[ui.sel]));
              if (!cells) return toast("Doesn't fit there");
              put(ui.sel, cells);
            }
          });
        }, 'sea'));
        bsAddBoats(c.el.lastChild, mine, null, { color: SEAT[me], sel: ui.sel });
        const rot = () => {
          if (ui.sel == null) return toast('Tap a ship first');
          const sh = mine[ui.sel], cells = fit(mine, ui.sel, sh[0] / 10 | 0, sh[0] % 10, !isHz(sh));
          if (!cells) return toast("Can't turn it here");
          put(ui.sel, cells);
        };
        c.say(ui.sel == null ? 'Tap a ship to pick it up' : 'Tap water to move it, or Rotate');
        c.el2.append(h('div', { class: 'row c mt' }, h('button', { class: 'btn sec', onclick: rot }, '🔄 Rotate')));
      }
      if (!s.ready[me]) {
        c.el2.append(h('div', { class: 'row c mt' },
          h('button', { class: 'btn sec', onclick: () => c.act(s => { if (s.ready[me]) return false; s.ships[me] = bsPlace(); c.ui.sel = null; }) }, '🔀 Shuffle ships'),
          h('button', { class: 'btn good', onclick: () => c.act(s => G.battleship.move(s, me, 'ready', c.nm)) }, '✅ Ready')));
      } else c.el2.append(h('p', { class: 'center muted' }, 'Ready! Waiting for the other captain…'));
      return;
    }
    c.el.append(h('h3', { class: 'center' }, me >= 0 ? '🎯 Enemy waters — tap to fire' : 'Player 2 waters'));
    c.el.append(grid(10, 10, (r, col) => {
      const k = r * 10 + col, sh = s.shots[o][k], showShip = s.winners && s.ships[o].some(x => x.includes(k));
      return h('button', {
        class: 'cell' + (sh === 2 ? (sunk(o, k) ? ' sunk' : ' hit') : sh === 1 ? ' miss' : (showShip ? ' ship' : '')),
        onclick: () => c.my && !sh && c.act(s => G.battleship.move(s, me, k, c.nm))
      }, sh === 2 && !sunk(o, k) ? '💥' : null);
    }, 'sea'));
    bsAddBoats(c.el.lastChild, s.ships[o], s.shots[o], { color: SEAT[o], only: (i, isSunk) => isSunk || !!s.winners });
    c.el2.append(h('h3', { class: 'center mt' }, me >= 0 ? 'Your fleet' : 'Player 1 fleet'), fleetBoats(view, true));
  }
});

// Shared move rules (used by the board and by Robo). mv is 'ready' during setup, or a cell 0-99 to fire at.
G.battleship.move = function (s, me, mv, nm) {
  if (s.winners) return false;
  if (mv === 'ready') { if (s.phase !== 'setup' || s.ready[me]) return false; s.ready[me] = true; if (s.ready.every(Boolean)) { s.phase = 'play'; s.msg = 'Battle stations! 🚢'; } return; }
  const o = 1 - me, k = mv;
  if (s.phase !== 'play' || s.turn !== me || !(k >= 0 && k < 100) || s.shots[o][k]) return false;
  const ship = s.ships[o].find(x => x.includes(k)), hit = !!ship;
  s.shots[o][k] = hit ? 2 : 1;
  s.msg = hit ? (ship.every(x => s.shots[o][x] === 2) ? `💥 ${nm(me)} sank a ship (${ship.length})!` : `💥 ${nm(me)} hit!`) : `🌊 ${nm(me)} missed.`;
  if (s.ships[o].every(x => x.every(y => s.shots[o][y] === 2))) s.winners = [me]; else if (!hit) s.turn = o; /* a hit keeps the turn */
};

// ---------- 4. Connect Four ----------
reg({
  id: 'c4', name: 'Connect Four', emoji: '🟡', min: 2, max: 2, blurb: 'Drop discs — get four in a row.',
  init: (n, p) => { const f = firstOf(2, p); return { b: Array(42).fill(null), turn: f, first: f, last: null, winners: null }; },
  render(c) {
    const s = c.s;
    const drop = col => c.act(s => G.c4.move(s, c.me, col, c.nm));
    c.el.append(grid(6, 7, (r, col) => { const v = s.b[r * 7 + col]; return h('button', { class: 'cell' + (s.last === r * 7 + col ? ' last' : '') + (s.line && s.line.includes(r * 7 + col) ? ' win' : ''), onclick: () => c.my && drop(col) }, v == null ? h('div', { class: 'hole' }) : dot(v === 0 ? '#ff3b30' : '#ffcc00')); }, 'blue'));
    if (c.my) c.el2.append(h('p', { class: 'muted center' }, 'Tap a column to drop your disc.'));
  }
});

// ---------- 5. Tic-Tac-Toe ----------
const TTT_L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
reg({
  id: 'ttt', name: 'Tic-Tac-Toe', emoji: '❌', min: 2, max: 2, blurb: 'Three in a row wins. Quick and easy.',
  init: (n, p) => { const f = firstOf(2, p); return { b: Array(9).fill(null), turn: f, first: f, winners: null }; },
  render(c) {
    const s = c.s;
    c.el.append(grid(3, 3, (r, col) => {
      const i = r * 3 + col, v = s.b[i];
      return h('button', { class: 'cell big' + (s.line && s.line.includes(i) ? ' win' : ''), onclick: () => c.my && v == null && c.act(s => G.ttt.move(s, c.me, i, c.nm)) },
        v == null ? '' : h('span', { style: { color: SEAT[v] } }, v === s.first ? '✕' : '◯'));
    }, 'ttt'));
  }
});

// ---------- 6. Dots & Boxes ----------
reg({
  id: 'dots', name: 'Dots & Boxes', emoji: '🔲', min: 2, max: 3, blurb: 'Close a box to score and go again.',
  init: (n, p) => { const N = n === 3 ? 5 : 4, f = firstOf(n, p); return { N, hz: Array((N + 1) * N).fill(null), vt: Array(N * (N + 1)).fill(null), box: Array(N * N).fill(null), score: Array(n).fill(0), turn: f, first: f, winners: null }; },
  score: (s, i) => s.score[i],
  render(c) {
    const s = c.s, N = s.N;
    const move = (kind, idx) => c.act(s => G.dots.move(s, c.me, { kind, idx }, c.nm));
    const D = '18px';
    const wrap = h('div', { class: 'dots', style: { gridTemplateColumns: `repeat(${N},${D} 1fr) ${D}`, gridTemplateRows: `repeat(${N},${D} 1fr) ${D}` } });
    for (let R = 0; R <= 2 * N; R++) for (let C = 0; C <= 2 * N; C++) {
      if (R % 2 === 0 && C % 2 === 0) wrap.append(h('div', { class: 'dd', style: { margin: '3px' } }));
      else if (R % 2 === 0) { const idx = (R / 2) * N + (C - 1) / 2, v = s.hz[idx]; wrap.append(h('button', { class: 'ln hz', style: v != null ? { '--lc': SEAT[v] } : null, onclick: () => c.my && v == null && move('hz', idx) })); }
      else if (C % 2 === 0) { const idx = ((R - 1) / 2) * (N + 1) + C / 2, v = s.vt[idx]; wrap.append(h('button', { class: 'ln vt', style: v != null ? { '--lc': SEAT[v] } : null, onclick: () => c.my && v == null && move('vt', idx) })); }
      else { const v = s.box[((R - 1) / 2) * N + (C - 1) / 2]; wrap.append(h('div', { class: 'bx', style: v != null ? { background: SEAT[v] + '55' } : null }, v != null ? c.players[v].emoji : '')); }
    }
    c.el.append(wrap);
    if (c.my) c.el2.append(h('p', { class: 'muted center' }, 'Tap between two dots to draw a line.'));
  }
});

// ---------- 7. Reversi ----------
function rvFlips(b, i, p) {
  if (b[i] != null) return [];
  const r = i >> 3, c = i & 7, out = [];
  for (const [dr, dc] of DIRS8) { let rr = r + dr, cc = c + dc; const run = []; while (inb(rr, cc) && b[rr * 8 + cc] === 1 - p) { run.push(rr * 8 + cc); rr += dr; cc += dc; } if (run.length && inb(rr, cc) && b[rr * 8 + cc] === p) out.push(...run); }
  return out;
}
const rvMoves = (b, p) => range(64).filter(i => rvFlips(b, i, p).length);
reg({
  id: 'reversi', name: 'Reversi', emoji: '⚫', min: 2, max: 2, blurb: 'Trap discs to flip them your color.',
  init: (n, p) => { const f = firstOf(2, p); const b = Array(64).fill(null); b[27] = 1 - f; b[36] = 1 - f; b[28] = f; b[35] = f; return { b, turn: f, first: f, winners: null }; },
  score: (s, i) => s.b.filter(x => x === i).length,
  render(c) {
    const s = c.s, mv = c.my ? rvMoves(s.b, c.me) : [];
    const tap = i => c.my && mv.includes(i) && c.act(s => G.reversi.move(s, c.me, i, c.nm));
    c.el.append(grid(8, 8, (r, col) => { const i = r * 8 + col, v = s.b[i]; return h('button', { class: 'cell' + (s.last === i ? ' last' : ''), onclick: () => tap(i) }, v != null ? dot(SEAT[v]) : (mv.includes(i) ? h('div', { class: 'hint' }) : null)); }, 'reversi'));
  }
});

// ---------- 8. Mancala ----------
reg({
  id: 'mancala', name: 'Mancala', emoji: '🥜', min: 2, max: 2, blurb: 'Sow stones around the board; most in your store wins.',
  init: (n, p) => { const f = firstOf(2, p); const pits = Array(14).fill(4); pits[6] = 0; pits[13] = 0; return { p: pits, turn: f, first: f, winners: null }; },
  score: (s, i) => s.p[i === 0 ? 6 : 13],
  render(c) {
    const s = c.s, me = c.me >= 0 ? c.me : 0;
    const mine = k => (c.me === 0 ? k >= 0 && k <= 5 : k >= 7 && k <= 12);
    const sow = i => c.act(s => G.mancala.move(s, c.me, i, c.nm));
    const bottom = me === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12];
    const top = me === 0 ? [12, 11, 10, 9, 8, 7] : [5, 4, 3, 2, 1, 0];
    const myStore = me === 0 ? 6 : 13, thStore = me === 0 ? 13 : 6;
    const pit = (k, cls, style) => h('button', { class: 'pit ' + (cls || '') + (c.my && mine(k) && s.p[k] ? ' go' : ''), style, onclick: () => c.my && mine(k) && s.p[k] && sow(k) }, h('span', { class: 'pitn' }, s.p[k]), stones(s.p[k], k));
    const b = h('div', { class: 'mancala' });
    b.append(pit(thStore, 'store', { gridColumn: '1', gridRow: '1 / span 2' }));
    top.forEach((k, j) => b.append(pit(k, '', { gridColumn: String(j + 2), gridRow: '1' })));
    bottom.forEach((k, j) => b.append(pit(k, '', { gridColumn: String(j + 2), gridRow: '2' })));
    b.append(pit(myStore, 'store', { gridColumn: '8', gridRow: '1 / span 2' }));
    c.el.append(b);
    c.el2.append(h('p', { class: 'muted center' }, 'Your pits are the bottom row; your store is on the right. Tap a pit to sow its stones counter-clockwise. Land your last stone in your store to go again; land in an empty pit of yours to capture across.'));
  }
});

// ---------- 9. Gomoku ----------
reg({
  id: 'gomoku', name: 'Gomoku', emoji: '⚪', min: 2, max: 2, blurb: 'Like tic-tac-toe on a big board — get five in a row.',
  init: (n, p) => { const f = firstOf(2, p); return { b: Array(169).fill(null), turn: f, first: f, last: null, winners: null }; },
  render(c) {
    const s = c.s;
    c.el.append(grid(13, 13, (r, col) => {
      const i = r * 13 + col, v = s.b[i];
      return h('button', { class: 'cell' + (s.last === i ? ' last' : '') + (s.line && s.line.includes(i) ? ' win' : ''), onclick: () => c.my && v == null && c.act(s => G.gomoku.move(s, c.me, i, c.nm)) }, v != null ? dot(SEAT[v]) : null);
    }, 'gomoku'));
  }
});
