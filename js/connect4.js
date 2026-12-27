"use strict";
/* ================= Connect 4: drop pieces, four in a row =================
   drops is a list of columns (0-6) in the order they were played, and players alternate.
   Squares are [column, row], with row 0 at the bottom. */
const COLS = 7, ROWS = 6;

/* Plays the drops out. Returns each piece's square and the winning squares (or null), or null if the list couldn't happen. */
function replay(drops) {
  const height = Array(COLS).fill(0), own = [new Set(), new Set()], squares = [];
  let line = null;
  for (const [i, col] of drops.entries()) {
    if (line || !int(col, 0, COLS - 1) || height[col] === ROWS) return null;
    const row = height[col]++, set = own[i % 2].add(`${col},${row}`), runs = [];
    squares.push([col, row]);
    for (const [dx, dy] of [[1,0],[0,1],[1,1],[1,-1]]) {
      let a = 0, b = 0;
      while (set.has(`${col - (a + 1) * dx},${row - (a + 1) * dy}`)) a++;
      while (set.has(`${col + (b + 1) * dx},${row + (b + 1) * dy}`)) b++;
      if (a + b >= 3) for (let k = -a; k <= b; k++) runs.push([col + k * dx, row + k * dy]);
    }
    // One piece can finish two runs; keep the shared square once.
    if (runs.length) line = runs.filter((sq, k) => runs.findIndex(o => String(o) === String(sq)) === k);
  }
  return { squares, line };
}
const heightOf = (s, col) => s.drops.filter(c => c === col).length;
const full = s => s.drops.length === COLS * ROWS;

const GAME = {
  id: "connect4", title: "Connect 4",
  lead: "Take turns dropping a piece into a column. It falls to the lowest open spot. Four in a row wins, in any direction.",
  km: "ឆ្លាស់វេនគ្នា ជ្រើសជួរឈរមួយ ហើយទម្លាក់គ្រាប់ចុះក្រោម។ តម្រៀបបាន ៤ ជាប់គ្នា គឺឈ្នះ!",
  piece: (side, face = true) => `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="${side ? "#3d5afe" : "#ff4f8b"}" stroke="#210b45" stroke-width="7"/><path d="M19 43q3-14 13-21" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>${face ? eyes(39, 61, 45) : ""}</svg>`,
  empty: () => ({ drops: [] }),
  started: s => s.drops.length > 0,
  play(s, side, { col }) {
    const drops = [...s.drops, col], r = replay(drops);
    return r && { drops, line: r.line, draw: !r.line && drops.length === COLS * ROWS };
  },
  validBoard(s) {
    if (!Array.isArray(s.drops) || s.drops.length > COLS * ROWS) return false;
    const r = replay(s.drops), n = s.drops.length;
    return !!r && JSON.stringify(r.line) === JSON.stringify(s.line) && s.draw === (!r.line && full(s))
      && s.turn === moveOwner(s, r.line ? n - 1 : n) && (!r.line || s.winner === s.turn);
  },

  mount(root) {
    const rack = makeRack(root, true);
    let now = null, myGo = false, said = 0;
    rack.cols.forEach((b, col) => {
      b.onclick = () => { if (myGo) doAct({ do: "play", col }); };
      b.onpointerenter = e => { if (e.pointerType === "mouse") rack.hover(col); };
      b.onpointerleave = () => rack.hover(-1);
      b.onfocus = () => { if (b.matches(":focus-visible")) rack.hover(col); };
      b.onblur = () => rack.hover(-1);
      b.onkeydown = e => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (step) { e.preventDefault(); rack.cols[(col + step + COLS) % COLS].focus(); }
      };
    });
    return {
      draw(s, turn) {
        now = s; myGo = turn.myGo;
        rack.sync(s, turn);
        const n = s.drops.length;
        if (n !== said && n) { const [c, r] = replay(s.drops).squares[n - 1]; $("spoken").textContent = `${nameOf(moveOwner(s, n - 1))} dropped in column ${c + 1}, row ${r + 1} from the bottom.`; }
        said = n;
      },
      hint: (s, { myGo, other }) => myGo ? "Pick a column to drop into." : `${other} is choosing a column.`,
      lastPiece: () => rack.pieces[now.drops.length - 1],
      winners: s => { const at = replay(s.drops).squares.map(String); return s.line.map(sq => rack.pieces[at.indexOf(String(sq))]); }
    };
  },

  mountDemo(root) {
    const rack = makeRack(root, false), DEMO = [3,3,4,4,2,1,5]; // pink ends with four along the bottom
    const turn = animate => ({ side: 0, myGo: false, animate });
    let timer = 0;
    return { run(on) {
      clearInterval(timer);
      if (!on) return;
      let g = newRound(["", ""]), n = 0;
      const next = () => { g = act(g, g.turn, { do: "play", col: DEMO[n] }); };
      if (calm.matches) { for (; n < DEMO.length; n++) next(); rack.sync(g, turn(false)); return; }
      rack.sync(g, turn(false));
      timer = setInterval(() => {
        if (n < DEMO.length) { next(); rack.sync(g, turn(true)); }
        else if (n > DEMO.length) { g = newRound(["", ""]); n = -1; rack.sync(g, turn(true)); }
        n++;
      }, 1000);
    } };
  }
};

/* ================= the board on screen ================= */
function makeRack(root, playable) {
  const rack = document.createElement("div"), layer = document.createElement("div"), cols = [], holes = [], pieces = [];
  rack.className = "rack"; layer.className = "layer";
  for (let c = 0; c < COLS; c++) {
    const b = document.createElement(playable ? "button" : "div"); b.className = "col";
    holes.push(Array.from({ length: ROWS }, () => { const h = document.createElement("i"); h.className = "hole"; b.prepend(h); return h; })); // row 0 ends up at the bottom
    cols.push(b);
  }
  const ghost = document.createElement("div"); ghost.className = "piece ghost"; ghost.hidden = true;
  layer.append(ghost); rack.append(...cols, layer); root.append(rack);
  const at = (e, [c, r]) => { e.style.left = `${c * 100 / COLS}%`; e.style.top = `${(ROWS - 1 - r) * 100 / ROWS}%`; };
  let shown = null, turn = { side: 0, myGo: false }, over = -1;

  function hover(col) { // a faint piece shows where a drop would land
    over = col;
    const on = col >= 0 && turn.myGo && shown && heightOf(shown, col) < ROWS;
    ghost.hidden = !on;
    if (on) { at(ghost, [col, heightOf(shown, col)]); ghost.innerHTML = GAME.piece(turn.side); }
  }

  function sync(s, t) {
    turn = t;
    const { squares } = replay(s.drops), kept = shown && shown.round === s.round && shown.drops.every((c, i) => c === s.drops[i]) ? pieces.length : 0;
    pieces.splice(kept).forEach(e => e.remove());
    if (!kept) { pieces.forEach(e => e.remove()); pieces.length = 0; }
    for (let i = kept; i < squares.length; i++) {
      const e = document.createElement("div"); e.className = "piece";
      e.innerHTML = `<div class="lift">${GAME.piece(moveOwner(s, i))}</div>`; at(e, squares[i]);
      layer.append(e); pieces.push(e);
      if (!t.animate || calm.matches || i < squares.length - 1) continue;
      const fall = ROWS - squares[i][1], ms = 150 * Math.sqrt(fall), all = ms + 200, up = `translateY(${-fall * 100}%)`;
      e.firstChild.animate([
        { transform: up, easing: "cubic-bezier(.4,0,1,.7)" },
        { transform: "none", offset: ms / all, easing: "ease-out" },
        { transform: "translateY(-14%)", offset: (ms + 90) / all, easing: "ease-in" },
        { transform: "none" }], { duration: all });
    }
    shown = s;
    const last = squares[squares.length - 1], won = new Set((s.line || []).map(String));
    holes.forEach((col, c) => col.forEach((h, r) => {
      h.classList.toggle("won", won.has(`${c},${r}`));
      h.classList.toggle("last", !s.line && !!last && last[0] === c && last[1] === r);
    }));
    pieces.forEach((e, i) => { // everyone watches the latest move
      e.classList.toggle("sad", s.winner !== null && moveOwner(s, i) !== s.winner);
      const dx = last[0] - squares[i][0], dy = squares[i][1] - last[1], d = Math.hypot(dx, dy) || 1;
      e.querySelector(".pupils").style.transform = `translate(${dx / d * 3.6}px,${dy / d * 3.6}px)`;
    });
    if (playable) cols.forEach((b, c) => {
      const open = ROWS - heightOf(s, c), can = t.myGo && open > 0;
      b.classList.toggle("can", can); b.setAttribute("aria-disabled", !can);
      b.setAttribute("aria-label", `Column ${c + 1}, ${open ? `${open} open` : "full"}`);
    });
    hover(over);
  }
  return { cols, pieces, sync, hover };
}
