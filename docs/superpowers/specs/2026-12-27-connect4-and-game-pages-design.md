# Connect 4 and separate game pages

## Intent
The site has two tic-tac-toe games in one HTML file. The owner is growing it into a small set of
games: Connect 4 now, a fourth game (not chosen yet) later. Friends play online by room code.
Our reading, not confirmed by the owner: it is for quick games between co-workers.

## Goals
- A row of buttons at the top of the home screen chooses the game. Each game has its own page.
- Connect 4 with normal rules, online by room code or invite link, and on one shared screen.
- CSS and JavaScript move out of the HTML into external files, shared where the games share them.
- Classic and Infinite play exactly as they do now.
- Adding a fourth game means adding one page, one script, one stylesheet and one list entry.

## Non-goals
The fourth game, a computer opponent, more than two players, accounts, chat, move timers.

## Anti-goals
- Online code copied per page, so that fixes have to be made several times.
- A room code that fails only because it was typed on another game's page.

## Constraints
- Static files only: no server of our own, build step or package install. PeerJS stays bundled.
- Opening a page by double-clicking it must still work. So: ordinary `<script src>` files, not ES
  modules, and no JSON loaded with `fetch`; browsers block both on `file:`.
- All files must be uploaded together, keeping their folders. One HTML file alone no longer works.

## Approaches
1. **Third game inside the single file.** Least work, one file to host; the file keeps growing.
2. **Separate page with its own copy of the online code.** Leaves current games alone; every fix is
   made twice, and codes don't work across pages.
3. **Split into external files, then add the game.** Tidiest for more games; more work first, and no
   longer one file.

**Picked by the owner: 3, with a separate page per game**, because the set of games is growing. The
owner wrote "external css and json"; we read "json" as JavaScript.

## Files
| File | Holds |
|---|---|
| `index.html`, `infinite.html`, `connect4.html` | Thin pages: title, description, links to files, which game this is |
| `css/fonts.css` | The two embedded fonts, unchanged (embedded so they load on `file:` too) |
| `css/shared.css` | Colours, buttons, top bar, home, lobby, game frame, pieces |
| `css/classic.css`, `css/infinite.css`, `css/connect4.css` | Each game's board |
| `js/peerjs.min.js` | The bundled library, unchanged, with its licence comment |
| `js/games.js` | The game list: id, button label, small text, page. The top bar is built from it |
| `js/turns.js` | Turns, scores, restarts and checking of received states; no page code, so it can be tested in Node |
| `js/shared.js` | Common markup, storage, piece drawing, page colour, celebration, lobby, online play |
| `js/classic.js`, `js/infinite.js`, `js/connect4.js` | Each game's rules, board drawing, hints and home demo |

Each game script gives the shared code one object with the same parts: the empty board, "play this
move" (returns the new state or nothing), "has it started", "is this board valid", draw, hint text,
winning pieces and home demo. Shared code contains no per-game branches.

## Top bar
- Three links: Classic / 3 in a row, Infinite / 5 in a row, Connect 4 / 4 in a row. They replace the
  Classic/Infinite buttons in the form and keep that look; the current page is yellow.
- Home screen only. Hidden in the lobby, during a match, and when opened from an invite (that screen
  keeps its "Start a different game" button).
- Fits a 320px-wide phone without sideways scrolling.
- The typed name is saved as it is typed, so it survives switching pages.
- The big title is "Tic Tac Move" on Classic and Infinite, and "Connect 4" on its page.

## Khmer instructions
Added at the owner's request: each home page shows a short, simple Khmer version of the rules under the
English. The site's fonts have no Khmer letters, so Khmer uses Kantumruy Pro (SIL Open Font License),
embedded like the others.

## Connect 4
- 7 columns, 6 rows. Players alternate dropping a piece; it lands on the lowest open square.
- Four or more in a row wins: across, down or diagonal. All pieces in the winning run(s) celebrate.
- A full board with no winner is a draw: headline "It's a draw", mint page colour, no celebration,
  nobody scores. "Next round" works as after a win. A winning final piece is a win.
- Pink starts round 1 and the starter alternates, as in the current games.
- Tapping anywhere in a column plays it. Full columns can't be chosen. With a mouse, a faint piece
  shows where the drop would land. The newest piece is marked.
- Each column is a keyboard-reachable button whose label says the column, its open squares and, when
  full, that it is full. Moves are announced to screen readers.
- Round pink and blue pieces with the same eyes, on the yellow board. They drop in from the top with a
  small bounce; with reduced motion they simply appear.
- Side panels show name and score only. The home demo plays a short game on a loop.

```
[ Classic ] [ Infinite ] [*Connect 4*]             Pink's turn
                                          Pick a column to drop into.
Connect 4                              Pink 0   o o o o o o o   Blue 0
Drop pieces... Four in a row wins.              o o o o o o o
Your name   [______________]                    o o o o o o o
[     Create a room        ]                    o o o B o o o
[ Room code ] [ Join room  ]                    o o P P o o o
    Play on this screen                         o B P B P o o
```

## Online play
- The method stays: the host's browser keeps the official game, checks every action and sends the
  result. Moves that are illegal, out of turn or malformed are ignored.
- Invite links open the right game's page with the room code after `#`.
- One kind of code works from every page. If a guest joins from the wrong page, the host's first reply
  names the game and the guest's browser moves to that page and rejoins by itself. The page address
  comes from our own game list, never from the message. An unknown game shows an error on home.
- Refreshing mid-game returns to the same room. A saved room is resumed only on its own game's page.
- Restart requests, disconnect notices, reconnecting and "room is full" behave as now in all games.

## Checking it
- Automated rule tests: every win direction, edges, full columns, wrong turns, draws, a win on the last
  square, bad data; plus the current Classic and Infinite rules. Run with Node alone.
- Browser checks of all three pages at phone and desktop size, on one screen, opened from a file and
  from a web address, compared with the old look.
- Two browsers playing online: create, join by link, join by code from the wrong page, refresh,
  disconnect, restart, draw, next round. If the public PeerJS service can't be reached from the build
  machine, use a local stand-in and say so.

## Left to the builder
Exact names inside the scripts, animation timings, demo moves and small wording.
