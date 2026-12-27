# Connect 4 and Game Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split the single-file site into one page per game with shared CSS/JS, and add online Connect 4.

**Architecture:** Thin HTML pages load plain scripts in this order: `peerjs.min.js`, `games.js`, `turns.js`, `<game>.js`, `shared.js`. Each game script defines one global `GAME`; `turns.js` holds pure turn/score/validation logic; `shared.js` builds the markup, runs online play and starts the page.

**Tech Stack:** Plain HTML/CSS/JS, bundled PeerJS, `node --test` for rules.

**Spec:** `docs/superpowers/specs/2026-12-27-connect4-and-game-pages-design.md`

## Global Constraints
- No build step, package install, ES modules or `fetch`; pages work from `file:`.
- `index.html` is the main page (Classic).
- Classic and Infinite look and play as before. No per-game branches in shared code.
- `turns.js` and each game script must load in Node: DOM use only inside `mount` / `mountDemo`.

## Review Focus
1. Guest types a Connect 4 code on Classic: lands in the Connect 4 match (Task 3).
2. Final (42nd) piece also makes four: a win, not a draw (Task 2).
3. Clicking a full column, or playing while disconnected: nothing happens (Tasks 2, 3).
4. A tampered or impossible board from the other browser: rejected (Task 2).
5. Refresh mid-match, or with a room saved by another game's page: resumes only on its own page (Task 3).

## Shared interface
State: `{ kind, names, score, round, turn, winner, line, draw, ask, ...board }`.

    GAME = { id, title, lead, piece(side, face), empty(), started(s), play(s, side, a) -> { ...board, line, draw? } | null,
             validBoard(s) -> boolean, mount(stageEl) -> view, mountDemo(el) -> { run(on) } }
    view = { draw(s, { side, myGo, animate }), hint(s, { side, myGo, other }), lastPiece(s) -> el|null, winners(s) -> el[] }

`turns.js` produces `int(n, lo, hi)`, `newRound(names, score, round)`, `freshLike(s, round)`, `moveOwner(s, i)`, `over(s)`, `act(s, side, a)`, `validState(s)`.

### Task 1: Split Classic and Infinite into pages
**Files:** Create `css/{fonts,shared,classic,infinite}.css`, `js/{peerjs.min,games,turns,classic,infinite,shared}.js`, `infinite.html`, `tests/rules.test.js`; modify `index.html`.
- [ ] Write rule tests for Classic (place three then move; wrong turn; taken square; three in a row scores) and Infinite (five wins; duplicate square refused; bad board refused). Run `node --test tests/`: fails, files missing.
- [ ] Move code into the files above; build the top bar from `GAMES = [{ id, label, small, page }]`.
- [ ] `node --test tests/` passes; browser screenshots of the match screens equal the old page's.
- [ ] Commit.

### Task 2: Connect 4 rules
**Files:** Create `js/connect4.js`; modify `tests/rules.test.js`.
**Produces:** board `{ drops: number[] }` (column 0-6 per move, in order); action `{ do: "play", col }`; `line` is an array of `[col, row]`, row 0 at the bottom.
- [ ] Tests: wins across, down and both diagonals; no wrap-around; two runs at once are all in `line`; seventh piece in a column refused; col -1, 7, 1.5, "3" refused; draw at 42 leaves score alone and allows `next`; win on the 42nd piece; `validState` refuses overfull columns, play after a win, a false `line`, `draw` or `turn`. Run: fails.
- [ ] Implement by replaying `drops`; run: passes. Commit.

### Task 3: Connect 4 page and cross-page joining
**Files:** Create `connect4.html`, `css/connect4.css`; modify `js/connect4.js`, `js/games.js`, `js/shared.js`, `README.md`.
- [ ] Browser script (kept outside the repo, needs a local PeerServer): local win, draw, full column, keyboard play; create + join by link; join by code from Classic; illegal message ignored; refresh both sides; disconnect notice; restart; next round; 320px width has no sideways scroll; pages open from `file:`.
- [ ] Build the page and the guest's hop to the host's game page.
- [ ] Script and rule tests pass; look at phone and desktop screenshots. Commit and push.
