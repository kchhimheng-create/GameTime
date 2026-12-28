"use strict";
/* ================= Double Infinite: the endless map, and the game goes on after five in a row =================
   by[i] is the player who played moves[i]. rows lists the finished rows, each { side, squares }, squares in order.
   A later row may pass through a finished row's piece, but can't start or end on one, run along the same line,
   or slip diagonally between two of its squares. */
const between = (a, b) => `${a[0] + b[0]},${a[1] + b[1]}`; // the point halfway between two squares, doubled to stay whole

/* The rows that move n, normally the newest, finishes: at most one in each direction, of exactly five pieces. */
function newRows({ moves, by, rows }, n = moves.length - 1) {
  const side = by[n], own = new Set(moves.filter((_, i) => by[i] === side).map(String));
  const locked = new Set(), crossed = new Set();
  for (const { squares } of rows) squares.forEach((q, i) => { locked.add(String(q)); if (i) crossed.add(between(squares[i - 1], q)); });
  return [[1,0],[0,1],[1,1],[1,-1]].map(([dx, dy]) => {
    const along = new Set(rows.filter(({ squares: [a, b] }) => (b[0] - a[0]) * dy === (b[1] - a[1]) * dx).flatMap(r => r.squares.map(String))); // finished rows in this same direction
    const reach = way => { // own pieces from the move outwards
      const out = [];
      for (let a = moves[n]; ;) {
        const b = [a[0] + dx * way, a[1] + dy * way];
        if (!own.has(String(b)) || along.has(String(b)) || crossed.has(between(a, b))) break;
        out.push(a = b);
      }
      return out;
    };
    const back = reach(-1).reverse(), run = [...back, moves[n], ...reach(1)];
    for (let i = Math.max(0, back.length - 4); i <= back.length; i++) { // the first five that include the move and don't start or end on a finished row
      const five = run.slice(i, i + 5);
      if (five.length === 5 && !locked.has(String(five[0])) && !locked.has(String(five[4]))) return five;
    }
  }).filter(Boolean).map(squares => ({ side, squares }));
}

const finish = s => {
  const [a, b] = s.score, winner = a === b ? null : a > b ? 0 : 1;
  return { ...s, ask: null, ending: false, again: false, winner, draw: a === b, line: winner === null ? null : s.rows.filter(r => r.side === winner).flatMap(r => r.squares) };
};

const GAME = {
  id: "double", title: "Double Infinite", canEnd: true,
  lead: "Five in a row scores and gives you an extra move, then the game goes on. A new row can pass through your finished row, but can’t start or end on it. Most rows wins.",
  km: "តម្រៀបបាន ៥ ជាប់គ្នា បាន ១ ពិន្ទុ ហើយដាក់បានម្ដងទៀត។ ជួរថ្មីអាចកាត់តាមជួរដែលបានហើយ តែមិនអាចចាប់ផ្ដើម ឬបញ្ចប់លើវាទេ។ អ្នកណាបានជួរច្រើនជាង គឺឈ្នះ!",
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
    const next = { ...s, moves: [...s.moves, to], by: [...s.by, side] }, made = newRows(next), again = made.length > 0;
    next.rows = [...s.rows, ...made]; next.again = again; next.turn = again ? side : 1 - side;
    next.score = s.score.map((v, i) => i === side ? v + made.length : v);
    if (s.ask !== side) { next.ask = null; next.ending = false; } // playing on says no to the other player's request
    return next.moves.length >= MAX_MOVES ? finish(next) : next;
  },
  /* A game picked up after a refresh may hold complete rows that an older version's rules missed: count them, without extra moves. */
  restore(s) {
    if (over(s)) return s;
    let rows = s.rows, used = new Set(rows.flatMap(r => r.squares.map(String)));
    s.moves.forEach((m, n) => {
      if (used.has(String(m))) return; // every row starts on an unused piece, so it is found from there
      const made = newRows({ ...s, rows }, n); if (!made.length) return;
      rows = [...rows, ...made]; used = new Set(rows.flatMap(r => r.squares.map(String)));
    });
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
        : s.moves.length < 2 ? "Place a piece anywhere. Drag to explore the map." : "Make rows of five. They can’t start or end on a finished row.",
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
