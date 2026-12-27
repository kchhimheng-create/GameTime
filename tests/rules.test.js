"use strict";
/* Run with: node --test tests/ */
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");

const load = game => {
  const read = f => fs.readFileSync(path.join(__dirname, "../js", f), "utf8");
  // Pass results through JSON, as they would be when sent to the other player.
  const out = vm.runInNewContext(`${read("turns.js")}\n${read(game + ".js")}\n({ newRound, act, validState, over })`);
  const plain = v => v === null ? null : JSON.parse(JSON.stringify(v));
  return { fresh: round => plain(out.newRound(["A", "B"], [0, 0], round || 1)), act: (...a) => plain(out.act(...a)), ok: s => !!out.validState(s), over: out.over };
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
