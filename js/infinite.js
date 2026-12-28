"use strict";
/* ================= Infinite: a map with no edges, five in a row =================
   moves is a list of [x, y] squares in the order they were played, and players alternate. */

/* The run of 5 or more through the newest move, or null. */
function fiveLine(s, moves) {
  const n = moves.length - 1, own = new Set(moves.filter((_, i) => i % 2 === n % 2).map(String)), [x, y] = moves[n];
  for (const [dx, dy] of [[1,0],[0,1],[1,1],[1,-1]]) {
    let a = 0, b = 0;
    while (own.has(`${x - (a + 1) * dx},${y - (a + 1) * dy}`)) a++;
    while (own.has(`${x + (b + 1) * dx},${y + (b + 1) * dy}`)) b++;
    if (a + b >= 4) return Array.from({ length: a + b + 1 }, (_, k) => [x + (k - a) * dx, y + (k - a) * dy]);
  }
  return null;
}


const GAME = {
  id: "infinite", title: "Tic Tac Move",
  lead: "The map has no edges and you never run out of pieces. Five in a row wins, in any direction.",
  km: "ឆ្លាស់វេនគ្នាដាក់ម្ដងមួយគ្រាប់ កន្លែងណាក៏បាន។ តម្រៀបបាន ៥ ជាប់គ្នា គឺឈ្នះ!",
  piece: (side, face) => shape(side, face),
  empty: () => ({ moves: [] }),
  started: s => s.moves.length > 0,
  play(s, side, { x, y }) {
    if (!square([x, y]) || s.moves.length >= MAX_MOVES || s.moves.some(m => m[0] === x && m[1] === y)) return null;
    const moves = [...s.moves, [x, y]];
    return { moves, line: fiveLine(s, moves) };
  },
  validBoard(s) {
    if (s.draw || !Array.isArray(s.moves) || s.moves.length > MAX_MOVES || !s.moves.every(square)) return false;
    const taken = new Set(s.moves.map(String));
    return taken.size === s.moves.length && (s.line === null || Array.isArray(s.line) && s.line.length >= 5 && s.line.every(m => square(m) && taken.has(String(m))));
  },

  mount(root) {
    const box = document.createElement("div"); box.className = "field";
    box.innerHTML = `<div class="tools"><button class="btn" aria-label="Zoom out">−</button><button class="btn" aria-label="Zoom in">+</button><button class="btn">Show all</button></div>`;
    root.append(box);
    const field = makeField(box, ([x, y]) => doAct({ do: "play", x, y }));
    const [zoomOut, zoomIn, all] = box.querySelectorAll(".tools .btn"); let now = null;
    zoomIn.onclick = () => field.zoom(1.35);
    zoomOut.onclick = () => field.zoom(1 / 1.35);
    all.onclick = () => now && field.fit(now.moves);
    return {
      draw(s, { side, myGo, animate }) { now = s; field.sync(s, myGo, side, animate); },
      hint: (s, { myGo, other }) => !myGo ? `${other} is choosing a square.`
        : s.moves.length < 2 ? "Place a piece anywhere. Drag to explore the map." : "Get five in a row. The map never ends.",
      lastPiece: s => field.pieceAt(s.moves[s.moves.length - 1]),
      winners: s => s.line.map(field.pieceAt)
    };
  },

  mountDemo(root) {
    const box = document.createElement("div"); box.className = "field"; root.append(box);
    const field = makeField(box), DEMO = [[0,0],[1,0],[1,1],[0,1],[2,2],[3,3],[-1,-1],[0,2],[-2,-2]];
    let timer = 0;
    return { run(on) {
      clearInterval(timer);
      if (!on) return;
      let g = newRound(["", ""]), n = 0;
      const next = () => { const [x, y] = DEMO[n]; g = act(g, g.turn, { do: "play", x, y }); };
      const draw = move => { field.sync(g, false, 0, move); field.fit(g.moves.length > 3 ? g.moves : [[-1,-1],[2,2]], move); };
      if (calm.matches) { for (; n < DEMO.length; n++) next(); draw(false); return; }
      draw(false);
      timer = setInterval(() => {
        if (n < DEMO.length) { next(); draw(true); }
        else if (n > DEMO.length) { g = newRound(["", ""]); n = -1; draw(true); }
        n++;
      }, 1000);
    } };
  }
};
