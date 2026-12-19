// Headless check for Family Game Night: plays whole games Robo-vs-Robo and "human clicks UI vs Robo".
// Usage: node tests/sim.js [repo-folder] [games-per-type=20]   (GAMES=chess,pig to pick games)
const fs = require('fs'), vm = require('vm'), path = require('path');
const repo = process.argv[2] || path.join(__dirname, '..'), N = +(process.argv[3] || 20);
const src = f => fs.readFileSync(path.join(repo, 'src', f), 'utf8');
class Node { }
class El extends Node {
  constructor(tag) { super(); this.tag = tag; this.kids = []; this.on = {}; this.attrs = {}; this.dataset = {}; this.className = ''; this.value = '';
    this.style = { setProperty() { } }; this.classList = { toggle() { }, add() { }, remove() { } }; }
  append(...k) { this.kids.push(...k); } replaceChildren(...k) { this.kids = k; } addEventListener(t, f) { this.on[t] = f; }
  setAttribute(k, v) { this.attrs[k] = v; } querySelector() { return null; } getContext() { return new Proxy({}, { get: () => () => { } }); }
  setPointerCapture() { } getBoundingClientRect() { return { left: 0, top: 0, width: 320, height: 320 }; }
  get disabled() { return 'disabled' in this.attrs; }
}
const all = (e, out = []) => { if (e instanceof El) { out.push(e); e.kids.forEach(k => all(k, out)); } return out; };
const ctxObj = {
  console, Math, JSON, Date, setTimeout: () => 0, clearTimeout() { }, setInterval: () => 0, clearInterval() { }, requestAnimationFrame: () => 0, performance: { now: () => Date.now() }, Node, crypto: { randomUUID: () => 'u' + Math.random() },
  window: { FG_MOCK: true, addEventListener() { } }, localStorage: { getItem: () => null, setItem() { } },
  document: { createElement: t => new El(t), createTextNode: t => ({ text: t }), querySelector: () => null, body: new El('body'), addEventListener() { }, title: '' },
  navigator: {}, location: { hash: '', protocol: 'http:' }, confirm: () => true, alert() { }, Audio: function () { },
  addEventListener() { }, Notification: undefined,
};
ctxObj.globalThis = ctxObj;
vm.createContext(ctxObj);
const code = ['core.js', 'games1.js', 'games2.js', 'games3.js', 'moves.gen.js', 'bots.js', 'extras.js'].map(src).join('\n')
  + '\nrender = () => {}; toast = () => {}; globalThis.__G = G; globalThis.__clone = clone;';
vm.runInContext(code, ctxObj, { filename: 'bundle.js' });
const G = ctxObj.__G, clone = ctxObj.__clone;

const ids = (process.env.GAMES || 'chess,battleship,pig,snakes,ludo,eights,memory,rps,codebreaker').split(',');
const needs = (def, s, i) => !s.winners && (def.needs ? def.needs(s, i) : s.turn === i);
let fail = 0;
function play(id, n, lvls, uiSeat) {
  const def = G[id], players = range(n).map(i => ({ id: lvls[i] ? 'bot-' + i : 'p' + i, name: 'P' + i, emoji: '🙂', bot: lvls[i] }));
  const nm = i => players[i].name;
  let s = def.init(n, null, players), steps = 0, uiMoves = 0, stuck = 0; const ui = {};
  while (!s.winners && steps < 4000) {
    steps++;
    const who = range(n).filter(i => needs(def, s, i)); if (!who.length) throw new Error(id + ': nobody to move ' + JSON.stringify(s).slice(0, 300));
    const i = who[0];
    if (i === uiSeat && stuck < 30) { // click a random enabled button in the rendered UI
      const el = new El('div'), el2 = new El('div'), fixed = new El('div');
      let changed = false;
      const c = { s: clone(s), me: i, n, players, row: {}, el, el2, my: true, ui, nm, say() { }, fixed,
        fixedOnce: (k, b) => { if (fixed.dataset.k !== k) { fixed.replaceChildren(); fixed.dataset.k = k; b(fixed); } return fixed; },
        act: fn => { const t = clone(s); if (fn(t) !== false) { s = t; changed = true; } } };
      def.render(c);
      const btns = [...all(el), ...all(el2), ...all(fixed)].filter(e => e.on.click && !e.disabled);
      if (btns.length) { const b = btns[Math.floor(Math.random() * btns.length)]; b.on.click({ preventDefault() { } }); }
      if (changed) { uiMoves++; stuck = 0; } else stuck++;
      continue;
    }
    const lv = lvls[i] || 'smart';
    const before = JSON.stringify(s);
    const t0 = Date.now(); const mv = def.bot(s, i, lv); const dt = Date.now() - t0;
    if (dt > 3000) { console.log(`  SLOW ${id} bot ${lv} took ${dt}ms`); }
    if (JSON.stringify(s) !== before) throw new Error(id + ': bot changed the state');
    if (mv == null) throw new Error(id + ': bot returned no move');
    if (def.move(s, i, mv, nm) === false) throw new Error(id + ': bot made an illegal move ' + JSON.stringify(mv));
    stuck = 0;
  }
  if (!s.winners) throw new Error(id + ': game did not finish in 4000 steps');
  return { winners: s.winners, steps, uiMoves };
}
const range = n => [...Array(n).keys()];
for (const id of ids) {
  const def = G[id];
  if (!def.move || !def.bot) { console.log('MISSING move/bot', id); fail++; continue; }
  const tally = { smart: 0, easy: 0, draw: 0 }; let ui = 0, maxSteps = 0; const t0 = Date.now();
  try {
    for (let g = 0; g < N; g++) {
      const lv = g % 2 ? ['smart', 'easy'] : ['easy', 'smart'];
      const r = play(id, 2, lv, -1); maxSteps = Math.max(maxSteps, r.steps);
      if (!r.winners.length || r.winners.length > 1) tally.draw++; else tally[lv[r.winners[0]]]++;
      const u = play(id, 2, [null, g % 2 ? 'smart' : 'easy'], 0); ui += u.uiMoves;
      if (def.max >= 3) play(id, 3, [null, 'easy', 'smart'], 0);
    }
    console.log(`ok ${id.padEnd(12)} smart ${tally.smart} / easy ${tally.easy} / draw ${tally.draw} · UI clicks that moved: ${ui} · ${Date.now() - t0}ms`);
  } catch (e) { fail++; console.log('FAIL', id, e.stack.split('\n').slice(0, 4).join('\n')); }
}
process.exit(fail ? 1 : 0);
