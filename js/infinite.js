"use strict";
/* ================= Infinite: a map with no edges, five in a row =================
   moves is a list of [x, y] squares in the order they were played, and players alternate. */
const FAR = 100000, MAX_MOVES = 5000;
const square = m => Array.isArray(m) && m.length === 2 && int(m[0], -FAR, FAR) && int(m[1], -FAR, FAR);

/* The run of 5 or more through the newest move, or null. */
function fiveLine(s, moves) {
  const n = moves.length - 1, own = new Set(moves.filter((_, i) => i % 2 === n % 2).map(String)), [x, y] = moves[n];
  for (const [dx, dy] of [[1,0],[0,1],[1,1],[1,-1]]) {
    let a = 0, b = 0;
    while (own.has(`${x - (a + 1) * dx},${y - (a + 1) * dy}`)) a++;
    while (own.has(`${x + (b + 1) * dx},${y + (b + 1) * dy}`)) b++;
    if (a + b >= 4) return Array.from({ length: a + b + 1 }, (_, k) => [x + (k - a) * dx, y + (k - a) * dy]);
  }
  return null;
}


const GAME = {
  id: "infinite", title: "Tic Tac Move",
  lead: "The map has no edges and you never run out of pieces. Five in a row wins, in any direction.",
  km: "ឆ្លាស់វេនគ្នាដាក់ម្ដងមួយគ្រាប់ កន្លែងណាក៏បាន។ តម្រៀបបាន ៥ ជាប់គ្នា គឺឈ្នះ!",
  piece: (side, face) => shape(side, face),
  empty: () => ({ moves: [] }),
  started: s => s.moves.length > 0,
  play(s, side, { x, y }) {
    if (!square([x, y]) || s.moves.length >= MAX_MOVES || s.moves.some(m => m[0] === x && m[1] === y)) return null;
    const moves = [...s.moves, [x, y]];
    return { moves, line: fiveLine(s, moves) };
  },
  validBoard(s) {
    if (s.draw || !Array.isArray(s.moves) || s.moves.length > MAX_MOVES || !s.moves.every(square)) return false;
    const taken = new Set(s.moves.map(String));
    return taken.size === s.moves.length && (s.line === null || Array.isArray(s.line) && s.line.length >= 5 && s.line.every(m => square(m) && taken.has(String(m))));
  },

  mount(root) {
    const box = document.createElement("div"); box.className = "field";
    box.innerHTML = `<div class="tools"><button class="btn" aria-label="Zoom out">−</button><button class="btn" aria-label="Zoom in">+</button><button class="btn">Show all</button></div>`;
    root.append(box);
    const field = makeField(box, ([x, y]) => doAct({ do: "play", x, y }));
    const [zoomOut, zoomIn, all] = box.querySelectorAll(".tools .btn"); let now = null;
    zoomIn.onclick = () => field.zoom(1.35);
    zoomOut.onclick = () => field.zoom(1 / 1.35);
    all.onclick = () => now && field.fit(now.moves);
    return {
      draw(s, { side, myGo, animate }) { now = s; field.sync(s, myGo, side, animate); },
      hint: (s, { myGo, other }) => !myGo ? `${other} is choosing a square.`
        : s.moves.length < 2 ? "Place a piece anywhere. Drag to explore the map." : "Get five in a row. The map never ends.",
      lastPiece: s => field.pieceAt(s.moves[s.moves.length - 1]),
      winners: s => s.line.map(field.pieceAt)
    };
  },

  mountDemo(root) {
    const box = document.createElement("div"); box.className = "field"; root.append(box);
    const field = makeField(box), DEMO = [[0,0],[1,0],[1,1],[0,1],[2,2],[3,3],[-1,-1],[0,2],[-2,-2]];
    let timer = 0;
    return { run(on) {
      clearInterval(timer);
      if (!on) return;
      let g = newRound(["", ""]), n = 0;
      const next = () => { const [x, y] = DEMO[n]; g = act(g, g.turn, { do: "play", x, y }); };
      const draw = move => { field.sync(g, false, 0, move); field.fit(g.moves.length > 3 ? g.moves : [[-1,-1],[2,2]], move); };
      if (calm.matches) { for (; n < DEMO.length; n++) next(); draw(false); return; }
      draw(false);
      timer = setInterval(() => {
        if (n < DEMO.length) { next(); draw(true); }
        else if (n > DEMO.length) { g = newRound(["", ""]); n = -1; draw(true); }
        n++;
      }, 1000);
    } };
  }
};

/* ================= the infinite map =================
   cam is the point at the middle of the view, in squares; cam.z is how many pixels wide a square is. */
function makeField(root, onPick) {
  const map = document.createElement("div"), world = document.createElement("div");
  map.className = "map"; world.className = "world"; map.append(world); root.prepend(map);
  const tileAt = () => { const t = document.createElement("div"); t.className = "tile"; t.hidden = true; world.append(t); return t; };
  const lastTile = tileAt(), ghost = tileAt();
  const cam = { x: .5, y: .5, z: 46 }, MIN = 12, MAX = 96;
  let els = [], keys = [], ride = 0, canPlay = false, side = 0, over = null, shownState = null;
  const zoomDefault = () => Math.min(56, Math.max(38, map.clientWidth / 9));
  const at = (x, y) => `translate(${x * 100}px,${y * 100}px)`;
  const clampZ = z => Math.min(MAX, Math.max(MIN, z));

  function paint() {
    const ox = map.clientWidth / 2 - cam.x * cam.z, oy = map.clientHeight / 2 - cam.y * cam.z;
    world.style.transform = `translate(${ox}px,${oy}px) scale(${cam.z / 100})`;
    map.style.backgroundSize = `${cam.z}px ${cam.z}px`;
    map.style.backgroundPosition = `${ox}px ${oy}px`;
  }
  function glide(to, ms = 420) {
    cancelAnimationFrame(ride);
    const from = { ...cam }, t0 = performance.now();
    if (calm.matches || !map.clientWidth) { Object.assign(cam, to); return paint(); }
    const tick = now => {
      const t = Math.min(1, Math.max(0, (now - t0) / ms)), e = 1 - (1 - t) ** 4;
      for (const k in to) cam[k] = from[k] + (to[k] - from[k]) * e;
      paint(); if (t < 1) ride = requestAnimationFrame(tick);
    };
    ride = requestAnimationFrame(tick);
  }
  function fit(squares, animate = true) {
    let to = { x: .5, y: .5, z: zoomDefault() };
    if (squares.length) {
      const xs = squares.map(m => m[0]), ys = squares.map(m => m[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1;
      to = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: clampZ(Math.min(to.z, map.clientWidth / (x1 - x0 + 2), map.clientHeight / (y1 - y0 + 2))) };
    }
    if (animate) glide(to); else { cancelAnimationFrame(ride); Object.assign(cam, to); paint(); }
  }
  function zoom(by, px = map.clientWidth / 2, py = map.clientHeight / 2) { // keeps the square under (px, py) still
    cancelAnimationFrame(ride);
    const dx = px - map.clientWidth / 2, dy = py - map.clientHeight / 2, z = clampZ(cam.z * by);
    cam.x += dx / cam.z - dx / z; cam.y += dy / cam.z - dy / z; cam.z = z; paint();
  }
  const inside = e => { const r = map.getBoundingClientRect(); return [e.clientX - r.left - map.clientLeft, e.clientY - r.top - map.clientTop]; };
  const squareAt = (px, py) => [Math.floor(cam.x + (px - map.clientWidth / 2) / cam.z), Math.floor(cam.y + (py - map.clientHeight / 2) / cam.z)];

  function hover(sq) {
    over = sq;
    const on = !!sq && canPlay && !keys.includes(String(sq));
    ghost.hidden = !on;
    if (on) { ghost.style.transform = at(...sq); if (ghost.dataset.side !== String(side)) { ghost.dataset.side = side; ghost.innerHTML = `<div class="ghost">${GAME.piece(side)}</div>`; } }
  }

  function sync(s, play, me, animate = true) {
    shownState = s;
    const next = s.moves.map(String);
    if (next.length < keys.length || keys.some((k, i) => k !== next[i])) { els.forEach(e => e.remove()); els = []; keys = []; if (!next.length) fit([], animate); }
    const added = next.length - keys.length;
    for (let i = keys.length; i < next.length; i++) {
      const e = document.createElement("div"); e.className = "piece";
      e.innerHTML = `<div class="lift">${GAME.piece(moveOwner(s, i))}</div>`; e.style.transform = at(...s.moves[i]);
      world.append(e); els.push(e);
      if (animate && added === 1 && !calm.matches) e.firstChild.animate(
        [{ transform: "translateY(-45%) scale(1.2)", opacity: 0 }, { transform: "translateY(0) scale(1.1,.86)", opacity: 1, offset: .6 }, { transform: "scale(.97,1.05)", offset: .8 }, { transform: "none" }],
        { duration: 380, easing: "ease-out" });
    }
    keys = next; canPlay = play; side = me;
    map.classList.toggle("go", play);
    const last = s.moves[s.moves.length - 1], won = new Set((s.line || []).map(String));
    lastTile.hidden = !last || !!s.line; if (last) lastTile.style.transform = at(...last);
    world.querySelectorAll(".tile.won").forEach(t => t.remove());
    if (s.line) for (const sq of s.line) { const t = document.createElement("div"); t.className = "tile won"; t.style.transform = at(...sq); world.prepend(t); }
    els.forEach((e, i) => {
      e.classList.toggle("sad", s.winner !== null && moveOwner(s, i) !== s.winner);
      const dx = last[0] - s.moves[i][0], dy = last[1] - s.moves[i][1], d = Math.hypot(dx, dy) || 1;
      e.querySelector(".pupils").style.transform = `translate(${dx / d * 3.6}px,${dy / d * 3.6}px)`;
    });
    hover(over);
    if (!added || !last) return;
    if (!animate) return fit(s.moves, false);
    if (s.line) return fit(s.line);
    const hx = map.clientWidth / 2 / cam.z - 1.5, hy = map.clientHeight / 2 / cam.z - 1.5; // follow a move near or past the edge
    if (Math.abs(last[0] + .5 - cam.x) > hx || Math.abs(last[1] + .5 - cam.y) > hy) glide({ x: last[0] + .5, y: last[1] + .5 });
  }
  new ResizeObserver(paint).observe(map);

  if (onPick) {
    map.tabIndex = 0; map.setAttribute("role", "application");
    map.setAttribute("aria-label", "Infinite map. Use the arrow keys to choose a square and Enter to place a piece.");
    const down = new Map(); let travelled = 0, many = false;
    map.addEventListener("pointerdown", e => {
      if (e.button) return;
      if (!down.size) { travelled = 0; many = false; }
      cancelAnimationFrame(ride); map.setPointerCapture(e.pointerId); down.set(e.pointerId, inside(e)); if (down.size > 1) many = true;
    });
    map.addEventListener("pointermove", e => {
      const p = inside(e), was = down.get(e.pointerId);
      if (!was) { if (e.pointerType === "mouse") hover(squareAt(...p)); return; }
      const other = [...down].find(([id]) => id !== e.pointerId);
      travelled += Math.hypot(p[0] - was[0], p[1] - was[1]);
      if (!many && travelled < 8) { down.set(e.pointerId, p); return; }
      map.classList.add("dragging"); hover(null);
      if (other) {
        const o = other[1], gap = q => Math.hypot(q[0] - o[0], q[1] - o[1]) || 1;
        zoom(gap(p) / gap(was), (p[0] + o[0]) / 2, (p[1] + o[1]) / 2);
      }
      const share = down.size > 1 ? 2 : 1;
      cam.x -= (p[0] - was[0]) / cam.z / share; cam.y -= (p[1] - was[1]) / cam.z / share;
      down.set(e.pointerId, p); paint();
    });
    const up = (e, tap) => {
      if (!down.delete(e.pointerId)) return;
      if (down.size) return;
      map.classList.remove("dragging");
      if (!tap || many || travelled >= 8) return;
      const p = inside(e), sq = squareAt(...p);
      if (cam.z < 24) return glide({ x: sq[0] + .5, y: sq[1] + .5, z: zoomDefault() }); // too small to aim: zoom in first
      onPick(sq);
    };
    map.addEventListener("pointerup", e => up(e, true));
    map.addEventListener("pointercancel", e => up(e, false));
    map.addEventListener("pointerleave", () => hover(null));
    map.addEventListener("wheel", e => { e.preventDefault(); zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * (e.ctrlKey ? .01 : .0018)), ...inside(e)); hover(null); }, { passive: false });
    map.addEventListener("keydown", e => {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      const here = over || squareAt(map.clientWidth / 2, map.clientHeight / 2);
      if (step) {
        e.preventDefault(); const sq = over ? [here[0] + step[0], here[1] + step[1]] : here; hover(sq);
        const i = keys.indexOf(String(sq));
        $("spoken").textContent = `Column ${sq[0]}, row ${sq[1]}: ${i < 0 ? "empty" : `${nameOf(moveOwner(shownState, i))}’s piece`}`;
        if (Math.abs(sq[0] + .5 - cam.x) > map.clientWidth / 2 / cam.z - 1 || Math.abs(sq[1] + .5 - cam.y) > map.clientHeight / 2 / cam.z - 1) { cancelAnimationFrame(ride); cam.x = sq[0] + .5; cam.y = sq[1] + .5; paint(); }
      } else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (over) onPick(over); }
    });
  }
  const pieceAt = sq => els[keys.indexOf(String(sq))];
  return { map, sync, fit, zoom, pieceAt };
}
