# tic-tac-move

Three two-player games, online by room code or on one screen:

- `index.html`: Classic, the main page
- `infinite.html`: Infinite
- `connect4.html`: Connect 4

To put the site online, upload the three pages together with the `css` and `js` folders. There is nothing to build or install. You can also open `index.html` directly.

To add a game, add a line to `js/games.js`, a page, a stylesheet in `css` and a script in `js`. The top of `js/turns.js` lists what the script must provide.

Run the rule tests with `node --test`.
