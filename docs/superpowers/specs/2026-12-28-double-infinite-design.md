# Double Infinite: short design

**Why:** in Infinite a good game stops at the first five in a row. Double Infinite keeps it going.
(The why is my reading; everything marked *my call* was not asked for in so many words.)

## Rules
- Endless map, two players, taking turns. Five of your pieces in a row, in any direction, is a row: 1 point and an extra move.
- **Revised by the user after playing:** a new row may share any piece of your finished rows, ends included, as long as it goes in another direction. It can't reuse a finished row along its own line, so nine in a line is one row. Ten in a line is always two separate rows, whatever order they were placed in; the game moves the first row's line along if it has to.
- **Revised by the user after playing:** a diagonal can't slip between the squares of the other player's finished diagonal. Crossing your own is fine.
- Every other piece stays in play. Squares themselves are never blocked: you may place anywhere empty.
- An extra move that makes another row gives another extra move. *(my call)*
- One move that finishes two rows scores 2 and gives one extra move. *(my call)*
- **Decided by the user after playing:** a row is exactly five pieces, including the one just placed; extra pieces in the line stay free. If several fives fit, the game takes the leftmost, or the top one in a column. *(which five: my call)* Adding a piece to the end of a finished row does nothing.

- After a refresh, complete rows already on the map that an older version missed are counted, without extra moves.

## Ending
- The game runs until the players stop it. Most rows wins; equal rows is a draw.
- Online: "End game" asks the other player, who picks "End game" or "Keep playing". Playing a move also turns the request down. *(my call)*
- On one screen, "End game" ends it at once. *(my call)*
- "Next round" starts a clean map, scores at 0. The big numbers show rows on this map, not rounds won. *(my call)*
- At the existing limit of 5,000 pieces the game ends by itself. *(my call)*

## What players see
- Top buttons: Classic, Infinite, **Double Infinite** ("Keep scoring 5s"), Connect 4, Card Pairs. On phones, two per row with the last one full width. *(my call)*
- Locked rows stay marked with a line in the owner's colour; the newest piece is highlighted as in Infinite. *(my call)*
- After a row: "Five in a row! Go again."
- Short instructions in English and Khmer, same fonts. Rooms, invite links, QR codes, names and restart work as in the other games.

## Approaches
1. A switch inside Infinite: matches "a mode", but is easy to miss.
2. **A fifth button at the top, in third place. Chosen by the user:** easy to spot.
3. Both rule sets inside the Infinite script: dropped, since a mistake could break Infinite.

## How it's built (my calls)
- New `double.html` and `js/double.js` with its own rules. The map code moves out of `js/infinite.js` into `js/field.js`, and both pages load it.
- `js/shared.js` gains the "End game" button and request, shown only for games that support it.
- Rule tests cover locking, both kinds of crossing, extra moves, double rows, ending and draws.

## Must not change
Infinite and the other three games play and look as they do now, apart from the new top button.
