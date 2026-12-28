"use strict";
/* ================= turns, scores and checks shared by every game =================
   Player 0 is pink, player 1 is blue; the card game also has players 2 and 3. GAME, from the page's own script, holds the rules of the game itself:
     id, title, lead        its id in games.js, the big heading and the line under it
     km                     the same instructions, short, in Khmer
     piece(side, face)      the SVG for a player's piece
     empty(names, before)   the board at the start of a round; before is the last state, if there was one
     started(s)             has anyone played yet?
     play(s, side, action)  { ...board, line, draw } after a move, or null when it isn't allowed; line is the winning squares or null
     validBoard(s)          could this board, sent by the other browser, be real?
     mount(stage)           builds the board; returns { draw, hint, lastPiece, winners }, and headline if it needs its own
     mountDemo(el)          builds the home screen's demo; returns { run(on) }
   and, for games that need them:
     max                    most players (2 when left out); more than 2 adds a waiting room with a Start button
     canEnd                 true adds an "End game" button; act must then handle { do: "end" } and keep s.ending
     onlineOnly             true hides "Play on this screen"
     act(s, side, action)   replaces play when turns don't simply alternate
     viewFor(s, seat)       what one player may see; the host sends only this
     without(s, seats)      a new deal without the players who left
     starter(s)             who starts the next round
     restore(s)             brings a saved game up to date after a refresh
     auto(s)                { action, ms } the host plays by itself after a pause, or null */
const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
const newRound = (names, score = names.map(() => 0), round = 1, before = null) => ({ kind: GAME.id, names, score, round, turn: (round - 1) % 2, winner: null, line: null, draw: false, ask: null, ...GAME.empty(names, before) });
const freshLike = (s, round) => newRound(s.names, s.score, round, s);
const moveOwner = (s, i) => ((s.round - 1) + i) % 2; // in games where players simply alternate
const over = s => s.winner !== null || s.draw;

/* Returns the next state, or null when the action isn't allowed. */
function act(s, side, a) {
  if (!a) return null;
  if (a.do === "next") return over(s) ? freshLike(s, s.round + 1) : null;
  if (over(s)) return null;
  if (GAME.act) return GAME.act(s, side, a);
  if (a.do === "restart") return s.ask === 1 - side ? freshLike(s, s.round) : { ...s, ask: side };
  if (a.do === "decline") return s.ask === 1 - side ? { ...s, ask: null } : null;
  if (a.do !== "play" || s.turn !== side) return null;
  const played = GAME.play(s, side, a);
  if (!played) return null;
  const { line, draw = false, ...board } = played, score = s.score.slice(); if (line) score[side]++;
  return { ...s, ...board, line, draw, score, ask: null, winner: line ? side : null, turn: line ? side : 1 - side };
}

const validState = s => {
  if (!s || s.kind !== GAME.id || !Array.isArray(s.names)) return false;
  const n = s.names.length, seat = v => int(v, 0, n - 1);
  return int(n, 2, GAME.max || 2) && s.names.every(m => typeof m === "string" && m.length <= 14)
    && seat(s.turn) && (s.winner === null || seat(s.winner)) && (s.ask === null || seat(s.ask)) && int(s.round, 1, 1e6)
    && (s.line === null) === (s.winner === null) && typeof s.draw === "boolean" && !(s.draw && s.winner !== null)
    && Array.isArray(s.score) && s.score.length === n && s.score.every(v => int(v, 0, 1e6))
    && GAME.validBoard(s);
};
