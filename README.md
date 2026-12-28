# tic-tac-move

Five games to play with friends online by room code. The first four are for two players and also work on one screen:

- `index.html`: Classic, the main page
- `infinite.html`: Infinite
- `double.html`: Double Infinite, where the game goes on after five in a row
- `connect4.html`: Connect 4
- `pairs.html`: Card Pairs, for 2 to 4 players, online only

To put the site online, upload the five pages together with the `css` and `js` folders. There is nothing to build or install. You can also open `index.html` directly.

To add a game, add a line to `js/games.js`, a page, a stylesheet in `css` and a script in `js`. The top of `js/turns.js` lists what the script must provide.

Run the rule tests with `node --test`.

After changing anything in `css` or `js`, run `node tools/version.js` before publishing. It updates the `?v=` on the links in the pages, so a refresh loads the new files straight away. In a room, players on different versions are asked to refresh.
