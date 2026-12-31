"use strict";
/* Run with: node --test tests/ */
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");

const load = game => {
  const read = f => fs.readFileSync(path.join(__dirname, "../js", f), "utf8");
  // Pass results through JSON, as they would be when sent to the other player.
  const out = vm.runInNewContext(`${read("turns.js")}\n${read("field.js")}\n${read(game + ".js")}\n({ newRound, act, validState, over, GAME, cues: typeof cues === "undefined" ? null : cues })`, { crypto });
  const plain = v => v === null ? null : JSON.parse(JSON.stringify(v));
  return { fresh: round => plain(out.newRound(["A", "B"], [0, 0], round || 1)), act: (...a) => plain(out.act(...a)), ok: s => !!out.validState(s), over: out.over, cues: out.cues, GAME: out.GAME, plain, newRound: (...a) => plain(out.newRound(...a)) };
};
const playAll = (g, actions, s = g.fresh()) => actions.reduce((s, a, i) => {
  const n = g.act(s, s.turn, { do: "play", ...a }); assert.ok(n, `move ${i} refused`); assert.ok(g.ok(n), `state after move ${i} is invalid`); return n;
}, s);

/* ---------- classic ---------- */
const classic = load("classic");
const put = pairs => pairs.map(([piece, to]) => ({ piece, to }));
test("classic: place three, then move; three in a row scores", () => {
  let s = playAll(classic, put([[0, 4], [3, 0], [1, 2], [4, 6], [2, 3]]));
  assert.equal(classic.act(s, 1, { do: "play", piece: 3, to: 1 }), null, "must place all three first");
  s = playAll(classic, put([[5, 5], [2, 8], [5, 3]]), s);
  assert.equal(s.winner, 1); assert.deepEqual(s.line, [0, 3, 6]); assert.deepEqual(s.score, [0, 1]);
  assert.equal(classic.act(s, 0, { do: "play", piece: 0, to: 1 }), null);
  const n = classic.act(s, 0, { do: "next" });
  assert.equal(n.round, 2); assert.equal(n.turn, 1); assert.deepEqual(n.score, [0, 1]);
});
test("classic: refuses wrong turn, taken square and other player's piece", () => {
  const s = playAll(classic, put([[0, 4]]));
  assert.equal(classic.act(s, 0, { do: "play", piece: 1, to: 0 }), null);
  assert.equal(classic.act(s, 1, { do: "play", piece: 3, to: 4 }), null);
  assert.equal(classic.act(s, 1, { do: "play", piece: 1, to: 0 }), null);
});
test("restart needs both players; decline clears the question", () => {
  const s = playAll(classic, put([[0, 4]])), asked = classic.act(s, 0, { do: "restart" });
  assert.equal(asked.ask, 0); assert.deepEqual(asked.pieces, s.pieces);
  assert.equal(classic.act(asked, 1, { do: "decline" }).ask, null);
  assert.deepEqual(classic.act(asked, 1, { do: "restart" }).pieces, Array(6).fill(-1));
});

/* ---------- infinite ---------- */
const infinite = load("infinite");
const xy = list => list.map(([x, y]) => ({ x, y }));
test("infinite: five in a row wins, four does not", () => {
  let s = playAll(infinite, xy([[0, 0], [0, 9], [1, 1], [1, 9], [2, 2], [2, 9], [3, 3], [5, 9]]));
  assert.equal(s.winner, null);
  s = playAll(infinite, xy([[4, 4]]), s);
  assert.equal(s.winner, 0); assert.equal(s.line.length, 5);
});
test("infinite: refuses a taken or far-off square and bad boards", () => {
  const s = playAll(infinite, xy([[0, 0]]));
  assert.equal(infinite.act(s, 1, { do: "play", x: 0, y: 0 }), null);
  assert.equal(infinite.act(s, 1, { do: "play", x: 1e9, y: 0 }), null);
  assert.equal(infinite.ok({ ...s, moves: [[0, 0], [0, 0]] }), false);
  assert.equal(infinite.ok({ ...s, moves: "x" }), false);
});

/* ---------- double infinite ---------- */
const double = load("double");
/* A board with the given pieces already down and nobody's five finished yet; side is to move. */
const setUp = (pink, blue, side = 0, extra = {}) => ({ ...double.fresh(), moves: [...pink, ...blue], by: [...pink.map(() => 0), ...blue.map(() => 1)], turn: side, ...extra });
const step = (s, x, y) => { const n = double.act(s, s.turn, { do: "play", x, y }); assert.ok(n, "move refused"); assert.ok(double.ok(n), "invalid state"); return n; };
const line = (n, x, y, dx, dy) => Array.from({ length: n }, (_, i) => [x + i * dx, y + i * dy]);

test("double: a five scores, gives an extra move and the game goes on", () => {
  let s = playAll(double, xy([[0, 0], [0, 9], [1, 0], [1, 9], [2, 0], [2, 9], [3, 0], [9, 9], [4, 0]]));
  assert.deepEqual(s.score, [1, 0]); assert.equal(s.winner, null); assert.equal(s.turn, 0); assert.equal(s.again, true); assert.equal(s.rows.length, 1);
  s = step(s, 20, 20); assert.equal(s.turn, 1); assert.equal(s.again, false);
  assert.equal(double.act(s, 0, { do: "play", x: 30, y: 30 }), null, "not pink's turn");
});
test("double: an extra move that makes another five gives another", () => {
  let s = step(setUp([...line(4, 0, 0, 1, 0), ...line(4, 0, 5, 1, 0)], []), 4, 0);
  s = step(s, 4, 5); assert.deepEqual(s.score, [2, 0]); assert.equal(s.turn, 0);
});
test("double: a new row may pass through a finished row's end or middle piece", () => {
  // The finished row is the diagonal (0,0)-(4,4). The new one is a column through its end (0,0), or its middle (2,2).
  for (const [name, x, ys, last] of [["end", 0, [-3, -2, -1], 1], ["middle", 2, [0, 1, 4], 3], ["middle, played far from it", 2, [1, 3, 4], 5]]) {
    const done = step(setUp([...line(4, 0, 0, 1, 1), ...ys.map(y => [x, y])], []), 4, 4); assert.equal(done.score[0], 1);
    const s = step(done, x, last); assert.equal(s.score[0], 2, name); assert.equal(s.turn, 0, name); assert.equal(s.rows[1].squares.length, 5, name);
  }
  // Along the same line, a finished row can't be used at all: four more pieces beyond it aren't a new row, five are.
  let s = step(step(setUp([...line(4, 0, 0, 1, 0), ...line(3, 6, 0, 1, 0)], []), 4, 0), 5, 0); assert.equal(s.score[0], 1);
  s = step({ ...s, turn: 0 }, 9, 0); assert.equal(s.score[0], 2); assert.deepEqual(s.rows[1].squares[0], [5, 0]);
});
test("double: refreshing counts complete rows an older version missed, once, for both players", () => {
  const done = step(setUp(line(4, 0, 0, 1, 1), []), 4, 4), add = (s, side, sq) => ({ ...s, moves: [...s.moves, ...sq], by: [...s.by, ...sq.map(() => side)] });
  // Six pink down a column through the finished row's end, as in the player's picture; a blue five elsewhere; four pink that only continue the finished row straight on.
  let s = add(add(add(done, 0, [[0, -4], [0, -3], [0, -2], [0, -1], [0, 1]]), 1, line(5, 20, 0, 1, 0)), 0, line(4, 5, 5, 1, 1));
  s = { ...s, turn: 1, again: false };
  const r = double.plain(double.GAME.restore(s)); assert.ok(double.ok(r));
  assert.deepEqual(r.score, [2, 1]); assert.equal(r.turn, 1, "whose turn it is doesn't change"); assert.equal(r.rows.length, 3); assert.deepEqual(r.rows[1].squares, line(5, 0, -4, 0, 1));
  assert.deepEqual(double.plain(double.GAME.restore(r)), r);
  const tee = double.plain(double.GAME.restore(add(done, 0, line(4, 3, 4, 0, 1)))); assert.deepEqual(tee.score, [2, 0], "a row that starts on a middle piece is found too");
  const over = double.act(double.act(s, 0, { do: "end" }), 1, { do: "end" }); assert.deepEqual(double.plain(double.GAME.restore(over)), over, "a finished game keeps its result");
});
test("double: a new row can start on any piece of a finished row, in another direction", () => {
  for (const y of [0, 1, 2, 3, 4]) {
    const done = step(setUp([...line(4, 0, 0, 0, 1), ...line(3, 1, y, 1, 0)].filter((q, i, all) => all.findIndex(p => String(p) === String(q)) === i), []), 0, 4); assert.equal(done.score[0], 1);
    const s = step(done, 4, y); assert.equal(s.score[0], 2, `piece ${y}`); assert.equal(s.turn, 0); assert.deepEqual(s.rows[1].squares, line(5, 0, y, 1, 0));
  }
});
test("double: a finished row can't be continued straight on", () => {
  let s = step(setUp([...line(4, 0, 0, 1, 0), ...line(3, 5, 0, 1, 0)], []), 4, 0); s = step({ ...s, turn: 0 }, 8, 0);
  assert.equal(s.score[0], 1, "nine in a line is still one row"); assert.equal(s.turn, 1);
  assert.equal(step({ ...s, turn: 0 }, 9, 0).score[0], 2, "ten is two rows of five");
});
test("double: a diagonal can slip across your own finished row, but not across the other player's", () => {
  // Pink (0,0)-(4,4); the other diagonal (0,5)-(4,1) passes between its squares.
  const other = [[0, 5], [1, 4], [2, 3], [3, 2]];
  const own = step({ ...step(setUp([...line(4, 0, 0, 1, 1), ...other], []), 4, 4), turn: 0 }, 4, 1); assert.deepEqual(own.score, [2, 0]); assert.equal(own.turn, 0);
  const theirs = step({ ...step(setUp(line(4, 0, 0, 1, 1), other), 4, 4), turn: 1 }, 4, 1); assert.deepEqual(theirs.score, [1, 0]); assert.equal(theirs.turn, 0);
  // Unfinished diagonals don't block each other.
  assert.equal(step(setUp(line(4, 0, 0, 1, 1), other, 1), 4, 1).score[1], 1);
  // A diagonal that passes the row's end is not crossing it.
  assert.equal(step({ ...step(setUp(line(4, 0, 0, 1, 1), line(4, 3, 7, 1, -1)), 4, 4), turn: 1 }, 7, 3).score[1], 1);
});
test("double: two rows at once score 2 with one extra move", () => {
  let s = step(setUp([...line(4, 0, 0, 1, 0), ...line(4, 4, 1, 0, 1)], []), 4, 0);
  assert.deepEqual(s.score, [2, 0]); assert.equal(s.turn, 0); assert.equal(step(s, 50, 50).turn, 1);
});
test("double: a row takes exactly five pieces and leaves the rest free", () => {
  // Four, a gap and three: filling the gap makes one row of five; the three left over can still be used in another direction.
  let s = step(setUp([...line(4, 0, 0, 1, 0), ...line(3, 5, 0, 1, 0), ...line(3, 7, 1, 0, 1)], []), 4, 0);
  assert.deepEqual(s.score, [1, 0]); assert.deepEqual(s.rows[0].squares, line(5, 0, 0, 1, 0));
  assert.equal(step(s, 7, 4).score[0], 2, "a left-over piece starts a new row");
  // The player's picture: a column of five whose top piece ends a finished row. Adding a sixth on top scores, and the bottom piece stays free.
  s = step(setUp(line(4, 0, 0, 1, 0), []), 4, 0); s = { ...s, moves: [...s.moves, ...line(4, 4, 1, 0, 1)], by: [...s.by, 0, 0, 0, 0] };
  s = step(s, 4, -1); assert.equal(s.score[0], 2); assert.deepEqual(s.rows[1].squares, line(5, 4, -1, 0, 1));
  // The five always include the newest piece.
  s = step(setUp([...line(3, 0, 0, 1, 0), ...line(4, 4, 0, 1, 0)], []), 3, 0); assert.ok(s.rows[0].squares.some(q => String(q) === "3,0")); assert.equal(s.rows[0].squares.length, 5);
  // Longer rows from games started before this rule are still accepted.
  const six = line(6, 0, 0, 1, 0); assert.ok(double.ok(setUp(six, [], 1, { rows: [{ side: 0, squares: six }], score: [1, 0] })));
});
test("double: ending needs both players, and the most rows wins", () => {
  let s = step(setUp(line(4, 0, 0, 1, 0), []), 4, 0);
  let asked = double.act(s, 0, { do: "end" }); assert.equal(asked.ask, 0); assert.equal(asked.ending, true); assert.equal(asked.winner, null); assert.ok(double.ok(asked));
  assert.equal(double.act(asked, 0, { do: "end" }).winner, null, "asking twice doesn't end it");
  assert.equal(double.act(asked, 1, { do: "decline" }).ask, null);
  const played = step(asked, 9, 9); assert.equal(played.ask, 0, "the asker may play on"); assert.equal(step(played, 10, 9).ask, null, "the other player's move says no");
  const end = double.act(asked, 1, { do: "end" }); assert.equal(end.winner, 0); assert.ok(double.ok(end));
  assert.equal(double.act(end, 0, { do: "play", x: 7, y: 7 }), null);
  const next = double.act(end, 1, { do: "next" }); assert.deepEqual(next.score, [0, 0]); assert.deepEqual(next.moves, []); assert.equal(next.turn, 1); assert.ok(double.ok(next));
  s = step(double.fresh(), 0, 0); s = double.act(double.act(s, 1, { do: "end" }), 0, { do: "end" }); assert.equal(s.draw, true); assert.equal(s.winner, null); assert.ok(double.ok(s));
});
test("double: agreeing to restart is not agreeing to end", () => {
  const s = step(double.fresh(), 0, 0);
  const r = double.act(double.act(s, 0, { do: "restart" }), 1, { do: "end" }); assert.equal(r.draw, false); assert.equal(r.ask, 1); assert.equal(r.ending, true);
  assert.deepEqual(double.act(double.act(s, 0, { do: "restart" }), 1, { do: "restart" }).moves, []);
});
test("double: refuses taken or far-off squares and forged boards", () => {
  const s = step(setUp(line(4, 0, 0, 1, 0), []), 4, 0);
  for (const a of [{ x: 0, y: 0 }, { x: 1e9, y: 0 }, { x: .5, y: 0 }, {}]) assert.equal(double.act(s, 0, { do: "play", ...a }), null);
  for (const bad of [{ score: [2, 0] }, { by: [0] }, { by: [0, 0, 0, 0, 7] }, { rows: [{ side: 1, squares: s.rows[0].squares }], score: [0, 1] }, { rows: [{ side: 0, squares: [[0, 0]] }] }, { rows: "x" }, { rows: [null] }, { moves: null }, { ending: 1 }])
    assert.equal(double.ok({ ...s, ...bad }), false, JSON.stringify(bad));
});

test("double: ten in a straight line is always two separate rows, whatever the order", () => {
  const play = (xs, [dx, dy] = [1, 0]) => xs.reduce((s, x) => step({ ...s, turn: 0 }, x * dx, x * dy), double.fresh());
  const spans = s => s.rows.map(r => [r.squares[0], r.squares[4]].map(q => q[0] || q[1])).sort((a, b) => a[0] - b[0]);
  for (const dir of [[1, 0], [0, 1], [1, 1]]) for (const xs of [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 6, 7, 8, 9, 5, 0], [1, 2, 3, 4, 6, 7, 8, 9, 5, 10], [3, 4, 5, 6, 7, 0, 1, 2, 8, 9], [9, 0, 8, 1, 7, 2, 6, 3, 5, 4]]) {
    const nine = play(xs.slice(0, 9), dir), ten = step({ ...nine, turn: 0 }, xs[9] * dir[0], xs[9] * dir[1]), from = Math.min(...xs);
    assert.ok(nine.score[0] <= 1, "nine is never two rows"); assert.equal(ten.score[0], 2, String(xs)); assert.equal(ten.turn, 0);
    assert.deepEqual(spans(ten), [[from, from + 4], [from + 5, from + 9]]);
  }
  const fifteen = play([1, 2, 3, 4, 6, 7, 8, 9, 5, 0, 11, 12, 13, 14, 10]); assert.equal(fifteen.score[0], 3);
});

/* ---------- connect 4 ---------- */
const four = load("connect4");
const cols = str => [...str].map(c => ({ col: +c }));
const cells = s => s.line.map(String).sort();
test("connect 4: wins across, down and on both diagonals", () => {
  for (const [name, moves, want] of [
    ["across", "0011223", ["0,0", "1,0", "2,0", "3,0"]],
    ["right edge", "6655443", ["3,0", "4,0", "5,0", "6,0"]],
    ["down", "6060606", ["6,0", "6,1", "6,2", "6,3"]],
    ["rising", "01122323363", ["0,0", "1,1", "2,2", "3,3"]],
    ["falling", "65544343303", ["3,3", "4,2", "5,1", "6,0"]]
  ]) {
    const before = playAll(four, cols(moves.slice(0, -1))); assert.equal(before.winner, null, name);
    const s = playAll(four, cols(moves.slice(-1)), before);
    assert.equal(s.winner, 0, name); assert.deepEqual(cells(s), want, name); assert.deepEqual(s.score, [1, 0]);
    assert.equal(s.draw, false); assert.equal(four.act(s, 1, { do: "play", col: 1 }), null);
  }
});
test("connect 4: rows do not wrap round the edge", () => {
  assert.equal(playAll(four, cols("5061223")).winner, null);
  assert.equal(playAll(four, cols("50611")).winner, null);
});
test("connect 4: two runs finished at once are both in the line", () => {
  // Pink has 0,1,2 on the bottom row and 4,5,6; dropping in 3 joins all seven.
  const s = playAll(four, cols("0011225566443"));
  assert.equal(s.winner, 0); assert.equal(s.line.length, 7);
});
test("connect 4: refuses full columns, bad columns and wrong turns", () => {
  const s = playAll(four, cols("000000"));
  assert.equal(four.act(s, s.turn, { do: "play", col: 0 }), null);
  for (const col of [-1, 7, 1.5, "3", null, undefined, [1]]) assert.equal(four.act(s, s.turn, { do: "play", col }), null);
  assert.equal(four.act(s, 1 - s.turn, { do: "play", col: 1 }), null);
});

/* Random games find real full boards: with no winner, and with a win on the very last piece. */
function hunt(want) {
  let seed = 1; const rnd = n => (seed = seed * 48271 % 2147483647) % n;
  for (let k = 0; k < 60000; k++) {
    const h = Array(7).fill(0), drops = [], g = Array.from({ length: 7 }, () => Array(6).fill(-1)); let won = false;
    while (drops.length < 42 && !won) {
      const open = [0,1,2,3,4,5,6].filter(c => h[c] < 6), c = open[rnd(open.length)], r = h[c]++, p = drops.length % 2;
      g[c][r] = p; drops.push(c);
      won = [[1,0],[0,1],[1,1],[1,-1]].some(([dx, dy]) => [0,1,2,3].some(o => [0,1,2,3].every(i => (g[c + (i - o) * dx] || [])[r + (i - o) * dy] === p)));
    }
    if (drops.length === 42 && won === want) return drops.map(col => ({ col }));
  }
  throw new Error("no such game found");
}
test("connect 4: a full board without a winner is a draw", () => {
  const s = playAll(four, hunt(false));
  assert.equal(s.draw, true); assert.equal(s.winner, null); assert.equal(s.line, null); assert.deepEqual(s.score, [0, 0]);
  assert.equal(four.over(s), true); assert.equal(four.act(s, 0, { do: "restart" }), null);
  const n = four.act(s, 1, { do: "next" });
  assert.equal(n.round, 2); assert.equal(n.turn, 1); assert.deepEqual(n.drops, []); assert.equal(n.draw, false);
});
test("connect 4: a win on the last piece is a win, not a draw", () => {
  const s = playAll(four, hunt(true));
  assert.equal(s.winner, 1); assert.equal(s.draw, false); assert.deepEqual(s.score, [0, 1]);
});
test("connect 4: impossible boards are refused", () => {
  const s = playAll(four, cols("0011")), won = playAll(four, cols("0011223"));
  for (const bad of [
    { ...s, drops: Array(7).fill(0) }, { ...s, drops: [9, 0, 1, 1] }, { ...s, drops: null }, { ...s, turn: 1 }, { ...s, draw: true }, { ...s, kind: "classic" },
    { ...s, winner: 0, line: [[0, 0], [1, 0], [2, 0], [3, 0]] }, { ...won, drops: [...won.drops, 5] },
    { ...won, line: null, winner: null }, { ...won, winner: 1 }, { ...won, line: [[0, 0]] }, { ...won, draw: true }, null, {}, "x"
  ]) assert.equal(four.ok(bad), false, JSON.stringify(bad));
});

/* ---------- card pairs ---------- */
const pairs = load("pairs");
/* Cards are written like "7h": A23456789TJQK and s h d c. */
const card = c => "A23456789TJQK".indexOf(c[0]) + 13 * "shdc".indexOf(c[1]);
const cards = str => str.split(" ").filter(Boolean).map(card);
const table = (hands, o = {}) => {
  const h = hands.map(cards), pile = cards(o.pile || ""), used = [...h.flat(), ...pile];
  const deck = o.deck !== undefined ? cards(o.deck).reverse() : Array.from({ length: 52 }, (_, i) => i).filter(c => !used.includes(c));
  return { ...pairs.newRound(h.map((_, i) => "P" + i), h.map(() => 0), 1), hands: h, pile, deck, pairs: h.map(() => []), drawn: null, phase: "play", step: "respond", dealer: 0, turn: 0, ...o.set };
};
const go = (s, seat, a) => { const n = pairs.act(s, seat, a); assert.ok(n, `refused ${JSON.stringify(a)}`); assert.ok(pairs.ok(n)); return n; };
const drop = c => ({ do: "drop", card: card(c) }), match = c => ({ do: "match", card: card(c) }), draw = { do: "draw" };

test("card pairs: seven each and eight for the dealer, for 2 to 4 players", () => {
  for (const n of [2, 3, 4]) {
    const s = pairs.newRound(Array(n).fill("x"));
    assert.deepEqual(s.score, Array(n).fill(0)); assert.deepEqual(s.hands.map(h => h.length), [8, 7, 7, 7].slice(0, n));
    assert.equal(new Set([...s.hands.flat(), ...s.deck]).size, 52); assert.ok(pairs.ok(s));
  }
});
test("card pairs: everyone drops pairs first; three of a kind keeps one", () => {
  let s = table(["As Ah 3s 4s 5s 6s 7s 8s", "9s 9h 9d Ts Jh 2s Qs", "Ks 2h 3h 4h 5h 6h 7h"], { set: { phase: "pairs", step: "drop" } });
  assert.equal(pairs.act(s, 0, drop("3s")), null, "cannot start before the pairs are down");
  assert.equal(pairs.act(s, 2, { do: "pairs" }), null, "nothing to drop");
  s = go(s, 1, { do: "pairs" }); assert.equal(s.hands[1].length, 5); assert.equal(s.phase, "pairs");
  s = go(s, 0, { do: "pairs" }); assert.equal(s.hands[0].length, 6); assert.equal(s.phase, "play"); assert.equal(s.turn, 0); assert.equal(s.step, "drop");
});
test("card pairs: a dealer dealt four pairs wins at once, four of a kind included", () => {
  const s = go(table(["As Ah Ad Ac 3s 3h Ks Kh", "9s 9h 2d Ts Jh 2s Qs"], { set: { phase: "pairs", step: "drop" } }), 0, { do: "pairs" });
  assert.equal(s.winner, 0); assert.deepEqual(s.score, [1, 0]);
});
test("card pairs: only the next player may match, and then drops one more", () => {
  let s = table(["5s 6s 7s", "Kh 2h 3h", "Kd 4h 8h"], { pile: "Ks", set: { turn: 1 } });
  assert.equal(pairs.act(s, 2, match("Kd")), null);
  assert.equal(pairs.act(s, 1, draw), null, "a match must be taken");
  assert.equal(pairs.act(s, 1, match("2h")), null);
  s = go(s, 1, match("Kh")); assert.equal(s.step, "drop"); assert.equal(s.turn, 1); assert.deepEqual(s.pile, []);
  assert.equal(pairs.act(s, 1, drop("Kd")), null, "not in hand");
  s = go(s, 1, drop("2h")); assert.equal(s.turn, 2); assert.deepEqual(s.hands[1], cards("3h")); assert.deepEqual(s.pile, cards("2h"));
});
test("card pairs: no match means draw, then keep it or drop it", () => {
  const s = go(table(["5s 6s 7s", "Qh 2h 3h"], { pile: "Ks", deck: "9d 9c", set: { turn: 1 } }), 1, draw);
  assert.equal(s.drawn, card("9d")); assert.equal(pairs.act(s, 1, draw), null);
  const kept = go(s, 1, drop("2h")); assert.deepEqual([...kept.hands[1]].sort(), cards("Qh 3h 9d").sort()); assert.equal(kept.turn, 0); assert.equal(kept.drawn, null);
  const passed = go(s, 1, drop("9d")); assert.deepEqual(passed.hands[1], cards("Qh 3h 2h".split(" ").sort((a, b) => "Q23".indexOf(a[0]) - "Q23".indexOf(b[0])).join(" "))); assert.equal(passed.pile.at(-1), card("9d"));
});
test("card pairs: a drawn card can make the pair", () => {
  let s = go(table(["5s 6s 7s", "Qh 2h 3h"], { pile: "Ks", deck: "2d", set: { turn: 1 } }), 1, draw);
  assert.equal(pairs.act(s, 1, drop("2d")), null, "a match must be taken");
  s = go(s, 1, match("2h")); assert.equal(s.step, "drop"); assert.deepEqual(s.hands[1], cards("Qh 3h")); assert.deepEqual(s.pile, cards("Ks"));
});
test("card pairs: matching the last card wins right away", () => {
  const s = go(table(["5s 6s 7s", "Kh", "2s 3s 4s"], { pile: "Ks", set: { turn: 1 } }), 1, match("Kh"));
  assert.equal(s.winner, 1); assert.deepEqual(s.score, [0, 1, 0]);
  const n = go(s, 2, { do: "next" }); assert.equal(n.dealer, 1); assert.equal(n.turn, 1); assert.equal(n.hands[1].length, 8);
  const byDraw = go(go(table(["5s 6s 7s", "Kh"], { pile: "2s", deck: "Kd", set: { turn: 1 } }), 1, draw), 1, match("Kh"));
  assert.equal(byDraw.winner, 1);
});
test("card pairs: with one card each, all reveal and any drawn match wins", () => {
  let s = go(table(["5s 6s", "Kh", "2s"], { pile: "", deck: "9d Tc 2d", set: { turn: 0, step: "drop" } }), 0, drop("6s"));
  assert.equal(s.phase, "reveal"); assert.equal(s.turn, 1);
  s = go(s, 1, draw); s = go(s, 2, draw); assert.equal(s.winner, null); assert.equal(s.turn, 0);
  s = go(s, 0, draw); assert.equal(s.winner, 2); assert.deepEqual(s.score, [0, 0, 1]);
});
test("card pairs: the card that starts the reveal counts too", () => {
  assert.equal(go(table(["5s 6s", "Kh", "6d"], { set: { turn: 0, step: "drop" } }), 0, drop("6s")).winner, 2);
});
test("card pairs: ties go to the closest player anticlockwise from the drawer", () => {
  const tie = (hands, turn) => go(table(hands, { pile: "3s", deck: "Kd", set: { phase: "reveal", turn } }), turn, draw).winner;
  assert.equal(tie(["Ks", "Kh", "2s", "5s"], 3), 1); // 3 -> 2 -> 1
  assert.equal(tie(["Ks", "Kh", "2s", "5s"], 2), 1);
  assert.equal(tie(["Ks", "2s", "5s", "Kh"], 1), 0);
  assert.equal(tie(["Ks", "Kh", "2s", "5s"], 0), 0); // the drawer is closest of all
});
test("card pairs: an empty deck is refilled from the dropped cards, not the one on offer", () => {
  const s = go(table(["5s 6s 7s", "Qh 2h 3h"], { pile: "9s Ts Ks", deck: "", set: { turn: 1 } }), 1, draw);
  assert.ok(cards("9s Ts").includes(s.drawn)); assert.deepEqual(s.pile, cards("Ks")); assert.equal(s.deck.length, 1);
});
test("card pairs: when no last card can be matched the round is a draw", () => {
  const s = go(table(["Ks 6s", "Kh"], { pile: "9s", deck: "9h", set: { turn: 0, step: "drop" } }), 0, drop("6s"));
  assert.equal(s.draw, true); assert.deepEqual(s.score, [0, 0]);
});
test("card pairs: other hands, the deck and a drawn card stay secret", () => {
  const { GAME, plain } = pairs, s = go(table(["5s 6s 7s", "Qh 2h 3h", "8s 9s Js"], { pile: "Ks", set: { turn: 1 } }), 1, draw);
  const v = plain(GAME.viewFor(s, 2)); assert.ok(pairs.ok(v));
  assert.deepEqual(v.hands, [[-1, -1, -1], [-1, -1, -1], s.hands[2]]); assert.equal(v.drawn, -1); assert.equal(v.deck, s.deck.length);
  assert.equal(plain(GAME.viewFor(s, 1)).drawn, s.drawn);
});
test("card pairs: bad actions and bad boards are refused", () => {
  const s = table(["5s 6s 7s", "Qh 2h 3h"], { pile: "Ks", set: { turn: 1 } });
  for (const a of [{ do: "drop" }, { do: "match", card: "x" }, { do: "drop", card: -1 }, { do: "play" }, { do: "restart" }, {}, { do: "pairs" }]) assert.equal(pairs.act(s, 1, a), null);
  for (const bad of [{ ...s, hands: [[99], [1]] }, { ...s, hands: [[1]] }, { ...s, pile: "x" }, { ...s, phase: "z" }, { ...s, turn: 2 }, { ...s, names: Array(5).fill("a") }, { ...s, dealer: 7 }]) assert.equal(pairs.ok(bad), false);
});
test("card pairs: leaving players out deals again and keeps scores", () => {
  const s = { ...table(["5s 6s 7s", "Qh 2h 3h", "8s 9s Js"], { pile: "Ks" }), score: [1, 2, 3], dealer: 2 };
  const n = pairs.plain(pairs.GAME.without(s, [1]));
  assert.deepEqual(n.names, ["P0", "P2"]); assert.deepEqual(n.score, [1, 3]); assert.equal(n.dealer, 1); assert.deepEqual(n.hands.map(h => h.length), [7, 8]); assert.ok(pairs.ok(n));
});
const history = s => s.log.map(e => `${e.seat} ${e.what} ${e.cards.map(c => "A23456789TJQK"[c % 13] + "shdc"[c / 13 | 0]).join(" ")}`.trim());
test("card pairs: the history lists every card put down, in order", () => {
  let s = table(["As Ah 3s 4s", "9s 9h Kd 7h"], { deck: "Tc 2c 4d", set: { phase: "pairs", step: "drop" } }); assert.deepEqual(s.log, []);
  s = go(s, 1, { do: "pairs" }); s = go(s, 0, { do: "pairs" }); s = go(s, 0, drop("3s"));
  s = go(s, 1, draw); assert.equal(s.log.length, 3, "drawing a hidden card adds nothing");
  s = go(s, 1, drop("Kd")); s = go(s, 0, draw); s = go(s, 0, drop("2c"));
  assert.deepEqual(history(s), ["1 pairs 9s 9h", "0 pairs As Ah", "0 drop 3s", "1 drop Kd", "0 drop 2c"]);
  const m = go(table(["5s 6s", "Kh 2h 3h"], { pile: "Ks", set: { turn: 1 } }), 1, match("Kh")); assert.deepEqual(history(m), ["1 match Ks Kh"]);
});
test("card pairs: the history covers the last cards and starts again each round", () => {
  let s = go(table(["5s 6s", "Kh", "2s"], { deck: "9d 2d", set: { turn: 0, step: "drop" } }), 0, drop("6s"));
  s = go(s, 1, draw); s = go(s, 2, draw); assert.equal(s.winner, 2);
  assert.deepEqual(history(s), ["0 drop 6s", "1 reveal 9d", "2 reveal 2d", "2 match 2d 2s"]);
  assert.deepEqual(go(s, 0, { do: "next" }).log, []);
});
test("card pairs: the history is cleared when the deck runs out and the dropped cards are shuffled back", () => {
  const log = ["9s", "Ts", "Ks"].map(c => ({ seat: 0, what: "drop", cards: cards(c) })).concat({ seat: 0, what: "match", cards: cards("As Ah") });
  const a = table(["5s 6s 7s", "Qh 2h 3h"], { pile: "9s Ts Ks", deck: "", set: { turn: 1, log } });
  let s = go(a, 1, draw); assert.deepEqual(history(s), ["1 shuffle"]);
  assert.deepEqual(pairs.plain(pairs.cues(a, s, 0)), ["shuffle", "draw"], "it is not mistaken for a new deal");
  s = go(s, 1, drop("2h")); assert.deepEqual(history(s), ["1 shuffle", "1 drop 2h"]);
  const r = table(["5s", "Qh", "2h"], { pile: "9s 5d Ks", deck: "", set: { phase: "reveal", turn: 1, log } }), n = go(r, 1, draw);
  assert.equal(n.log[0].what, "shuffle"); assert.equal(n.log[1].what, "reveal"); assert.deepEqual(pairs.plain(pairs.cues(r, n, 0)).slice(0, 2), ["shuffle", "flip"]);
  const kept = go({ ...a, deck: cards("4d") }, 1, draw); assert.equal(kept.log.length, 4, "the last card of the deck clears nothing yet");
});
test("card pairs: the history gives nothing secret away, and older saved games still open", () => {
  const { GAME, plain } = pairs;
  // A dropped card looks the same whether it was just drawn or came from the hand.
  const s = go(table(["5s 6s 7s", "Qh 2h 3h"], { pile: "Ks", deck: "9d 9c", set: { turn: 1 } }), 1, draw);
  assert.deepEqual(Object.keys(go(s, 1, drop("9d")).log[0]).sort(), Object.keys(go(s, 1, drop("2h")).log[0]).sort());
  assert.deepEqual(plain(GAME.viewFor(s, 0)).log, []);
  const { log, ...old } = s; assert.ok(pairs.ok(old)); assert.deepEqual(history(go(old, 1, drop("2h"))), ["1 drop 2h"]);
  for (const bad of ["x", [null], [{ seat: 5, what: "drop", cards: [1] }], [{ seat: 0, what: "<b>", cards: [1] }], [{ seat: 0, what: "drop", cards: [-1] }], [{ seat: 0, what: "drop", cards: "1" }]]) assert.equal(pairs.ok({ ...s, log: bad }), false);
});
test("card pairs: each move has its sounds, and coming back after a refresh is silent", () => {
  const cues = (a, b, side) => pairs.plain(pairs.cues(a, b, side));
  const a = table(["5s 6s 7s", "Qh 2h 3h"], { pile: "Ks", deck: "9d 9c", set: { turn: 1 } }), b = go(a, 1, draw), c = go(b, 1, drop("9d"));
  assert.deepEqual(cues(a, b, 0), ["draw"]); assert.deepEqual(cues(b, c, 0), ["drop", "turn"]); assert.deepEqual(cues(b, c, 1), ["drop"]);
  assert.deepEqual(cues(c, c, 0), [], "someone reconnecting changes nothing"); assert.deepEqual(cues(null, c, 0), []);
  const m = table(["5s 6s 7s", "Kh"], { pile: "Ks", set: { turn: 1 } }), w = go(m, 1, match("Kh"));
  assert.deepEqual(cues(m, w, 1), ["match", "win"]); assert.deepEqual(cues(m, w, 0), ["match", "lose"]);
  assert.equal(cues(w, go(w, 0, { do: "next" }), 0)[0], "deal"); assert.equal(cues(null, pairs.newRound(["x", "y"]), 0)[0], "deal");
});
test("card pairs: hundreds of random games all finish with every card accounted for", () => {
  const seen = { win: 0, draw: 0, reveal: 0 };
  for (let k = 0; k < 400; k++) {
    const n = 2 + k % 3; let s = pairs.newRound(Array(n).fill("x"), Array(n).fill(0), 1), i = 0, revealed = false;
    for (; !pairs.over(s); i++) {
      assert.ok(i < 3000, "never ended");
      const all = [...s.hands.flat(), ...s.deck, ...s.pile, ...s.pairs.flat(2), ...(s.drawn === null ? [] : [s.drawn])];
      assert.equal(all.length, 52); assert.equal(new Set(all).size, 52);
      if (s.phase === "reveal") revealed = true;
      if (!s.log.some(e => e.what === "shuffle")) assert.deepEqual([...new Set(s.log.flatMap(e => e.cards))].sort(), [...s.pile, ...s.pairs.flat(2)].sort(), "the history matches the cards that are down");
      assert.ok(s.log.every((e, i) => e.what !== "shuffle" || i === 0), "a shuffle starts the history again");
      const seat = s.phase === "pairs" ? s.hands.findIndex(h => new Set(h.map(c => c % 13)).size < h.length) : s.turn;
      const pick = s.drawn === null ? s.hands[seat] : [...s.hands[seat], s.drawn];
      const options = [{ do: "pairs" }, { do: "draw" }, ...pick.map(c => ({ do: "match", card: c })), ...pick.map(c => ({ do: "drop", card: c }))].map(a => pairs.act(s, seat, a)).filter(Boolean);
      assert.ok(options.length, "nothing possible"); s = options[Math.random() * options.length | 0];
      for (let v = 0; v < n; v++) if (i % 7 === 0) assert.ok(pairs.ok(pairs.plain(pairs.GAME.viewFor(s, v))));
    }
    seen[s.draw ? "draw" : "win"]++; if (revealed) seen.reveal++;
  }
  assert.ok(seen.win > 300 && seen.reveal > 0, JSON.stringify(seen));
});

/* ---------- pages ---------- */
test("every page asks for the current version of its files", () => {
  const { root, pages, version, stamp } = require("../tools/version.js"), v = version();
  assert.equal(pages().length, 5);
  for (const p of pages()) { const html = fs.readFileSync(path.join(root, p), "utf8"); assert.ok(html === stamp(html, v), `${p} is out of date: run node tools/version.js`); }
});
