"use strict";
/* ================= turns, scores and checks shared by every game =================
   Player 0 is pink, player 1 is blue. GAME, from the page's own script, holds the rules of the game itself:
     id, title, lead        its id in games.js, the big heading and the line under it
     km                     the same instructions, short, in Khmer
     piece(side, face)      the SVG for a player's piece
     empty()                the board at the start of a round
     started(s)             has anyone played yet?
     play(s, side, action)  { ...board, line, draw } after a move, or null when it isn't allowed; line is the winning squares or null
     validBoard(s)          could this board, sent by the other browser, be real?
     mount(stage)           builds the board; returns { draw, hint, lastPiece, winners }
     mountDemo(el)          builds the home screen's demo; returns { run(on) } */
const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
const newRound = (names, score = [0, 0], round = 1) => ({ kind: GAME.id, names, score, round, turn: (round - 1) % 2, winner: null, line: null, draw: false, ask: null, ...GAME.empty() });
const freshLike = (s, round) => newRound(s.names, s.score, round);
const moveOwner = (s, i) => ((s.round - 1) + i) % 2; // in games where players simply alternate
const over = s => s.winner !== null || s.draw;

/* Returns the next state, or null when the action isn't allowed. */
function act(s, side, a) {
  if (!a) return null;
  if (a.do === "next") return over(s) ? freshLike(s, s.round + 1) : null;
  if (over(s)) return null;
  if (a.do === "restart") return s.ask === 1 - side ? freshLike(s, s.round) : { ...s, ask: side };
  if (a.do === "decline") return s.ask === 1 - side ? { ...s, ask: null } : null;
  if (a.do !== "play" || s.turn !== side) return null;
  const played = GAME.play(s, side, a);
  if (!played) return null;
  const { line, draw = false, ...board } = played, score = s.score.slice(); if (line) score[side]++;
  return { ...s, ...board, line, draw, score, ask: null, winner: line ? side : null, turn: line ? side : 1 - side };
}

const validState = s => !!s && s.kind === GAME.id
  && int(s.turn, 0, 1) && (s.winner === null || int(s.winner, 0, 1)) && (s.ask === null || int(s.ask, 0, 1)) && int(s.round, 1, 1e6)
  && (s.line === null) === (s.winner === null) && typeof s.draw === "boolean" && !(s.draw && s.winner !== null)
  && Array.isArray(s.score) && s.score.length === 2 && s.score.every(n => int(n, 0, 1e6))
  && Array.isArray(s.names) && s.names.length === 2 && s.names.every(n => typeof n === "string" && n.length <= 14)
  && GAME.validBoard(s);
