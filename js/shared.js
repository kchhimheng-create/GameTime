"use strict";
/* Everything the games share: the page's layout, online play, turns on screen, the lobby and the home screen.
   Loads last, after GAME (see turns.js) is defined. */
/* Room codes go through the free public PeerJS service. Players then connect directly when they can; when a network
   blocks that, the game goes through the relay (a free ExpressTURN account). These details are public by nature: anyone
   can read them here. If the relay stops working, make new ones at expressturn.com and replace them. */
const RELAY = { username: "000000002113827966", credential: "GkpuVY9lF7MwAGP2YTSrsgClbXY=" };
const PEER_OPTIONS = { config: { iceServers: [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: ["turn:free.expressturn.com:3478", "turn:free.expressturn.com:3478?transport=tcp"], ...RELAY }
] } };

const VERSION = new URL(document.currentScript.src).searchParams.get("v") || ""; // see tools/version.js
const OLD = "One of you has an older version of this game. Refresh the page on both devices.";

const $ = id => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const EASE_OUT = "cubic-bezier(.23,1,.32,1)", EASE_IN_OUT = "cubic-bezier(.77,0,.175,1)";
const store = {
  get(area, k){ try { return JSON.parse(window[area].getItem(k)); } catch { return null; } },
  set(area, k, v){ try { v == null ? window[area].removeItem(k) : window[area].setItem(k, JSON.stringify(v)); } catch {} }
};

/* ================= layout ================= */
const MAX = GAME.max || 2;
document.querySelector("main").innerHTML = `
  <section id="home">
    <nav class="bar" id="bar" aria-label="Games"></nav>
    <div>
      <h1 id="title"></h1>
      <p class="lead" id="lead"></p>
      <p class="lead km" id="km" lang="km"></p>
      <div class="form">
        <p class="error" id="error" role="alert" hidden></p>
        <div><label for="nick">Your name</label><input id="nick" maxlength="14" autocomplete="nickname" placeholder="What should we call you?"></div>
        <button class="btn main" id="joinInvite" hidden></button>
        <button class="btn main" id="create">Create a room</button>
        <form class="join" id="joinForm">
          <input id="codeIn" aria-label="Room code" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Room code">
          <button class="btn">Join room</button>
        </form>
        <button class="btn quiet" id="local">Play on this screen</button>
        <button class="btn quiet" id="other" hidden>Start a different game</button>
      </div>
    </div>
    <div class="demo" id="demo" aria-hidden="true"></div>
  </section>

  <section id="lobby" hidden>
    <h2 id="lobbyTitle"></h2>
    <div class="code" id="code"></div>
    <figure class="qr" id="qr" hidden><div role="img" aria-label="QR code of the invite link"></div><figcaption>Scan to join</figcaption></figure>
    <p id="link"></p>
    <ul class="who" id="who" aria-live="polite" hidden></ul>
    <div class="row"><button class="btn main" id="start" hidden></button><button class="btn main" id="copy">Copy invite link</button><button class="btn" id="cancel">Cancel</button></div>
  </section>

  <section id="game" hidden>
    <div class="say" aria-live="polite"><h2 id="headline"></h2><p id="hint"></p></div>
    <div class="stage" id="stage">
      ${`<div class="player"><span class="name"></span><span class="score">0</span></div>`.repeat(MAX)}
    </div>
    <p class="sr" id="spoken" aria-live="polite"></p>
    <div class="foot">
      <p id="note" role="status" hidden></p>
      <button class="btn main" id="next" hidden>Next round</button>
      <button class="btn main" id="accept" hidden>Restart round</button>
      <button class="btn" id="decline" hidden>Keep playing</button>
      <button class="btn" id="without" hidden></button>
      <button class="btn" id="end" hidden>End game</button>
      <button class="btn quiet" id="restart">Restart round</button>
      <button class="btn quiet" id="leave">Leave</button>
    </div>
  </section>`;
$("title").textContent = GAME.title;
$("lead").textContent = GAME.lead;
$("km").textContent = GAME.km;
$("bar").replaceChildren(...GAMES.map(g => {
  const a = document.createElement("a"), small = document.createElement("small");
  a.href = g.page; if (g.id === GAME.id) a.setAttribute("aria-current", "page");
  small.textContent = g.small; a.append(g.label, small); return a;
}));

/* ================= pieces ================= */
const eyes = (x1, x2, y) => `
  <g class="open"><circle cx="${x1}" cy="${y}" r="8.5" fill="#fff"/><circle cx="${x2}" cy="${y}" r="8.5" fill="#fff"/>
  <g class="pupils"><circle cx="${x1}" cy="${y}" r="4.6" fill="#210b45"/><circle cx="${x2}" cy="${y}" r="4.6" fill="#210b45"/></g></g>
  <g class="shut" fill="none" stroke="#210b45" stroke-width="3.6" stroke-linecap="round"><path d="M${x1-6} ${y}q6 6 12 0M${x2-6} ${y}q6 6 12 0"/></g>`;
const shape = (side, face = true) => side === 0
  ? `<svg viewBox="0 0 100 100"><g fill="none" stroke-linecap="round"><path d="M27 27 73 73M73 27 27 73" stroke="#210b45" stroke-width="38"/><path d="M27 27 73 73M73 27 27 73" stroke="#ff4f8b" stroke-width="29"/><path d="M21 27q0-6 6-6" stroke="#fff" stroke-width="4" opacity=".8"/></g>${face ? eyes(40, 60, 48) : ""}</svg>`
  : `<svg viewBox="0 0 100 100"><g fill="none" stroke-linecap="round"><circle cx="50" cy="50" r="28.5" stroke="#210b45" stroke-width="35"/><circle cx="50" cy="50" r="28.5" stroke="#3d5afe" stroke-width="26"/><path d="M14.5 43q2-9 8-15" stroke="#fff" stroke-width="4" opacity=".8"/></g>${face ? eyes(39, 61, 24) : ""}</svg>`;

/* ================= page colour ================= */
const PAGE = { mint: ["#1fcfa8", "#210b45"], 0: ["#ff4f8b", "#210b45"], 1: ["#3d5afe", "#ffffff"], 2: ["#c48bff", "#210b45"], 3: ["#ff9a3d", "#210b45"] };
let pageNow = "mint";
function flood(key, from) {
  if (key === pageNow) return;
  pageNow = key;
  const [bg, on] = PAGE[key], r = from && from.getBoundingClientRect();
  const x = r ? r.left + r.width / 2 : innerWidth / 2, y = r ? r.top + r.height / 2 : innerHeight / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const d = document.createElement("div"); d.className = "flood"; d.style.background = bg; document.body.append(d);
  document.body.style.setProperty("--on", on);
  const done = () => { if (pageNow === key) document.body.style.background = bg; d.remove(); };
  d.animate(calm.matches ? [{ opacity: 0 }, { opacity: 1 }]
    : [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${reach}px at ${x}px ${y}px)` }],
    { duration: calm.matches ? 200 : 600, delay: from && !calm.matches ? 260 : 0, easing: EASE_IN_OUT, fill: "both" }).finished.then(done, done);
}

function celebrate(side, pieces) { // pieces: the winning ones, in line order
  if (calm.matches) return;
  pieces.forEach((e, i) => {
    e.firstChild.animate([{ transform: "none" }, { transform: "translateY(-34%) rotate(10deg)" }, { transform: "none" }],
      { duration: 460, iterations: 3, delay: 440 + i * 90, easing: "ease-in-out" });
  });
  setTimeout(() => {
    for (let i = 0; i < 48; i++) {
      const r = pieces[i % pieces.length].getBoundingClientRect(), b = document.createElement("div");
      b.className = "bit"; b.innerHTML = GAME.piece(i % 4 ? side : (side + 1) % MAX, false); document.body.append(b);
      const x = r.left + r.width / 2 - 15, y = r.top + r.height / 2 - 15, a = Math.random() * 6.28, v = 120 + Math.random() * 320;
      const px = x + Math.cos(a) * v, py = y + Math.sin(a) * v * .8 - 120, spin = Math.random() * 720 - 360;
      b.animate([
        { transform: `translate(${x}px,${y}px) scale(.5)`, opacity: 1, easing: EASE_OUT },
        { transform: `translate(${px}px,${py}px) rotate(${spin / 2}deg) scale(${.6 + Math.random() * .8})`, opacity: 1, offset: .4, easing: "cubic-bezier(.5,0,.9,.6)" },
        { transform: `translate(${px + Math.cos(a) * 60}px,${py + innerHeight * .7}px) rotate(${spin}deg) scale(.6)`, opacity: 0 }
      ], { duration: 1700 + Math.random() * 700 }).finished.then(() => b.remove());
    }
  }, 460);
}

/* ================= game screen ================= */
let mode = null;      // "local" | "host" | "guest"
let state = null, drawn = null;
const view = GAME.mount($("stage")), demo = GAME.mountDemo($("demo"));
const panels = [...document.querySelectorAll(".player")];

const COLOURS = ["Pink", "Blue", "Purple", "Orange"];
const me = () => mode === "local" ? state.turn : mode === "host" ? 0 : net.seat;
const online = () => mode !== "local";
const nameOf = i => state.names[i] || COLOURS[i];
const away = () => mode === "host" ? net.guests.flatMap((g, i) => g.up ? [] : [i + 1]) : net.away; // seats that lost their connection
const linked = () => !online() || (mode === "host" || net.up) && !away().length;

function show(screen) {
  for (const v of ["home", "lobby", "game"]) $(v).hidden = v !== screen;
  if (screen !== "game") { flood("mint"); drawn = null; }
  demo.run(screen === "home");
}

function render() {
  if (!state) return;
  if ($("game").hidden) show("game");
  const side = me(), s = GAME.viewFor ? GAME.viewFor(state, side) : state, live = linked(), ended = over(s);
  const myGo = live && !ended && s.turn === side, turnName = nameOf(s.turn);
  view.draw(s, { side, myGo, linked: live, animate: !!drawn });

  $("headline").textContent = view.headline && view.headline(s, side) || (s.draw ? "It’s a draw"
    : s.winner !== null ? (online() && s.winner === side ? "You win!" : `${nameOf(s.winner)} wins!`)
    : online() && s.turn === side ? "Your turn" : `${turnName}’s turn`);
  $("hint").textContent = ended ? `${nameOf(GAME.starter ? GAME.starter(s) : s.round % 2)} starts the next round.`
    : !live ? "The game is paused." : view.hint(s, { side, myGo, other: turnName });

  panels.forEach((p, i) => {
    p.hidden = i >= s.names.length; if (p.hidden) return;
    p.classList.toggle("on", s.draw || (s.winner !== null ? s.winner === i : s.turn === i));
    p.querySelector(".name").textContent = online() && i === side ? "You" : nameOf(i);
    const sc = p.querySelector(".score");
    if (sc.textContent !== String(s.score[i])) {
      sc.textContent = s.score[i];
      if (s.score[i] && !calm.matches) sc.animate([{ transform: "scale(1.7) rotate(-10deg)" }, { transform: "none" }], { duration: 500, easing: EASE_OUT });
    }
  });

  flood(s.draw ? "mint" : s.winner !== null ? s.winner : s.turn, drawn && view.lastPiece(s) || null);
  if (drawn && drawn.winner === null && s.winner !== null) celebrate(s.winner, view.winners(s));
  drawn = s;

  const gone = away(), names = gone.map(nameOf).join(" and "), other = nameOf(1 - side);
  const asked = online() && s.ask === 1 - side, asking = online() && s.ask === side;
  const note = !live ? (mode === "guest" && !net.up ? "Connection lost. Reconnecting…" : `${names} disconnected. Waiting for them to come back.`)
    : asked ? `${other} wants to ${s.ending ? "end the game" : "restart this round"}.` : asking ? `Asked ${other} to ${s.ending ? "end the game" : "restart"}.` : online() && (net.mixed || net.guests.some(g => g.mixed)) ? OLD : "";
  $("note").textContent = note; $("note").hidden = !note;
  $("next").hidden = !ended || !live;
  $("accept").hidden = $("decline").hidden = !(asked && live);
  $("accept").textContent = s.ending ? "End game" : "Restart round";
  $("restart").hidden = ended || !live || asked || asking || !GAME.started(s);
  $("end").hidden = !GAME.canEnd || $("restart").hidden;
  $("without").hidden = !(mode === "host" && GAME.without && gone.length && s.names.length - gone.length >= 2);
  $("without").textContent = `Deal again without ${names}`;

  clearTimeout(autoTimer);
  const auto = mode === "host" && live && !ended && GAME.auto && GAME.auto(s);
  if (auto) autoTimer = setTimeout(() => { if (mode === "host" && state && linked()) update(act(state, state.turn, auto.action)); }, auto.ms);
}
let autoTimer = 0;

/* The host's copy of the game changed: tell everyone and redraw. */
function update(next) { if (next) state = next; share(); render(); }

function doAct(a) {
  if (!state || !linked()) return;
  if (mode === "guest" && GAME.viewFor) return send({ t: "act", a }); // only the host can see enough to work out the result
  const next = act(state, me(), a);
  if (!next) return;
  if (mode === "host") return update(next);
  state = next;
  if (mode === "guest") send({ t: "act", a });
  render();
}

$("next").onclick = () => doAct({ do: "next" });
$("restart").onclick = () => { if (mode === "local") { state = freshLike(state, state.round); render(); } else doAct({ do: "restart" }); };
$("end").onclick = () => {
  if (mode !== "local") return doAct({ do: "end" });
  state = act(act(state, 0, { do: "end" }), 1, { do: "end" }); render(); // sitting together, so no need to ask
};
$("accept").onclick = () => doAct({ do: state.ending ? "end" : "restart" });
$("decline").onclick = () => doAct({ do: "decline" });
$("without").onclick = () => {
  const gone = away(); if (!state || !gone.length) return;
  net.guests = net.guests.filter(g => g.up);
  update(GAME.without(state, gone));
};
$("leave").onclick = $("cancel").onclick = () => goHome();

/* ================= online play =================
   The host's browser keeps the official game. The guest sends actions; the host checks them and sends back the result. */
/* guests: the host's list of { id, person, name, conn, up, seen }, in seat order from seat 1.
   The rest is the guest's side: its one connection, its seat and who else is away. */
const net = { peer: null, code: "", gen: 0, guests: [], conn: null, up: false, everUp: false, seen: 0, since: 0, seat: 1, away: [], mixed: false };
const ROOM = "tic-tac-move-3x3-";
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ";
const cleanCode = c => String(c || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5);
const cleanName = n => String(n || "").replace(/\s+/g, " ").trim().slice(0, 14);
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), n => LETTERS[n % LETTERS.length]).join("");
const tell = (c, m) => { if (c && c.open) c.send(m); };
const send = m => { if (mode === "host") net.guests.forEach(g => tell(g.conn, m)); else tell(net.conn, m); };
const save = () => store.set("sessionStorage", "ttm-room", mode === "host" || mode === "guest"
  ? { mode, code: net.code, kind: GAME.id, state, seat: net.seat, guests: net.guests.map(g => ({ id: g.id, person: g.person, name: g.name })) } : null);
/* Each guest gets the game as they may see it, or the waiting room if it hasn't started. */
const share = () => {
  net.guests.forEach((g, i) => tell(g.conn, state
    ? { t: "state", s: GAME.viewFor ? GAME.viewFor(state, i + 1) : state, seat: i + 1, away: away(), v: VERSION }
    : { t: "wait", kind: GAME.id, names: waiting(), seat: i + 1 }));
  save();
};
const waiting = () => [myName(), ...net.guests.map(g => g.name)];

function hangUp() {
  net.gen++; net.up = false; net.everUp = false; net.mixed = false; net.away = []; clearTimeout(autoTimer);
  if (net.peer) net.peer.destroy();
  net.peer = net.conn = null;
  net.guests = state ? net.guests.map(g => ({ ...g, up: false, conn: null })) : []; // in the waiting room, everyone says hello again
}
function goHome(message) {
  send({ t: "bye" });
  const old = net.peer; net.peer = null; hangUp();
  if (old) setTimeout(() => old.destroy(), 400); // give the goodbye time to leave
  mode = null; state = null; net.guests = []; save();
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  setInvite();
  $("error").textContent = message || ""; $("error").hidden = !message;
  show("home");
}
const NO_SERVICE = "Can’t reach the connection service. Check your internet and try again, or play on this screen.";

function host(code, resuming) {
  hangUp(); const gen = net.gen, live = () => gen === net.gen;
  mode = "host"; net.code = code;
  if (state) render(); else lobby("Opening your room…", true);
  const p = net.peer = new Peer(ROOM + code, PEER_OPTIONS);
  let opened = false;
  p.on("open", () => { if (!live()) return; opened = true; save(); if (!state) hostLobby(); });
  p.on("connection", c => {
    c.on("data", m => {
      if (!live() || !m) return;
      if (m.t === "hello") return welcome(c, String(m.id).slice(0, 40), String(m.person || m.id).slice(0, 40), cleanName(m.name), m.v !== VERSION);
      const seat = net.guests.findIndex(g => g.conn === c), g = net.guests[seat];
      if (!g) return;
      g.seen = Date.now();
      if (m.t === "act" && state) update(linked() ? act(state, seat + 1, m.a) : null);
      if (m.t === "bye") lose(g);
    });
    c.on("close", () => { const g = net.guests.find(g => g.conn === c); if (live() && g) lose(g); });
  });
  keepListed(p, live, () => opened, () => host(code, true));
  p.on("error", e => {
    if (!live()) return;
    if (e.type === "unavailable-id") return resuming ? later(live, 3000, () => host(code, true)) : host(newCode());
    if (!opened && !resuming && e.type !== "peer-unavailable") goHome(NO_SERVICE);
  });
}

/* Someone's browser says hello: a player coming back, or a new one. */
function welcome(c, id, person, name, mixed) {
  const { guests } = net;
  // The same tab, or the same browser in a new tab when the old one has gone.
  let g = guests.find(g => g.id === id) || guests.find(g => !g.up && g.person === person);
  if (!g && !state && guests.length < MAX - 1) guests.push(g = {});
  if (!g && MAX === 2 && guests[0] && !guests[0].up) { g = guests[0]; state = null; } // a new opponent takes the empty place
  if (!g) { tell(c, { t: "full", started: !!state && MAX > 2 }); setTimeout(() => c.close(), 500); return; }
  const old = g.conn; Object.assign(g, { id, person, name, mixed, conn: c, up: true, seen: Date.now() });
  if (old && old !== c) old.close();
  if (state) state = { ...state, names: waiting() };
  else if (MAX === 2) state = newRound(waiting());
  share(); state ? render() : hostLobby();
}
function lose(g) {
  const c = g.conn; g.up = false; g.conn = null; if (c) c.close();
  if (!state) net.guests = net.guests.filter(o => o !== g);
  share(); state ? render() : hostLobby();
}

function join(code, resuming) {
  hangUp(); const gen = net.gen, live = () => gen === net.gen;
  mode = "guest"; net.code = code; net.everUp = !!resuming;
  history.replaceState(null, "", "#" + code);
  if (state) render(); else lobby("Joining the room…", true);
  const p = net.peer = new Peer(PEER_OPTIONS);
  let opened = false;
  const call = () => {
    if (!live() || p.destroyed || p.disconnected) return;
    if (net.conn) { const old = net.conn; net.conn = null; old.close(); }
    const c = net.conn = p.connect(ROOM + code, { reliable: true });
    net.since = Date.now();
    c.on("open", () => { if (live() && c === net.conn) c.send({ t: "hello", name: myName(), id: myId("sessionStorage"), person: myId("localStorage"), v: VERSION }); });
    c.on("data", m => {
      if (!live() || c !== net.conn || !m) return;
      net.seen = Date.now();
      if (m.t === "full") goHome(m.started ? `The game in room ${code} has already started.` : `Room ${code} already has ${["two", "three", "four"][MAX - 2]} players.`);
      if (m.t === "bye") goHome("The other player closed the room.");
      if (m.t === "state" && m.s && m.s.kind !== GAME.id) return changeGame(m.s.kind, code);
      if (m.t === "wait" && m.kind !== GAME.id) return changeGame(m.kind, code);
      if (m.t === "state" && validState(m.s)) {
        net.up = net.everUp = true; net.mixed = m.v !== VERSION; state = m.s;
        net.seat = int(m.seat, 1, state.names.length - 1) ? m.seat : 1;
        net.away = Array.isArray(m.away) ? m.away.filter(i => int(i, 0, state.names.length - 1)) : [];
        save(); render();
      }
      if (m.t === "wait" && Array.isArray(m.names)) {
        net.up = net.everUp = true; state = null; save();
        lobby("You’re in!"); showWho(m.names.slice(0, MAX).map(cleanName), m.seat);
        $("link").textContent = `Waiting for ${cleanName(m.names[0]) || COLOURS[0]} to start the game.`; $("copy").hidden = $("qr").hidden = true;
      }
    });
    c.on("close", () => { if (live() && c === net.conn) drop(); });
  };
  net.call = call;
  p.on("open", () => { if (!live()) return; const first = !opened; opened = true; if (first || !net.up) call(); });
  keepListed(p, live, () => opened, () => join(code, true));
  p.on("error", e => {
    if (!live()) return;
    if (e.type === "peer-unavailable") return net.everUp ? later(live, 3000, () => net.up || call()) : goHome(`There’s no open room called ${code}. Check the code, or ask for a new link.`);
    if (!opened && !resuming) goHome(NO_SERVICE);
  });
}

/* The room is playing another game: go to that game's page, which picks up the saved room and joins it. */
function changeGame(kind, code) {
  const game = GAMES.find(g => g.id === kind);
  if (!game) return goHome("This page doesn’t know that game. Refresh it and try again.");
  hangUp();
  store.set("sessionStorage", "ttm-room", { mode: "guest", code, kind, moved: true });
  location.href = game.page + "#" + code;
}

/* Phones drop the lookup service when you switch apps to paste the link, so keep re-registering. */
function keepListed(p, live, opened, rebuild) {
  p.on("disconnected", () => later(live, 2000, () => { if (p.destroyed) rebuild(); else if (p.disconnected) p.reconnect(); }));
  p.on("close", () => { if (live()) later(live, 3000, rebuild); });
}
const later = (live, ms, fn) => setTimeout(() => { if (live()) fn(); }, ms);
/* The guest lost the host. */
function drop() {
  net.up = false; const c = net.conn; net.conn = null; if (c) c.close();
  if (state) render(); else lobby("Reconnecting…", true);
  const g = net.gen; later(() => g === net.gen, 1500, () => net.up || net.call());
}
setInterval(() => {
  if (!online() || !net.peer) return;
  if (mode === "host") { send({ t: "ping" }); net.guests.filter(g => g.up && Date.now() - g.seen > 15000).forEach(lose); }
  else if (net.up) { send({ t: "ping" }); if (Date.now() - net.seen > 15000) drop(); }
  else if (net.conn && Date.now() - net.since > 15000) {
    if (net.everUp) net.call();
    else goHome("Found the room but couldn’t connect to it. A VPN or office firewall may be blocking it, so try another network.");
  }
}, 3000);
addEventListener("pagehide", () => { if (net.peer) net.peer.destroy(); });
addEventListener("pageshow", e => { if (e.persisted) location.reload(); });

const myName = () => cleanName($("nick").value);
/* sessionStorage gives an id for this tab, localStorage one for this browser. */
function myId(area) {
  let id = store.get(area, "ttm-id");
  if (!id) store.set(area, "ttm-id", id = (myId[area] ||= Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(36)).join("")));
  return id;
}

/* ================= lobby and home ================= */
const inviteLink = () => location.href.split("#")[0] + "#" + net.code;
function lobby(title, busy) {
  $("lobbyTitle").textContent = title;
  $("code").replaceChildren(...[...net.code].map(l => Object.assign(document.createElement("span"), { textContent: l })));
  $("link").textContent = busy ? "" : location.protocol === "file:" ? "They can join with this code. The invite link works once the page is online." : inviteLink();
  $("copy").hidden = !!busy; $("copy").textContent = "Copy invite link";
  $("start").hidden = $("who").hidden = true;
  drawQr(busy || location.protocol === "file:" ? "" : inviteLink());
  show("lobby");
}
/* The invite link as a QR code, drawn here so the link isn't sent anywhere. */
function drawQr(link) {
  $("qr").hidden = !link || typeof qrcode === "undefined"; if ($("qr").hidden) return;
  const q = qrcode(0, "M"); q.addData(link); q.make();
  const n = q.getModuleCount(); let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`; // 4 squares of white all round, which scanners need
  $("qr").firstChild.innerHTML = `<svg viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges"><path d="${d}"/></svg>`;
}
function hostLobby() {
  lobby(MAX > 2 ? "Send this to your friends" : "Send this to your co-worker");
  if (MAX === 2) return;
  const n = net.guests.length + 1;
  showWho(waiting(), 0);
  $("start").hidden = n < 2; $("start").textContent = `Start with ${n} players`;
}
/* The waiting room's list of players, with the places still open. */
function showWho(names, mySeat) {
  if (typeof sound !== "undefined" && names.length > $("who").querySelectorAll(".in").length && names.length > 1) sound("join");
  $("who").hidden = false;
  $("who").replaceChildren(...Array.from({ length: MAX }, (_, i) => {
    const li = document.createElement("li"); li.className = i < names.length ? "in" : "";
    li.style.setProperty("--seat", PAGE[i][0]);
    li.textContent = i < names.length ? (names[i] || COLOURS[i]) + (i === mySeat ? " (you)" : "") : "Open";
    return li;
  }));
}
$("start").onclick = () => { if (mode === "host" && !state && net.guests.length) update(newRound(waiting())); };
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText(inviteLink()); $("copy").textContent = "Invite link copied"; }
  catch { getSelection().selectAllChildren($("link")); $("copy").textContent = "Press Ctrl+C to copy"; }
};

let invited = "";
function setInvite() {
  invited = cleanCode(location.hash.slice(1)); if (invited.length !== 5) invited = "";
  $("joinInvite").hidden = !invited; $("joinInvite").textContent = `Join room ${invited}`;
  for (const id of ["bar", "create", "joinForm", "local"]) $(id).hidden = !!invited;
  if (GAME.onlineOnly) $("local").hidden = true;
  $("other").hidden = !invited;
  $("home").classList.toggle("invited", !!invited);
}
$("other").onclick = () => goHome();
const begin = () => { $("error").hidden = true; store.set("localStorage", "ttm-name", myName()); state = null; net.guests = []; };
$("create").onclick = () => { begin(); host(newCode()); };
$("joinInvite").onclick = () => { begin(); join(invited); };
$("joinForm").onsubmit = e => {
  e.preventDefault(); const c = cleanCode($("codeIn").value);
  if (c.length !== 5) { $("error").textContent = "Room codes are five letters, like KTPWM."; $("error").hidden = false; return; }
  begin(); join(c);
};
$("local").onclick = () => { begin(); mode = "local"; state = newRound([myName(), ""]); render(); };
addEventListener("hashchange", () => { if (!mode) setInvite(); });

/* ================= start ================= */
$("nick").value = cleanName(store.get("localStorage", "ttm-name"));
$("nick").oninput = () => store.set("localStorage", "ttm-name", myName()); // keep it when changing games
setInvite();
const saved = store.get("sessionStorage", "ttm-room");
if (saved && saved.code && saved.kind === GAME.id && (!invited || invited === saved.code)) { // refreshed mid-game, or sent here from another game's page
  if (validState(saved.state)) state = GAME.restore ? GAME.restore(saved.state) : saved.state;
  if (Array.isArray(saved.guests)) net.guests = state ? saved.guests.map(g => ({ ...g, up: false, conn: null })) : [];
  if (int(saved.seat, 1, MAX - 1)) net.seat = saved.seat;
  saved.mode === "host" ? host(saved.code, true) : join(saved.code, !saved.moved);
} else show("home");
