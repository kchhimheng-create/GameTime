"use strict";
/* ================= Card Pairs: match your last card =================
   A card is a number: card % 13 is its rank (0 = ace), card / 13 its suit.
   hands, pairs    one list per player
   deck            face down, the top card last; other players' browsers only get how many are left
   pile            cards nobody matched; the last one is on offer to the player whose turn it is
   phase           "pairs" (everyone drops their pairs), "play" or "reveal" (one card each, face up)
   step            in "play": "drop" a card, "respond" to the card on offer, or decide about the "drawn" one
   log             this round's history since the last reshuffle, oldest first: { seat, what, cards }, only ever cards everyone has seen
   A card shown as -1 is one this player may not see. */
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"], SUITS = ["spades", "hearts", "diamonds", "clubs"];
const HIDDEN = -1;
const rankOf = c => c % 13, suitOf = c => c / 13 | 0;
const matching = (hand, card) => hand.find(c => rankOf(c) === rankOf(card));
const cardName = c => c < 0 ? "a card" : `${["ace", , , , , , , , , , "jack", "queen", "king"][rankOf(c)] || RANKS[rankOf(c)]} of ${SUITS[suitOf(c)]}`;
const topOf = s => s.pile.length ? s.pile[s.pile.length - 1] : null;

const DID = { pairs: "dropped", match: "matched", drop: "dropped", reveal: "drew", shuffle: "" }; // what the history can say

function shuffle(cards) {
  const a = cards.slice(), big = 2 ** 32;
  for (let i = a.length - 1; i > 0; i--) {
    let n; do n = crypto.getRandomValues(new Uint32Array(1))[0]; while (n >= big - big % (i + 1)); // keeps every order equally likely
    const j = n % (i + 1); [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/* Splits a hand into its pairs and the cards left over. */
function sortOut(hand) {
  const single = new Map(), pairs = [];
  for (const c of hand) { const r = rankOf(c); if (single.has(r)) { pairs.push([single.get(r), c]); single.delete(r); } else single.set(r, c); }
  return { pairs, rest: hand.filter(c => single.get(rankOf(c)) === c) };
}
const hasPairs = hand => !hand.includes(HIDDEN) && sortOut(hand).pairs.length > 0;
const replaced = (list, i, v) => list.map((x, k) => k === i ? v : x);

function deal(count, dealer) {
  const deck = shuffle(Array.from({ length: 52 }, (_, i) => i));
  const hands = Array.from({ length: count }, (_, i) => deck.splice(0, i === dealer ? 8 : 7));
  return { dealer, turn: dealer, hands, deck, pile: [], pairs: hands.map(() => []), drawn: null, event: null, log: [], step: "drop", phase: hands.some(hasPairs) ? "pairs" : "play" };
}
/* Adds to the history. Games saved before there was one have no log. */
const LOG_MAX = 500, noted = (s, seat, what, cards = []) => ({ ...s, log: [...(s.log || []), { seat, what, cards }].slice(-LOG_MAX) });
const reshuffled = (s, seat) => noted({ ...s, log: [] }, seat, "shuffle"); // the dropped cards are back in the deck, so the history starts again
function win(s, side, line) {
  return { ...s, winner: side, line, score: replaced(s.score, side, s.score[side] + 1) };
}
/* side puts down a pair made from a hand card and the card on offer or drawn. */
function pairOff(s, side, own, card) {
  const n = { ...noted(s, side, "match", [card, own]), hands: replaced(s.hands, side, s.hands[side].filter(c => c !== own)), pairs: replaced(s.pairs, side, [...s.pairs[side], [card, own]]), step: "drop", event: { seat: side, what: "match", card } };
  return n.hands[side].length ? n : win(n, side, [card, own]);
}
/* Takes the top card; an empty deck is refilled from the pile, but not with the card on offer. */
function take(s) {
  let { deck, pile } = s; const shuffled = !deck.length;
  if (!deck.length) { deck = shuffle(pile.slice(0, -1)); pile = pile.slice(-1); }
  return deck.length ? { card: deck[deck.length - 1], deck: deck.slice(0, -1), pile, shuffled } : null;
}
/* Everyone shows one card: does the top of the pile, from this player, match any of them? */
function check(s, from) {
  const card = topOf(s), n = s.hands.length;
  for (let k = 0; k < n; k++) { // anticlockwise, closest first
    const seat = (from - k + n) % n, own = matching(s.hands[seat], card);
    if (own !== undefined) return pairOff({ ...s, pile: s.pile.slice(0, -1) }, seat, own, card);
  }
  return s.hands.some(([c]) => matching([...s.deck, ...s.pile], c) !== undefined) ? s : { ...s, draw: true };
}

/* Which sounds go with the change from one state to the next, for the player in seat side. */
const HEARD = { pairs: "pair", match: "match", drop: "drop", reveal: "flip", shuffle: "shuffle" };
function cues(before, s, side) {
  const log = s.log || [], old = before ? (before.log || []).length : 0;
  if (!before && (log.length || over(s))) return []; // back after a refresh
  const dealt = !before || before.round !== s.round || before.names.length !== s.names.length || !log.length && old > 0;
  const list = dealt ? ["deal"] : log.slice(log.length < old ? 0 : old).slice(-3).map(e => HEARD[e.what]);
  if (dealt || !over(before)) {
    if (!dealt && s.drawn !== null && before.drawn === null) list.push("draw");
    if (over(s)) list.push(s.draw ? "tie" : s.winner === side ? "win" : "lose");
    else if (s.phase === "play" && s.turn === side && (dealt || before.turn !== side || before.phase !== "play")) list.push("turn");
  }
  return list;
}

const GAME = {
  id: "pairs", title: "Card Pairs", max: 4, onlineOnly: true,
  lead: "Drop your pairs, then match the card the player before you dropped. No match? Draw one and drop one. Match your last card to win.",
  km: "ទម្លាក់បៀជាគូ លេខ ឬអក្សរដូចគ្នា។ បើមិនត្រូវគូ ហូតមួយសន្លឹក រួចទម្លាក់មួយ។ អ្នកណាអស់បៀពីដៃមុនគេ គឺឈ្នះ!",
  piece: side => suitSvg(side, ["#ff4f8b", "#3d5afe", "#c48bff", "#ff9a3d"][side], false),
  empty: (names, before) => deal(names.length, before ? GAME.starter(before) : 0),
  starter: s => s.winner === null ? s.dealer : s.winner,
  started: () => false, // no restarting a round of cards

  act(s, side, a) {
    if (!int(side, 0, s.hands.length - 1)) return null;
    const hand = s.hands[side];
    if (s.phase === "pairs") {
      if (a.do !== "pairs" || !hasPairs(hand)) return null;
      const { pairs, rest } = sortOut(hand);
      const n = { ...noted(s, side, "pairs", pairs.flat()), hands: replaced(s.hands, side, rest), pairs: replaced(s.pairs, side, pairs), event: { seat: side, what: "pairs", card: null } };
      if (!rest.length) return win(n, side, pairs[pairs.length - 1]); // only the dealer can hold four pairs
      return n.hands.some(hasPairs) ? n : { ...n, phase: "play" };
    }
    if (s.turn !== side) return null;
    const next = (side + 1) % s.hands.length;
    if (s.phase === "reveal") {
      const got = a.do === "draw" && take(s);
      return got ? check({ ...noted(got.shuffled ? reshuffled(s, side) : s, side, "reveal", [got.card]), deck: got.deck, pile: [...got.pile, got.card], turn: next, event: { seat: side, what: "reveal", card: got.card } }, side) : null;
    }
    const offer = s.step === "respond" ? topOf(s) : s.step === "drawn" ? s.drawn : null;
    const own = offer === null ? undefined : matching(hand, offer);
    if (a.do === "match") {
      if (own === undefined || a.card !== own && a.card !== offer) return null;
      return pairOff(s.step === "drawn" ? { ...s, drawn: null } : { ...s, pile: s.pile.slice(0, -1) }, side, own, offer);
    }
    if (own !== undefined) return null; // a match must be taken
    if (a.do === "draw" && s.step === "respond") {
      const got = take(s);
      return got ? { ...(got.shuffled ? reshuffled(s, side) : s), deck: got.deck, pile: got.pile, drawn: got.card, step: "drawn", event: { seat: side, what: "draw", card: null } } : { ...s, draw: true };
    }
    if (a.do !== "drop" || s.step === "respond") return null;
    const holding = s.step === "drawn" ? [...hand, s.drawn] : hand;
    if (!holding.includes(a.card)) return null;
    const n = { ...noted(s, side, "drop", [a.card]), hands: replaced(s.hands, side, holding.filter(c => c !== a.card)), pile: [...s.pile, a.card], drawn: null, step: "respond", turn: next, event: { seat: side, what: "drop", card: a.card } };
    return n.hands.every(h => h.length === 1) ? check({ ...n, phase: "reveal" }, side) : n;
  },

  viewFor(s, seat) {
    const open = s.phase === "reveal" || over(s);
    return { ...s, deck: Array.isArray(s.deck) ? s.deck.length : s.deck, hands: s.hands.map((h, i) => i === seat || open ? h : h.map(() => HIDDEN)), drawn: s.drawn === null || s.turn === seat ? s.drawn : HIDDEN };
  },
  without(s, seats) {
    const stay = (_, i) => !seats.includes(i), names = s.names.filter(stay);
    const dealer = Math.max(0, s.names.map((_, i) => i).filter(stay).indexOf(GAME.starter(s)));
    return { ...newRound(names, s.score.filter(stay), s.round + (over(s) ? 1 : 0)), ...deal(names.length, dealer) };
  },
  auto: s => s.phase === "reveal" ? { action: { do: "draw" }, ms: 1600 } : null,

  validBoard(s) {
    const n = s.names.length, list = (v, ok) => Array.isArray(v) && v.length <= 52 && v.every(ok);
    const known = c => int(c, 0, 51), any = c => int(c, HIDDEN, 51), couple = p => list(p, known) && p.length === 2;
    return ["pairs", "play", "reveal"].includes(s.phase) && ["drop", "respond", "drawn"].includes(s.step) && int(s.dealer, 0, n - 1)
      && list(s.hands, h => list(h, any)) && s.hands.length === n && list(s.pairs, p => list(p, couple)) && s.pairs.length === n
      && (int(s.deck, 0, 52) || list(s.deck, known)) && list(s.pile, known) && (s.drawn === null || any(s.drawn)) && (over(s) || (s.step === "drawn") === (s.drawn !== null))
      && (s.line === null || couple(s.line))
      && (s.log === undefined || Array.isArray(s.log) && s.log.length <= LOG_MAX && s.log.every(e => e && int(e.seat, 0, n - 1) && Object.hasOwn(DID, e.what) && list(e.cards, known)))
      && (s.event === null || !!s.event && int(s.event.seat, 0, n - 1) && ["pairs", "match", "draw", "drop", "reveal"].includes(s.event.what) && (s.event.card === null || known(s.event.card)));
  },

  mount: root => mountTable(root),
  mountDemo: root => mountCardDemo(root)
};

/* ================= cards on screen ================= */
const INK = "#210b45", RED = "#ff4f8b";
function suitSvg(suit, fill, face = true) {
  const d = [
    `<path d="M50 8C60 27 88 41 88 61A19 19 0 0 1 57 73L63 92H37L43 73A19 19 0 0 1 12 61C12 41 40 27 50 8Z"/>`,
    `<path d="M50 90 15 54A21 21 0 0 1 50 27 21 21 0 0 1 85 54Z"/>`,
    `<path d="M50 6 86 50 50 94 14 50Z"/>`,
    `<path d="M50 9A20 20 0 0 1 67 39 20 20 0 1 1 58 72L63 92H37L42 72A20 20 0 1 1 33 39 20 20 0 0 1 50 9Z"/>`][suit];
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="${fill}" stroke="${INK}" stroke-width="6" stroke-linejoin="round">${d}</g>${face ? eyes(39, 61, 54) : ""}</svg>`;
}
function dress(el, c) { // turns an element into card c, or a card's back
  el.classList.add("card"); el.classList.toggle("back", c < 0); el.classList.toggle("red", c >= 0 && (suitOf(c) === 1 || suitOf(c) === 2));
  el.innerHTML = `<span class="lift">${c < 0 ? "" : `<b>${RANKS[rankOf(c)]}</b>${suitSvg(suitOf(c), suitOf(c) % 3 ? RED : "#7a5cc0")}`}</span>`;
  return el;
}
const cardEl = (c, tag = "span") => { const e = dress(document.createElement(tag), c); if (tag === "button") e.setAttribute("aria-label", cardName(c)); return e; };
const popIn = (e, from) => calm.matches || e.firstChild.animate([{ transform: from, opacity: 0 }, { transform: "scale(1.06)", opacity: 1, offset: .7 }, { transform: "none" }], { duration: 340, easing: "ease-out" });

function mountTable(root) {
  root.querySelectorAll(".player").forEach(p => p.insertAdjacentHTML("beforeend", `<div class="minis"></div><small></small>`));
  root.insertAdjacentHTML("beforeend", `<div class="table">
      <div class="spot"><button class="card back deck"><span class="lift"></span></button><small></small></div>
      <div class="spot offer"><div class="cards"></div><small></small></div>
      <div class="spot drawn"><div class="cards"></div><small></small></div>
    </div>
    <div class="mine"><div class="hand" role="group" aria-label="Your cards"></div><button class="btn main go"></button></div>
    <details class="history"><summary>Card history</summary><ol tabindex="0" aria-label="Cards put down this round, newest first"></ol></details>
    <button class="mute" aria-label="Sound"></button>`);
  const q = s => root.querySelector(s), panels = [...root.querySelectorAll(".player")];
  const deck = q(".deck"), deckNote = q(".deck + small"), offer = q(".offer"), drawn = q(".drawn"), hand = q(".hand"), go = q(".go"), history = q(".history");
  history.open = innerWidth >= 700;
  const mute = q(".mute"), showMute = () => {
    mute.setAttribute("aria-pressed", sound.isOn());
    mute.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path fill="currentColor" d="M4 9.5v5h3.5L12 18.500V5.500L7.5 9.500Z"/><path d="${sound.isOn() ? "M15.5 9a4.5 4.5 0 0 1 0 6M18.3 6.500a8 8 0 0 1 0 11" : "M16 9.500l5 5M21 9.500l-5 5"}"/></svg>`;
  };
  mute.onclick = () => { sound.toggle(); showMute(); }; showMute();
  /* Where the others sit, seen from this player's chair. Play goes clockwise, so the next player is on the left. */
  const PLACES = { 2: ["me", "top"], 3: ["me", "upleft", "upright"], 4: ["me", "left", "top", "right"] };
  const FROM = { me: "0, 130%", top: "0, -130%", left: "-170%, -50%", right: "170%, -50%", upleft: "-150%, -100%", upright: "150%, -100%" }; // cards fly in from their player
  const placeOf = (s, seat, side) => PLACES[s.names.length][(seat - side + s.names.length) % s.names.length];
  let now = null, can = {}, own = new Map(), shownOffer = "", shownDrawn = null, shownLog = "";

  /* What this player can do right now: match (a card), draw, drop, or put down pairs. */
  function choices(s, side, live) {
    if (!live || over(s)) return {};
    if (s.phase === "pairs") return { pairs: hasPairs(s.hands[side]) };
    if (s.turn !== side || s.phase === "reveal") return {};
    if (s.step === "drop") return { drop: true };
    const match = matching(s.hands[side], s.step === "drawn" ? s.drawn : topOf(s));
    return match !== undefined ? { match } : s.step === "respond" ? { draw: true } : { drop: true };
  }
  const tap = c => { if (can.match !== undefined) { if (rankOf(c) === rankOf(can.match)) doAct({ do: "match", card: can.match }); } else if (can.drop) doAct({ do: "drop", card: c }); };
  const draw = () => can.draw && doAct({ do: "draw" });
  deck.onclick = draw;
  go.onclick = () => can.pairs ? doAct({ do: "pairs" }) : can.match !== undefined ? tap(can.match) : can.draw ? draw() : now.drawn !== null && tap(now.drawn);

  function place(box, list, animate, from) {
    const holder = box.querySelector(".cards"); holder.replaceChildren(...list.map(c => {
      const e = cardEl(c, c >= 0 ? "button" : "span"); e.onclick = () => tap(c); return e;
    }));
    if (animate) [...holder.children].forEach(e => popIn(e, from));
  }

  /* Every card put down this round, newest first. */
  function tellHistory(s, side) {
    const log = s.log || [], key = JSON.stringify([log, s.names, side]); if (key === shownLog) return;
    shownLog = key;
    history.lastChild.replaceChildren(...log.map(({ seat, what, cards }) => {
      const li = document.createElement("li"), who = document.createElement("span"), row = document.createElement("span");
      if (what === "shuffle") { li.textContent = "The deck ran out. The dropped cards were shuffled and the history starts again."; return li; }
      li.style.setProperty("--seat", PAGE[seat][0]);
      who.textContent = `${seat === side ? "You" : nameOf(seat)} ${DID[what]}`;
      row.className = "minis"; row.setAttribute("role", "img"); row.setAttribute("aria-label", cards.map(cardName).join(", ")); row.append(...cards.map(c => cardEl(c)));
      li.className = "did"; li.append(who, row); return li;
    }).reverse());
  }

  return {
    draw(s, { side, linked, animate }) {
      let wait = 0; for (const c of cues(now, s, side)) { sound(c, wait); wait += c === "deal" ? .8 : .32; }
      tellHistory(s, side);
      const fresh = !now || now.round !== s.round; now = s; can = choices(s, side, linked);
      const ended = s.winner !== null, live = can.match !== undefined || can.drop;

      // the table
      deck.classList.toggle("can", !!can.draw); deck.classList.toggle("empty", !s.deck); deck.setAttribute("aria-disabled", !can.draw);
      deck.setAttribute("aria-label", can.draw ? "Draw a card from the deck" : `Deck, ${s.deck} left`); deckNote.textContent = `${s.deck} left`;
      const top = s.step === "drop" && s.phase !== "reveal" ? null : topOf(s), n = s.names.length; // nothing is on offer while someone chooses
      const by = s.phase === "reveal" ? s.event.seat : (s.turn - 1 + n) % n, table = ended ? s.line : top === null ? [] : [top], key = String(table);
      if (key !== shownOffer) place(offer, table, animate && table.length, `translate(${FROM[placeOf(s, ended ? s.winner : by, side)]}) rotate(-12deg) scale(1.1)`);
      shownOffer = key;
      offer.classList.toggle("can", can.match !== undefined && s.step === "respond");
      offer.lastElementChild.textContent = ended ? "The winning pair" : top === null ? "No card on offer" : `${by === side ? "You" : nameOf(by)} ${s.phase === "reveal" && s.event.what === "reveal" ? "drew" : "dropped"} this`;
      if (s.drawn !== shownDrawn) place(drawn, s.drawn === null ? [] : [s.drawn], animate && s.drawn !== null, "translateX(-90%) rotate(8deg)");
      shownDrawn = s.drawn;
      drawn.classList.toggle("can", s.drawn >= 0 && !!live); drawn.classList.toggle("none", s.drawn === null);
      drawn.lastElementChild.textContent = s.drawn === null ? "" : s.turn === side ? "You drew this" : `${nameOf(s.turn)} drew`;

      // this player's hand, in order of rank
      const cards = s.hands[side].slice().sort((a, b) => rankOf(a) - rankOf(b) || a - b), focus = hand.contains(document.activeElement);
      const paired = s.phase === "pairs" ? new Set(sortOut(cards).pairs.flat()) : new Set(can.match !== undefined ? [can.match] : []);
      if (fresh) own = new Map();
      const next = new Map(cards.map(c => [c, own.get(c) || cardEl(c, "button")]));
      if ([...next.keys()].join() !== [...own.keys()].join() || !hand.children.length) {
        hand.replaceChildren(...next.values());
        if (animate) next.forEach((e, c) => own.has(c) || popIn(e, "translateY(50%)"));
        if (focus) (hand.querySelector("button") || go).focus();
      }
      own = next;
      own.forEach((e, c) => {
        const pick = can.match !== undefined ? c === can.match : !!can.drop;
        e.onclick = () => tap(c); e.classList.toggle("can", pick); e.classList.toggle("up", paired.has(c)); e.setAttribute("aria-disabled", !pick);
      });
      const label = can.pairs ? "Drop my pairs" : can.draw ? "Draw a card" : can.match !== undefined ? "Drop the pair" : can.drop && s.drawn !== null ? "Drop the card I drew" : "";
      go.textContent = label; go.classList.toggle("off", !label); go.disabled = !label;

      // the players
      root.dataset.n = s.names.length;
      panels.slice(0, s.names.length).forEach((p, i) => {
        p.style.setProperty("--seat", PAGE[i][0]); p.dataset.at = placeOf(s, i, side);
        const minis = p.querySelector(".minis"), k = `${s.hands[i]}|${s.phase === "reveal" || over(s)}`;
        if (minis.dataset.k !== k) { minis.dataset.k = k; minis.replaceChildren(...s.hands[i].map(c => i === side && s.phase !== "reveal" && !over(s) ? cardEl(HIDDEN) : cardEl(c))); minis.setAttribute("role", "img"); }
        minis.setAttribute("aria-label", s.hands[i].length === 1 && s.hands[i][0] >= 0 && i !== side ? `Last card: ${cardName(s.hands[i][0])}` : `${s.hands[i].length} cards`);
        const n = s.pairs[i].length;
        p.lastElementChild.textContent = `${n} ${n === 1 ? "pair" : "pairs"}`; p.classList.toggle("dealer", s.dealer === i);
      });
      if (s.event && animate) { const { seat, what, card } = s.event, who = seat === side ? "You" : nameOf(seat);
        $("spoken").textContent = { pairs: `${who} dropped pairs.`, match: `${who} matched ${cardName(card)}.`, draw: `${who} drew a card.`, drop: `${who} dropped ${cardName(card)}.`, reveal: `${cardName(card)} was drawn.` }[what]; }
    },
    headline: (s, side) => over(s) ? null : s.phase === "pairs" ? (hasPairs(s.hands[side]) ? "Drop your pairs" : "Get ready") : s.phase === "reveal" ? "Last cards!" : null,
    hint(s, { side, myGo, other }) {
      if (s.phase === "pairs") return hasPairs(s.hands[side]) ? "A pair is two cards with the same number or letter." : "Waiting for the others to drop their pairs.";
      if (s.phase === "reveal") return "Everyone has one card. The next one that matches wins.";
      if (!myGo) return s.step === "drop" ? `${other} is choosing a card to drop.` : s.step === "drawn" ? `${other} drew a card.` : `${other} is checking for a match.`;
      if (can.match !== undefined) return s.hands[side].length === 1 ? "That matches your last card!" : s.step === "drawn" ? "You drew a match!" : "You have a match!";
      return s.step === "drop" ? "Tap a card to drop for the next player." : s.step === "respond" ? "No match. Draw a card." : "Drop the card you drew, or tap one in your hand to swap it.";
    },
    lastPiece: () => offer.querySelector(".card"),
    winners: () => [...offer.querySelectorAll(".card")]
  };
}

/* The home screen shows one hand being played out. */
function mountCardDemo(root) {
  root.innerHTML = `<div class="table"><div class="spot offer"><div class="cards"></div></div></div><div class="hand"></div>`;
  const table = root.querySelector(".cards"), hand = root.querySelector(".hand");
  const FRAMES = [[[], [6, 25, 28]], [[38], [6, 25, 28]], [[38, 25], [6, 28]], [[28], [6]], [[32], [6]], [[32, 6], []], [[32, 6], []]]; // [table, hand]
  let timer = 0;
  const show = ([t, h], animate) => [[table, t, "translateY(-60%) rotate(-12deg)"], [hand, h, "translateY(50%)"]].forEach(([box, cards, from]) => {
    const old = box.dataset.k ? box.dataset.k.split(",") : []; box.dataset.k = cards.join();
    box.replaceChildren(...cards.map(c => { const e = cardEl(c); if (animate && !old.includes(String(c))) setTimeout(() => popIn(e, from)); return e; }));
  });
  return { run(on) {
    clearInterval(timer);
    if (!on) return;
    if (calm.matches) return show(FRAMES[2], false);
    let n = 0; show(FRAMES[0], false);
    timer = setInterval(() => show(FRAMES[n = (n + 1) % FRAMES.length], true), 1200);
  } };
}
