"use strict";
/* ================= Double Infinite: the endless map, and the game goes on after five in a row =================
   by[i] is the player who played moves[i]. rows lists the finished rows, each { side, squares }, squares in order.
   A later row may share pieces with the player's finished rows and cross them, but can't reuse one along its own line,
   or slip diagonally between two squares of the other player's. */
const between = (a, b) => `${a[0] + b[0]},${a[1] + b[1]}`; // the point halfway between two squares, doubled to stay whole

/* All finished rows once move n, normally the newest, is counted: the same list when it finishes nothing.
   In a straight line every five pieces make one row, so ten are two. */
function rowsAfter({ moves, by, rows }, n = moves.length - 1) {
  const side = by[n], own = new Set(moves.filter((_, i) => by[i] === side).map(String));
  const crossed = new Set(); // where the other player's finished rows pass between squares
  for (const { side: whose, squares } of rows) if (whose !== side) squares.forEach((q, i) => { if (i) crossed.add(between(squares[i - 1], q)); });
  let all = rows;
  for (const [dx, dy] of [[1,0],[0,1],[1,1],[1,-1]]) {
    const reach = way => { // own pieces from the move outwards
      const out = [];
      for (let a = moves[n]; ;) {
        const b = [a[0] + dx * way, a[1] + dy * way];
        if (!own.has(String(b)) || crossed.has(between(a, b))) return out;
        out.push(a = b);
      }
    };
    const back = reach(-1).reverse(), run = [...back, moves[n], ...reach(1)], keys = run.map(String);
    const inRun = rows.filter(({ side: whose, squares: [a, b] }) => whose === side && (b[0] - a[0]) * dy === (b[1] - a[1]) * dx && keys.includes(String(a)));
    const used = new Set(inRun.flatMap(r => r.squares.map(String)));
    if (run.length < 5 * (inRun.length + 1)) continue;
    let from = back.length, to = from; // the unused pieces around the move
    while (from > 0 && !used.has(keys[from - 1])) from--;
    while (to < run.length - 1 && !used.has(keys[to + 1])) to++;
    if (!used.has(keys[back.length]) && to - from >= 4) { from = Math.max(from, back.length - 4); all = [...all, { side, squares: run.slice(from, from + 5) }]; }
    else if (inRun.every(r => r.squares.length === 5)) // enough pieces, but split around a finished row: divide the line into fives again
      all = [...all.filter(r => !inRun.includes(r)), ...Array.from({ length: inRun.length + 1 }, (_, i) => ({ side, squares: run.slice(i * 5, i * 5 + 5) }))];
  }
  return all;
}

const finish = s => {
  const [a, b] = s.score, winner = a === b ? null : a > b ? 0 : 1;
  return { ...s, ask: null, ending: false, again: false, winner, draw: a === b, line: winner === null ? null : s.rows.filter(r => r.side === winner).flatMap(r => r.squares) };
};

const GAME = {
  id: "double", title: "Double Infinite", canEnd: true,
  lead: "Five in a row scores and gives you an extra move, then the game goes on. Your rows can cross and share pieces, but can’t cross the other player’s. Most rows wins.",
  km: "តម្រៀបបាន ៥ ជាប់គ្នា បាន ១ ពិន្ទុ ហើយដាក់បានម្ដងទៀត។ ជួររបស់អ្នកអាចកាត់គ្នា និងប្រើគ្រាប់រួមគ្នាបាន តែមិនអាចកាត់ជួរអ្នកម្ខាងទៀតទេ។ អ្នកណាបានជួរច្រើនជាង គឺឈ្នះ!",
  piece: (side, face) => shape(side, face),
  empty: () => ({ moves: [], by: [], rows: [], score: [0, 0], again: false, ending: false }), // the score counts rows on this map
  started: s => s.moves.length > 0,
  act(s, side, a) {
    if (a.do === "decline") return s.ask === 1 - side ? { ...s, ask: null, ending: false } : null;
    if (a.do === "restart" || a.do === "end") {
      const ending = a.do === "end";
      if (s.ask !== 1 - side || s.ending !== ending) return { ...s, ask: side, ending };
      return ending ? finish(s) : freshLike(s, s.round);
    }
    const to = [a.x, a.y];
    if (a.do !== "play" || s.turn !== side || !square(to) || s.moves.length >= MAX_MOVES || s.moves.some(m => String(m) === String(to))) return null;
    const next = { ...s, moves: [...s.moves, to], by: [...s.by, side] }, rows = rowsAfter(next), made = rows.length - s.rows.length, again = made > 0;
    next.rows = rows; next.again = again; next.turn = again ? side : 1 - side;
    next.score = s.score.map((v, i) => i === side ? v + made : v);
    if (s.ask !== side) { next.ask = null; next.ending = false; } // playing on says no to the other player's request
    return next.moves.length >= MAX_MOVES ? finish(next) : next;
  },
  /* A game picked up after a refresh may hold complete rows that an older version's rules missed: count them, without extra moves. */
  restore(s) {
    if (over(s)) return s;
    let rows = s.rows;
    s.moves.forEach((_, n) => { rows = rowsAfter({ ...s, rows }, n); });
    return { ...s, rows, score: s.score.map((_, i) => rows.filter(r => r.side === i).length) };
  },
  validBoard(s) {
    if (!Array.isArray(s.moves) || s.moves.length > MAX_MOVES || !s.moves.every(square) || typeof s.again !== "boolean" || typeof s.ending !== "boolean") return false;
    if (!Array.isArray(s.by) || s.by.length !== s.moves.length || !s.by.every(v => int(v, 0, 1)) || !Array.isArray(s.rows)) return false;
    const owner = new Map(s.moves.map((m, i) => [String(m), s.by[i]])), mine = side => q => square(q) && owner.get(String(q)) === side;
    return owner.size === s.moves.length
      && s.rows.every(r => r && int(r.side, 0, 1) && Array.isArray(r.squares) && r.squares.length >= 5 && r.squares.every(mine(r.side)))
      && s.score.every((v, i) => v === s.rows.filter(r => r.side === i).length)
      && (s.line === null || Array.isArray(s.line) && s.line.length >= 5 && s.line.every(mine(s.winner)));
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
      hint: (s, { myGo, other }) => s.again ? (myGo ? "Five in a row! Go again." : `${other} made five in a row and goes again.`)
        : !myGo ? `${other} is choosing a square.`
        : s.moves.length < 2 ? "Place a piece anywhere. Drag to explore the map." : "Make rows of five. Don’t cross the other player’s rows.",
      lastPiece: s => field.pieceAt(s.moves[s.moves.length - 1]),
      winners: s => s.line.slice(-5).map(field.pieceAt)
    };
  },

  mountDemo(root) {
    const box = document.createElement("div"); box.className = "field"; root.append(box);
    const field = makeField(box), DEMO = [[0,0],[1,0],[1,1],[2,0],[2,2],[3,0],[3,3],[4,0],[4,4],[0,2],[5,0],[1,3]];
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
        else if (n > DEMO.length + 1) { g = newRound(["", ""]); n = -1; draw(true); }
        n++;
      }, 1000);
    } };
  }
};
