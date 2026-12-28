# Double Infinite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Add Double Infinite, where fives score, lock and give an extra move until both players stop.

**Architecture:** The map moves from `js/infinite.js` to `js/field.js`, shared by both pages. `js/double.js` holds the new rules through the `GAME.act` hook. `js/shared.js` gains an "End game" button for games with `canEnd`.

**Tech Stack:** Plain HTML, CSS and JavaScript; `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-28-double-infinite-design.md`

## Global Constraints
- No build step, packages, modules or `fetch`; pages also open from `file:`.
- Infinite and the other games keep their rules and look, apart from the top button.
- Button order: Classic, Infinite, Double Infinite, Connect 4, Card Pairs.

## Review Focus
- The asker plays on during an extra move: their request to end must stay open.
- "Keep playing" or a move by the other player clears the request.
- A row that would use a locked piece on one side but has five free pieces on the other still counts.
- A forged board (score not matching rows, wrong owner) from the other browser is refused.
- Refreshing after an extra move keeps the turn, rows and scores.

### Task 1: Rules
**Files:** create `js/field.js` (from `js/infinite.js`), `js/double.js`; modify `js/infinite.js`, `infinite.html`; test `tests/rules.test.js`

**Interfaces:** state adds `by: number[]` (owner of each move), `rows: {side, squares}[]`, `again: boolean`, `ending: boolean`. Actions: `play {x, y}`, `end`, `restart`, `decline`, `next`. `field.js` provides `square`, `FAR`, `MAX_MOVES`, `ownerOf(s, i)`, `makeField(root, onPick)`.

- [x] Write the failing tests (extra move, locking, both crossings, double row, six, ending, draw, forged boards)
- [x] Run `node --test`: the new tests fail
- [x] Move the map, write the rules, run `node --test`: all pass

### Task 2: Page and buttons
**Files:** create `double.html`; modify `js/games.js`, `js/shared.js`, `js/turns.js` (hook list), `css/shared.css`, `css/infinite.css`, `README.md`

- [x] Add the page, third button, "End game" and row lines
- [x] Browser check: one screen, online (rows, refresh, refuse, agree, next round), phone and desktop screenshots, Infinite unchanged pixel for pixel
- [x] Commit
