// ===== shared move functions (generated from game code) =====
G.checkers.move = function (s, me, MV, nm) { const c = { me, nm, n: (s.score ? s.score.length : 2) }; const from = MV.from, m = { to: MV.to };
          if (s.winners || s.turn !== c.me) return false;
          const pc = s.b[from]; if (!pc || pc.p !== c.me) return false;
          if (s.chain != null && s.chain !== from) return false;
          const mv = ckLegal(s, c.me).find(x => x.from === from && x.to === m.to); if (!mv) return false;
          s.b[mv.to] = pc; s.b[from] = null; if (mv.cap != null) s.b[mv.cap] = null;
          const tr = mv.to >> 3; let crowned = false;
          if (!pc.k && ((c.me === 0 && tr === 0) || (c.me === 1 && tr === 7))) { pc.k = true; crowned = true; }
          s.last = [from, mv.to]; s.msg = null;
          if (mv.cap != null && !crowned && ckMoves(s.b, mv.to, true).length) { s.chain = mv.to; s.msg = 'Keep jumping!'; return; }
          s.quiet = (mv.cap != null || !pc.k || crowned) ? 0 : (s.quiet || 0) + 1;
          s.chain = null; const o = 1 - c.me;
          if (!ckAny(s.b, o)) s.winners = [c.me];
          else if (s.quiet >= 40) { s.winners = []; s.msg = 'Only kings moving for 40 turns with no jumps — it\'s a draw! 🤝'; }
          else s.turn = o;
        };
G.c4.move = function (s, me, MV, nm) { const c = { me, nm, n: (s.score ? s.score.length : 2) }; const col = MV;
      if (s.winners || s.turn !== c.me) return false;
      let r = 5; while (r >= 0 && s.b[r * 7 + col] != null) r--; if (r < 0) return false;
      s.b[r * 7 + col] = c.me; s.last = r * 7 + col;
      const ln = winLine(s.b, 6, 7, r, col, 4); if (ln) { s.winners = [c.me]; s.line = ln; } else if (s.b.every(x => x != null)) s.winners = []; else s.turn = 1 - c.me;
    };
G.ttt.move = function (s, me, MV, nm) { const c = { me, nm, n: (s.score ? s.score.length : 2) }; const i = MV; if (s.winners || s.turn !== c.me || s.b[i] != null) return false; s.b[i] = c.me; const tl = TTT_L.find(l => l.every(k => s.b[k] === c.me)); if (tl) { s.winners = [c.me]; s.line = tl; } else if (s.b.every(x => x != null)) s.winners = []; else s.turn = 1 - c.me; };
G.dots.move = function (s, me, MV, nm) { const c = { me, nm, n: (s.score ? s.score.length : 2) }; const N = s.N, kind = MV.kind, idx = MV.idx;
      if (s.winners || s.turn !== c.me || s[kind][idx] != null) return false;
      s[kind][idx] = c.me; let got = 0;
      const done = (br, bc) => s.hz[br * N + bc] != null && s.hz[(br + 1) * N + bc] != null && s.vt[br * (N + 1) + bc] != null && s.vt[br * (N + 1) + bc + 1] != null;
      const cand = kind === 'hz' ? [[Math.floor(idx / N) - 1, idx % N], [Math.floor(idx / N), idx % N]] : [[Math.floor(idx / (N + 1)), idx % (N + 1) - 1], [Math.floor(idx / (N + 1)), idx % (N + 1)]];
      for (const [br, bc] of cand) { if (br < 0 || bc < 0 || br >= N || bc >= N) continue; if (s.box[br * N + bc] == null && done(br, bc)) { s.box[br * N + bc] = c.me; s.score[c.me]++; got++; } }
      s.msg = got ? `${c.nm(c.me)} closed ${got > 1 ? got + ' boxes' : 'a box'} — go again!` : null;
      if (s.box.every(x => x != null)) s.winners = topScorers(s.score); else if (!got) s.turn = (s.turn + 1) % s.score.length;
    };
G.reversi.move = function (s, me, MV, nm) { const c = { me, nm, n: (s.score ? s.score.length : 2) }; const i = MV;
      if (s.winners || s.turn !== c.me) return false;
      const fl = rvFlips(s.b, i, c.me); if (!fl.length) return false;
      s.b[i] = c.me; fl.forEach(k => s.b[k] = c.me); s.last = i; s.msg = null;
      const o = 1 - c.me;
      if (rvMoves(s.b, o).length) s.turn = o;
      else if (rvMoves(s.b, c.me).length) s.msg = `${c.nm(o)} has no moves — ${c.nm(c.me)} goes again!`;
      else { const a = s.b.filter(x => x === 0).length, b = s.b.filter(x => x === 1).length; s.winners = a === b ? [] : [a > b ? 0 : 1]; }
    };
G.mancala.move = function (s, me, MV, nm) { const c = { me, nm, n: (s.score ? s.score.length : 2) }; const i = MV, mine = k => (c.me === 0 ? k >= 0 && k <= 5 : k >= 7 && k <= 12);
      if (s.winners || s.turn !== c.me || !mine(i) || !s.p[i]) return false;
      let seeds = s.p[i]; s.p[i] = 0; let k = i;
      const skip = c.me === 0 ? 13 : 6, store = c.me === 0 ? 6 : 13;
      while (seeds) { k = (k + 1) % 14; if (k === skip) continue; s.p[k]++; seeds--; }
      s.msg = null;
      if (k !== store && mine(k) && s.p[k] === 1 && s.p[12 - k] > 0) { s.p[store] += s.p[12 - k] + 1; s.msg = `${c.nm(c.me)} captured ${s.p[12 - k]}!`; s.p[k] = 0; s.p[12 - k] = 0; }
      const a = range(6).reduce((t, x) => t + s.p[x], 0), b = range(6).reduce((t, x) => t + s.p[7 + x], 0);
      if (!a || !b) { s.p[6] += a; s.p[13] += b; for (let x = 0; x < 6; x++) { s.p[x] = 0; s.p[7 + x] = 0; } s.winners = s.p[6] === s.p[13] ? [] : [s.p[6] > s.p[13] ? 0 : 1]; return; }
      if (k === store) s.msg = (s.msg ? s.msg + ' ' : '') + 'Last stone in the store — go again!'; else s.turn = 1 - c.me;
    };
G.gomoku.move = function (s, me, MV, nm) { const c = { me, nm, n: (s.score ? s.score.length : 2) }; const i = MV, r = Math.floor(MV / 13), col = MV % 13; if (s.winners || s.turn !== c.me || s.b[i] != null) return false; s.b[i] = c.me; s.last = i; const gl = winLine(s.b, 13, 13, r, col, 5); if (gl) { s.winners = [c.me]; s.line = gl; } else if (s.b.every(x => x != null)) s.winners = []; else s.turn = 1 - c.me; };
