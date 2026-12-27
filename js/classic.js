"use strict";
/* ================= Classic: three pieces each, then you move them =================
   pieces[0..2] are X's, pieces[3..5] are O's; each holds its square (0-8) or -1 if not placed yet. */
const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const owner = i => i < 3 ? 0 : 1;
const mine = (s, side) => s.pieces.slice(side * 3, side * 3 + 3);

const GAME = {
  id: "classic", title: "Tic Tac Move",
  lead: "You get three pieces. Once all three are down, you move one instead of adding one. Three in a row wins.",
  km: "ម្នាក់ៗមាន ៣ គ្រាប់។ ដាក់អស់ហើយ ត្រូវរំកិលម្ដងមួយគ្រាប់។ តម្រៀបបាន ៣ ជាប់គ្នា គឺឈ្នះ!",
  piece: (side, face) => shape(side, face),
  empty: () => ({ pieces: Array(6).fill(-1), last: -1 }),
  started: s => s.pieces.some(c => c >= 0),
  play(s, side, { piece, to }) {
    if (!int(piece, 0, 5) || owner(piece) !== side) return null;
    if (!int(to, 0, 8) || s.pieces.includes(to)) return null;
    if (mine(s, side).includes(-1) && s.pieces[piece] !== -1) return null; // must place all three first
    const pieces = s.pieces.slice(); pieces[piece] = to;
    const own = pieces.slice(side * 3, side * 3 + 3);
    return { pieces, last: to, line: LINES.find(l => l.every(c => own.includes(c))) || null };
  },
  validBoard: s => !s.draw && Array.isArray(s.pieces) && s.pieces.length === 6 && s.pieces.every(c => int(c, -1, 8)) && int(s.last, -1, 8)
    && (s.line === null || LINES.some(l => String(l) === String(s.line)) && s.line.every(c => s.pieces.includes(c))),

  mount(root) {
    root.querySelectorAll(".player").forEach(p => p.insertAdjacentHTML("beforeend", `<div class="tray">${'<i class="slot"></i>'.repeat(3)}</div>`));
    const stage = makeStage(root);
    let picked = null, now = null, turn = { side: 0, myGo: false };
    const placing = () => mine(now, turn.side).includes(-1);

    stage.cells.forEach((c, i) => c.addEventListener("click", () => {
      if (!now || !turn.myGo) return;
      const { side } = turn, at = now.pieces.indexOf(i), spare = mine(now, side).indexOf(-1);
      if (at < 0) {
        if (spare >= 0) doAct({ do: "play", piece: side * 3 + spare, to: i });
        else if (picked !== null) doAct({ do: "play", piece: picked, to: i });
      } else if (spare < 0 && owner(at) === side) { picked = picked === at ? null : at; render(); }
    }));
    addEventListener("keydown", e => { if (e.key === "Escape" && picked !== null) { picked = null; render(); } });

    return {
      draw(s, { side, myGo, animate }) {
        if (!now || String(now.pieces) !== String(s.pieces)) picked = null;
        now = s; turn = { side, myGo };
        if (!myGo || placing()) picked = null;
        stage.cells.forEach((c, i) => {
          const at = s.pieces.indexOf(i), own = at >= 0 && owner(at) === side;
          const target = myGo && at < 0 && (placing() || picked !== null);
          c.classList.toggle("target", target);
          c.classList.toggle("can", target || (myGo && !placing() && own));
          c.classList.toggle("won", !!s.line && s.line.includes(i));
          const what = at < 0 ? "empty" : `${nameOf(owner(at))}’s ${owner(at) ? "O" : "X"}`;
          c.setAttribute("aria-label", `Row ${(i / 3 | 0) + 1}, column ${i % 3 + 1}: ${what}${at >= 0 && at === picked ? ", selected" : ""}`);
        });
        stage.els.forEach((e, i) => {
          e.classList.toggle("picked", picked === i);
          e.classList.toggle("ready", myGo && !placing() && picked === null && owner(i) === side);
          e.classList.toggle("sad", s.winner !== null && owner(i) !== s.winner);
        });
        stage.put(s.pieces, s.last, animate);
      },
      hint: (s, { myGo, other }) => !myGo ? (mine(s, s.turn).includes(-1) ? `${other} is placing a piece.` : `${other} is choosing a piece to move.`)
        : placing() ? "Place a piece on any empty square."
        : picked === null ? "All three are down. Pick one of your pieces to move." : "Now pick an empty square.",
      lastPiece: s => stage.cells[s.last],
      winners: s => s.line.map(c => stage.els[s.pieces.indexOf(c)])
    };
  },

  /* The home board plays a short game on a loop. */
  mountDemo(root) {
    const demo = makeStage(root), none = Array(6).fill(-1);
    const DEMO = [[0,4],[3,0],[1,2],[4,6],[2,3],[5,5],[2,8],[5,3]]; // [piece, square]; blue ends with 0-3-6
    let timer = 0;
    return { run(on) {
      clearInterval(timer);
      if (!on) return;
      if (calm.matches) { demo.put([4,2,3,0,6,5], -1, false); return; }
      let n = 0, pos = none;
      const step = () => {
        demo.cells.forEach((c, i) => c.classList.toggle("won", n === DEMO.length && [0, 3, 6].includes(i)));
        if (n >= DEMO.length + 1) { n = 0; pos = none; demo.put(pos, -1); return; }
        if (n < DEMO.length) { const [i, to] = DEMO[n]; pos = pos.slice(); pos[i] = to; demo.put(pos, to); }
        n++;
      };
      demo.put(pos, -1, false);
      timer = setInterval(step, 1100);
    } };
  }
};

/* ================= pieces on a stage ================= */
function makeStage(root) {
  const board = document.createElement("div"); board.className = "board"; root.append(board);
  for (let i = 0; i < 9; i++) { const b = document.createElement(root.id === "demo" ? "i" : "button"); b.className = "cell"; board.append(b); }
  const cells = [...board.children], slots = [...root.querySelectorAll(".slot")];
  const layer = document.createElement("div"); layer.className = "pieces";
  const els = Array.from({ length: 6 }, (_, i) => {
    const e = document.createElement("div"); e.className = "piece";
    e.innerHTML = `<div class="lift">${shape(owner(i))}</div>`; layer.append(e); return e;
  });
  root.append(layer);
  let shown = Array(6).fill(-1), look = -1;

  function spot(i, cell) { // where piece i belongs, in stage coordinates
    const r = root.getBoundingClientRect(), size = cells[0].offsetWidth;
    const t = (cell >= 0 ? cells[cell] : slots[i] || cells[4]).getBoundingClientRect();
    const w = t.width * (cell >= 0 ? .84 : 1);
    return { x: t.left - r.left + (t.width - w) / 2, y: t.top - r.top + (t.height - w) / 2, k: w / size, size };
  }
  const css = (p, up = 0, grow = 1) =>
    `translate(${p.x - p.size * p.k * (grow - 1) / 2}px,${p.y - up - p.size * p.k * (grow - 1) / 2}px) scale(${p.k * grow})`;

  function put(pieces, last, animate = true) {
    if (!cells[0].offsetWidth) return;
    els.forEach((e, i) => {
      const to = spot(i, pieces[i]), moved = shown[i] !== pieces[i];
      e.style.width = e.style.height = to.size + "px";
      if (!slots.length) e.style.opacity = pieces[i] < 0 ? 0 : 1;
      e.style.transform = css(to);
      if (moved || !animate) e.getAnimations().forEach(a => a instanceof CSSTransition || a.cancel());
      if (!moved || !animate || calm.matches) return;
      if (!slots.length && (shown[i] < 0 || pieces[i] < 0)) { // demo board has no tray
        if (pieces[i] >= 0) e.animate([{ transform: css(to, 30, 1.1) }, { transform: css(to) }], { duration: 260, easing: EASE_OUT });
        return;
      }
      const from = spot(i, shown[i]), mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, k: Math.max(from.k, to.k), size: to.size };
      e.style.zIndex = 2;
      e.animate([{ transform: css(from) }, { transform: css(mid, to.size * .4, 1.15) }, { transform: css(to) }], { duration: 420, easing: EASE_IN_OUT })
        .finished.then(() => { e.style.zIndex = "";
          e.firstChild.animate([{ transform: "scale(1.12,.86)" }, { transform: "scale(.96,1.05)", offset: .5 }, { transform: "none" }], { duration: 260, easing: "ease-out" }); }, () => {});
    });
    shown = pieces.slice();
    if (last !== look) { look = last; }
    els.forEach((e, i) => { // everyone watches the latest move
      let dx = 0, dy = 0;
      if (look >= 0 && pieces[i] !== look) {
        const a = spot(i, pieces[i]), b = spot(i, look), d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        dx = (b.x - a.x) / d * 3.6; dy = (b.y - a.y) / d * 3.6;
      }
      e.querySelector(".pupils").style.transform = `translate(${dx}px,${dy}px)`;
    });
  }
  new ResizeObserver(() => put(shown, look, false)).observe(root);
  return { root, cells, els, put };
}
