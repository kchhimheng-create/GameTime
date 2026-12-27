# tic-tac-move

Four games to play with friends online by room code. The first three are for two players and also work on one screen:

- `index.html`: Classic, the main page
- `infinite.html`: Infinite
- `connect4.html`: Connect 4
- `pairs.html`: Card Pairs, for 2 to 4 players, online only

To put the site online, upload the four pages together with the `css` and `js` folders. There is nothing to build or install. You can also open `index.html` directly.

To add a game, add a line to `js/games.js`, a page, a stylesheet in `css` and a script in `js`. The top of `js/turns.js` lists what the script must provide.

Run the rule tests with `node --test`.
