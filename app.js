/* Water Sort: the page. The rules and the solver are in water.js. */
(() => {
  "use strict";
  const W = window.Water;
  const { DEEP } = W;
  const STORAGE_KEY = "water-sort";
  const $ = (id) => document.getElementById(id);
  const boardEl = $("board"), canvas = $("water"), ctx = canvas.getContext("2d");
  const rate = () => window.AnimationSpeed?.rate() ?? 1;
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.hidden;

  const INK = { a: ["red", "#d93a3f"], b: ["blue", "#2f62d0"], c: ["yellow", "#f2cf3d"], d: ["green", "#2f8f46"], e: ["purple", "#7d3fb5"], f: ["orange", "#ef8426"],
    g: ["sky blue", "#6cc6ee"], h: ["pink", "#f08fbd"], i: ["brown", "#83502f"], j: ["lime", "#a5d649"], k: ["gray", "#8b949e"], l: ["teal", "#13908c"] };

  /* ---------- the game ---------- */

  const fresh = (tubes) => ({ start: tubes, tubes, pours: 0 });
  function normalize(s) {
    if (!s || !W.isPuzzle(s.tubes) || !W.isPuzzle(s.start) || s.start.length !== s.tubes.length || W.trouble(s.tubes) || W.trouble(s.start)) return null;
    return { start: s.start, tubes: s.tubes, pours: Number.isInteger(s.pours) && s.pours >= 0 ? s.pours : 0 };
  }
  const saved = Playset.store.read(STORAGE_KEY) || {};
  let colors = [4, 6, 8, 10, 12].includes(saved.colors) ? saved.colors : 6;
  let game = normalize(saved.game) || fresh(W.make(colors));
  let history = Playset.store.history(300, saved.history, normalize);
  let again = saved.again === true, letters = saved.letters === true;
  let hints = saved.hints !== false; // show the best pour
  let picked = -1;      // the tube that's been picked up
  let editing = null;   // { tubes, ink }: a puzzle being put in, and the color to add ("" takes one out)
  let path = null, shortest = false, stuck = "", search = null, thinking = 0;

  const save = () => Playset.store.write(STORAGE_KEY, { game, colors, again, letters, hints, history: history.list }, { shrink: () => history.halve() });

  /** Look for the shortest way first, and for any way at all if that takes too long. */
  function think() {
    clearTimeout(thinking);
    path = null;
    stuck = "";
    search = W.solver(game.tubes, { weight: 1, most: 30000 });
    shortest = true;
    const go = () => {
      if (!search.step(12)) { thinking = setTimeout(go, 0); return; }
      if (!search.path && !search.proven && shortest) {
        shortest = false;
        search = W.solver(game.tubes, { weight: 2 });
        return go();
      }
      path = search.path;
      if (!path) stuck = search.proven ? "no" : "unsure";
      search = null;
      render();
    };
    go();
  }

  /** Pour; returns how long that takes to show, in milliseconds. */
  function pour(from, to, rest = null) {
    const n = W.pours(game.tubes, from, to);
    if (!n) return 0;
    history.push(game);
    const before = game.tubes;
    game = { ...game, tubes: W.pour(before, from, to), pours: game.pours + 1 };
    picked = -1;
    save();
    if (rest) path = rest; else think();
    const time = still() ? 0 : (520 + n * 130) / rate();
    flight = time ? { before, from, to, n, at: performance.now(), time } : null;
    render();
    if (W.solved(game.tubes) && again && !auto.on) { ready = performance.now() + time + 100; auto.start(); } // Auto starts the next one
    return time;
  }
  const best = () => (path && path.length ? pour(...path[0], path.slice(1)) : 0);

  let ready = 0; // when the pour is over, or there's been time to see a new puzzle, and Auto may go on
  const nextPuzzle = () => { begin(W.make(colors)); ready = performance.now() + 700; };
  const auto = Playset.autoplay($("auto"), {
    rate,
    step() {
      const left = ready - performance.now();
      if (left > 0) return left * rate();
      if (editing || W.solved(game.tubes)) return undefined;
      if (search) return 60;
      if (!path || !path.length) return undefined;
      return best() * rate() + 70;
    },
    again: () => again && !editing && W.solved(game.tubes),
    restart: nextPuzzle,
    pause: 2200,
    onChange(on) {
      if (on && W.solved(game.tubes)) {
        if (performance.now() >= ready) nextPuzzle();
        return;
      }
      picked = -1;
      render();
    },
  });

  /** A puzzle of the player's choosing. */
  function start(tubes) {
    auto.stop();
    begin(tubes);
  }
  /** A new one, that Auto carries on with if it's on. */
  function another() {
    const on = auto.on;
    auto.stop();
    nextPuzzle();
    if (on) auto.start();
  }

  function begin(tubes) {
    editing = flight = null;
    picked = -1;
    game = fresh(tubes);
    history = Playset.store.history(300);
    save();
    think();
    render();
  }

  /* ---------- drawing: the tubes are on a canvas, with a button over each ---------- */

  let flight = null; // the pour being shown
  let spots = [], unit = 40, frame = 0;

  /** Where each tube stands. */
  function layout(count) {
    const wide = boardEl.clientWidth, big = wide >= 500;
    // It all has to fit the window's height, with the line below. (Playset scales the page up on big screens.)
    const zoom = +getComputedStyle(boardEl).getPropertyValue("--ps-zoom") || 1;
    const high = (innerHeight - boardEl.getBoundingClientRect().top - scrollY) / zoom - 52;
    const fits = (rows) => Math.min(big ? 54 : 44, (wide - 8) / (Math.ceil(count / rows) * 1.34), high / (0.7 + rows * 5.58));
    // One row or two, whichever leaves the tubes bigger. On a phone, one row only for a few.
    const rows = big ? (fits(1) >= fits(2) ? 1 : 2) : count <= 6 ? 1 : 2, perRow = Math.ceil(count / rows);
    unit = Math.max(wide ? 16 : 8, fits(rows)); // (the width is 0 until the page is laid out)
    const tall = unit * 0.92 * DEEP + unit * 0.55, line = tall + unit * 1.35, step = wide / perRow;
    spots = Array.from({ length: count }, (_, k) => {
      const row = Math.floor(k / perRow), inRow = Math.min(perRow, count - row * perRow);
      return { x: wide / 2 + ((k % perRow) - (inRow - 1) / 2) * Math.min(step, unit * 1.75), y: unit * 1.25 + row * line };
    });
    boardEl.style.height = `${unit * 1.25 + rows * line - unit * 0.55}px`;
    return { tall };
  }

  /** The part of a shape below a level, for finding how high water stands in a tipped tube. */
  function areaBelow(corners, y) {
    const cut = [];
    corners.forEach((a, k) => {
      const b = corners[(k + 1) % corners.length];
      if (a[1] >= y) cut.push(a);
      if ((a[1] >= y) !== (b[1] >= y)) cut.push([a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y]);
    });
    let sum = 0;
    cut.forEach((a, k) => { const b = cut[(k + 1) % cut.length]; sum += a[0] * b[1] - b[0] * a[1]; });
    return Math.abs(sum) / 2;
  }

  /** Draw a tube. parts: [[color, how much]] from the bottom. (x, y) is the middle of its mouth, or, tipped, the lip it pours from. */
  function drawTube(x, y, parts, { angle = 0, side = 1, corked = false, ring = "" } = {}) {
    const w = unit, deep = unit * 0.92, tall = deep * DEEP + unit * 0.55, round = w * 0.42;
    ctx.save();
    // Turn around the lip.
    const px = angle ? side * (w / 2) : 0, cos = Math.cos(angle * side), sin = Math.sin(angle * side);
    const place = ([a, b]) => [x + (a - px) * cos - b * sin, y + (a - px) * sin + b * cos];
    const outline = new Path2D();
    const shape = new Path2D();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(-w / 2, tall - round);
    shape.quadraticCurveTo(-w / 2, tall, -w / 2 + round, tall);
    shape.lineTo(w / 2 - round, tall);
    shape.quadraticCurveTo(w / 2, tall, w / 2, tall - round);
    shape.lineTo(w / 2, 0);
    outline.addPath(shape, new DOMMatrix([cos, sin, -sin, cos, x - px * cos, y - px * sin]));
    ctx.fillStyle = "rgb(255 255 255 / 0.09)";
    ctx.fill(outline);
    ctx.save();
    ctx.clip(outline);
    const corners = [[-w / 2, 0], [w / 2, 0], [w / 2, tall], [-w / 2, tall]].map(place);
    const high = Math.min(...corners.map((c) => c[1])), floor = Math.max(...corners.map((c) => c[1]));
    const level = (amount) => {
      if (!angle) return y + tall - amount * deep;
      let a = high, b = floor;
      for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (areaBelow(corners, m) > amount * deep * w) a = m; else b = m; }
      return (a + b) / 2;
    };
    let amount = 0, bottom = floor;
    const texts = [];
    parts.forEach(([color, much], k) => {
      amount += much;
      const up = level(amount);
      ctx.fillStyle = INK[color][1];
      ctx.fillRect(x - tall * 2, up, tall * 4, bottom - up + 1);
      if (k === parts.length - 1 && much > 0) { ctx.fillStyle = "rgb(255 255 255 / 0.28)"; ctx.fillRect(x - tall * 2, up, tall * 4, Math.max(2, unit * 0.06)); }
      if (letters && !angle) for (let j = 0; j < Math.round(much); j++) texts.push([color, bottom - deep * (j + 0.5)]);
      bottom = up;
    });
    ctx.restore();
    ctx.font = `700 ${Math.round(unit * 0.42)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    texts.forEach(([color, at]) => { ctx.fillStyle = "cgjhfk".includes(color) ? "#1b1b1b" : "#fff"; ctx.fillText(color.toUpperCase(), x, at); });
    ctx.lineWidth = Math.max(2, unit * 0.06);
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.strokeStyle = "rgb(255 255 255 / 0.62)";
    ctx.stroke(outline);
    // A little shine down one side.
    const shine = new Path2D();
    shine.addPath((() => { const p = new Path2D(); p.moveTo(-w * 0.3, unit * 0.5); p.lineTo(-w * 0.3, tall - unit * 0.55); return p; })(), new DOMMatrix([cos, sin, -sin, cos, x - px * cos, y - px * sin]));
    ctx.strokeStyle = "rgb(255 255 255 / 0.25)";
    ctx.lineWidth = unit * 0.09;
    ctx.stroke(shine);
    if (corked) {
      ctx.fillStyle = "#b98a57";
      ctx.beginPath();
      ctx.roundRect(x - w * 0.42, y - unit * 0.3, w * 0.84, unit * 0.52, unit * 0.1);
      ctx.fill();
    }
    if (ring) {
      ctx.strokeStyle = ring;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.roundRect(x - w / 2 - 6, y - 8, w + 12, tall + 15, w * 0.45);
      ctx.stroke();
    }
    ctx.restore();
  }

  const partsOf = (tube) => {
    const out = [];
    for (const c of tube) { const last = out[out.length - 1]; if (last && last[0] === c) last[1]++; else out.push([c, 1]); }
    return out;
  };
  /** How far a tube has to tip for this much to be just running over its lip. */
  function tip(amount) {
    const w = unit, deep = unit * 0.92, tall = deep * DEEP + unit * 0.55, area = Math.max(0.02, amount) * deep * w;
    const t = area >= (w * tall) / 2 ? (2 * (w * tall - area)) / (w * w) : (tall * tall) / (2 * area);
    return Math.atan(t);
  }
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

  function draw() {
    frame = 0;
    const tubes = editing ? editing.tubes : game.tubes, wide = boardEl.clientWidth, high = boardEl.clientHeight;
    if (!wide) return;
    const scale = Math.min(3, devicePixelRatio || 1);
    if (canvas.width !== Math.round(wide * scale) || canvas.height !== Math.round(high * scale)) {
      canvas.width = Math.round(wide * scale);
      canvas.height = Math.round(high * scale);
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, wide, high);
    const now = performance.now();
    if (flight && now - flight.at >= flight.time) flight = null;
    const f = flight, p = f ? (now - f.at) / f.time : 1;
    const mark = hints && !editing && !auto.on && !f && picked < 0 && path && path[0];
    const poured = f ? Math.max(0, Math.min(1, (p - 0.32) / 0.42)) : 1;
    tubes.forEach((tube, k) => {
      if (f && k === f.from) return;
      const { x, y } = spots[k], parts = f && k === f.to ? partsOf(f.before[k]) : partsOf(tube);
      if (f && k === f.to && poured > 0) {
        const color = W.top(f.before[f.from]), last = parts[parts.length - 1];
        if (last && last[0] === color) last[1] += f.n * poured; else parts.push([color, f.n * poured]);
      }
      const up = k === picked ? unit * 0.35 : 0;
      const can = picked >= 0 && k !== picked && W.pours(tubes, picked, k);
      drawTube(x, y - up, parts, { corked: tube.length === DEEP && W.isDone(tube) && !(f && k === f.to), ring: mark && mark.includes(k) ? "#9fd0f5" : can ? "#ffd98a" : "" });
    });
    if (f) {
      const a = spots[f.from], b = spots[f.to], tall = unit * 0.92 * DEEP + unit * 0.55;
      // Tip toward whichever side has room for the tube.
      const side = b.x > tall && (a.x <= b.x || wide - b.x < tall) ? 1 : -1;
      const color = W.top(f.before[f.from]), had = f.before[f.from].length;
      const parts = partsOf(f.before[f.from]);
      parts[parts.length - 1][1] -= f.n * poured;
      if (parts[parts.length - 1][1] < 0.001) parts.pop();
      const lip = { x: b.x, y: b.y - unit * 0.28 }, home = { x: a.x + (side * unit) / 2, y: a.y };
      const there = p < 0.32 ? ease(p / 0.32) : p < 0.74 ? 1 : 1 - ease((p - 0.74) / 0.26);
      const pouring = p >= 0.32 && p < 0.74;
      const full = pouring ? tip(had - f.n * poured) : tip(p < 0.32 ? had : had - f.n);
      const x = home.x + (lip.x - home.x) * there, y = home.y + (lip.y - home.y) * there - Math.sin(there * Math.PI) * unit * 0.4;
      const surface = b.y + tall - (f.before[f.to].length + f.n * poured) * unit * 0.92;
      if (pouring) {
        ctx.strokeStyle = INK[color][1];
        ctx.lineCap = "round";
        ctx.lineWidth = unit * 0.15;
        ctx.beginPath();
        ctx.moveTo(lip.x, lip.y);
        ctx.lineTo(lip.x + side, surface);
        ctx.stroke();
      }
      drawTube(x, y, parts, { angle: Math.max(0.0001, full * there), side });
      redraw();
    }
  }
  function redraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  const inWords = (tube) => (tube ? partsOf(tube).reverse().map(([c, n]) => `${n} ${INK[c][0]}`).join(", then ") : "empty");

  function render() {
    const tubes = editing ? editing.tubes : game.tubes, over = !editing && W.solved(tubes);
    while (boardEl.querySelectorAll(".tube").length < tubes.length) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "tube";
      boardEl.append(el);
    }
    const { tall } = layout(tubes.length), buttons = [...boardEl.querySelectorAll(".tube")];
    buttons.slice(tubes.length).forEach((el) => el.remove());
    buttons.slice(0, tubes.length).forEach((el, k) => {
      el.dataset.tube = k;
      el.style.cssText = `left:${spots[k].x - unit * 0.65}px;top:${spots[k].y - unit * 0.3}px;width:${unit * 1.3}px;height:${tall + unit * 0.5}px`;
      el.setAttribute("aria-label", `Tube ${k + 1}: ${inWords(tubes[k])}${k === picked ? ", picked up" : ""}`);
    });
    $("playing").hidden = !!editing;
    $("entry").hidden = !editing;
    $("status").setAttribute("aria-live", auto.on ? "off" : "polite");
    if (editing) {
      const wrong = W.trouble(tubes), n = +wrong.slice(1);
      $("status").textContent = "Put in your puzzle";
      $("hint").textContent = wrong === "empty" ? "Pick a color, then tap a tube to pour some in, from the bottom up."
        : wrong ? `There ${n === 1 ? "is 1 part" : `are ${n} parts`} of ${INK[wrong[0]][0]}. Every color needs ${DEEP}.` : "Every color has its four parts.";
      $("entry-done").disabled = !!wrong;
      $("fewer").disabled = tubes.length <= 3;
      $("more").disabled = tubes.length >= W.COLORS.length + 2;
      $("tubes").textContent = tubes.length;
      $("inks").querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.ink === editing.ink)));
      redraw();
      return;
    }
    const left = path ? path.length : 0, count = (n) => `${n} ${n === 1 ? "pour" : "pours"}`;
    $("status").textContent = over ? `Sorted in ${count(game.pours)}!` : game.pours ? count(game.pours) : "Sort the colors";
    $("hint").textContent = over ? "Every color has a tube to itself."
      : !hints && !auto.on ? "Tap a tube, then the one to pour it into."
      : stuck === "no" ? "There's no way to finish from here. Undo to go back."
        : stuck ? "I can't find a way to finish from here. Try Undo."
          : !path ? "Working it out…"
            : shortest ? `${left === 1 ? "One more pour" : `${left} ${game.pours ? "more " : ""}pours`} will do it, and no fewer.` : `It can be done in ${left} ${game.pours ? "more" : "pours"}.`;
    const move = path && path[0];
    $("best").textContent = over ? "Done" : move ? `Pour ${move[0] + 1} into ${move[1] + 1}` : stuck ? "No way found" : "Thinking…";
    $("best").hidden = !hints;
    $("best").disabled = !move || auto.on;
    $("undo").disabled = !history.canUndo();
    $("restart").disabled = !game.pours;
    $("again").checked = again;
    $("letters").checked = letters;
    $("hints").checked = hints;
    document.querySelectorAll("#colors [data-colors]").forEach((b) => b.setAttribute("aria-checked", String(+b.dataset.colors === colors)));
    redraw();
  }

  /* ---------- events ---------- */

  boardEl.addEventListener("click", (e) => {
    const el = e.target.closest(".tube");
    if (!el) return;
    const k = +el.dataset.tube;
    if (editing) {
      const t = editing.tubes[k];
      if (!editing.ink) editing.tubes[k] = t.slice(0, -1);
      else if (t.length < DEEP) editing.tubes[k] = t + editing.ink;
      render();
      return;
    }
    auto.stop();
    if (picked === k) picked = -1;
    else if (picked >= 0 && pour(picked, k)) return;
    else picked = game.tubes[k] ? k : -1;
    render();
  });
  document.addEventListener("keydown", (e) => {
    if (document.querySelector("dialog[open]")) return;
    if (e.key === "Escape" && picked >= 0) { picked = -1; render(); }
    const at = [...boardEl.querySelectorAll(".tube")].indexOf(e.target), way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (at >= 0 && way) { e.preventDefault(); boardEl.querySelectorAll(".tube")[at + way]?.focus(); }
  });
  $("best").addEventListener("click", best);
  $("undo").addEventListener("click", () => {
    if (!history.canUndo()) return;
    auto.stop();
    game = history.undo();
    picked = -1;
    flight = null;
    save();
    think();
    render();
  });
  $("restart").addEventListener("click", () => start(game.start));
  $("new").addEventListener("click", another);
  $("colors").addEventListener("click", (e) => {
    const b = e.target.closest("[data-colors]");
    if (!b) return;
    colors = +b.dataset.colors;
    another();
  });
  $("again").addEventListener("change", (e) => { again = e.target.checked; save(); });
  $("letters").addEventListener("change", (e) => { letters = e.target.checked; save(); redraw(); });
  $("hints").addEventListener("change", (e) => { hints = e.target.checked; save(); render(); });

  // Putting in a puzzle from somewhere else.
  $("inks").innerHTML = [...W.COLORS].map((c) => `<button type="button" role="radio" data-ink="${c}" aria-label="${INK[c][0]}" style="--ink: ${INK[c][1]}"></button>`).join("") + '<button type="button" role="radio" data-ink="" class="take">Take out</button>';
  $("enter").addEventListener("click", () => {
    auto.stop();
    picked = -1;
    flight = null;
    editing = { tubes: Array(colors + 2).fill(""), ink: "a" };
    render();
  });
  $("inks").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ink]");
    if (b) { editing.ink = b.dataset.ink; render(); }
  });
  $("fewer").addEventListener("click", () => { editing.tubes.pop(); render(); });
  $("more").addEventListener("click", () => { editing.tubes.push(""); render(); });
  $("entry-cancel").addEventListener("click", () => { editing = null; render(); });
  $("entry-done").addEventListener("click", () => start(editing.tubes));

  let seenWide = 0;
  new ResizeObserver(() => {
    if (boardEl.clientWidth === seenWide) return;
    seenWide = boardEl.clientWidth;
    render();
  }).observe(boardEl);
  addEventListener("resize", () => { if (boardEl.clientWidth >= 500) render(); });

  window.WaterSort = { get game() { return game; }, get path() { return path; }, start, best, pour, auto };
  think();
  render();
})();
