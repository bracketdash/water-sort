/*
 * Water Sort: the rules, a solver, and new puzzles. No page access, so it works in Node too.
 *
 * A puzzle is a list of tubes, each a string of colors from the bottom up, one letter for each of its four
 * parts: "aabc" is a full tube with c on top, and "" is an empty one.
 */
(function (root) {
  "use strict";

  const DEEP = 4;
  const COLORS = "abcdefghijkl"; // twelve is as many as anyone can tell apart

  const top = (tube) => tube[tube.length - 1] || "";
  /** How many parts of the same color are on top. */
  function run(tube) {
    let n = 0;
    while (n < tube.length && tube[tube.length - 1 - n] === top(tube)) n++;
    return n;
  }
  const isDone = (tube) => !tube || (tube.length === DEEP && run(tube) === DEEP);
  const solved = (tubes) => tubes.every(isDone);

  /** How much would pour from one tube into another: 0 if it can't. */
  function pours(tubes, from, to) {
    const a = tubes[from], b = tubes[to];
    if (from === to || !a || b === undefined || b.length === DEEP || (b && top(b) !== top(a))) return 0;
    return Math.min(run(a), DEEP - b.length);
  }

  function pour(tubes, from, to) {
    const n = pours(tubes, from, to), out = tubes.slice();
    out[to] += tubes[from].slice(tubes[from].length - n);
    out[from] = tubes[from].slice(0, tubes[from].length - n);
    return out;
  }

  /** The pours worth trying: not out of a finished tube, or a tube of one color into an empty one. */
  function moves(tubes) {
    const out = [];
    let tried = "";
    for (let from = 0; from < tubes.length; from++) {
      const a = tubes[from];
      if (!a || (a.length === DEEP && run(a) === DEEP) || tried.includes(`|${a}|`)) continue; // (or the twin of one looked at)
      tried += `|${a}|`;
      let empty = false;
      for (let to = 0; to < tubes.length; to++) {
        if (!pours(tubes, from, to)) continue;
        if (!tubes[to]) {
          if (empty || run(a) === a.length) continue; // one empty tube is as good as another
          empty = true;
        }
        out.push([from, to]);
      }
    }
    return out;
  }

  const keyOf = (tubes) => tubes.slice().sort().join("|");
  /** Pours needed at the very least: every place where two colors meet has to be parted. */
  function atLeast(tubes) {
    let n = 0;
    const seen = {};
    for (const t of tubes) {
      for (let i = 1; i < t.length; i++) if (t[i] !== t[i - 1]) n++;
      if (t) seen[t[0]] = (seen[t[0]] || 0) + 1; // and tubes with the same color at the bottom have to be put together
    }
    for (const c in seen) n += seen[c] - 1;
    return n;
  }

  /**
   * A search for a short way to solve it. Call step(ms) until `done`; then `path` is the pours, or null, and
   * `proven` says there's really no way.
   */
  function solver(start, { most = 150000, weight = 1.6 } = {}) {
    const buckets = [], seen = new Map();
    let low = 0, count = 0, left = 0;
    const add = (tubes, parent, made, g) => {
      const key = keyOf(tubes);
      if (seen.has(key) && seen.get(key) <= g) return;
      seen.set(key, g);
      const f = Math.round((g + atLeast(tubes) * weight) * 4);
      (buckets[f] = buckets[f] || []).push({ tubes, parent, made, g });
      if (f < low) low = f;
      left++;
    };
    add(start, null, null, 0);
    const self = {
      done: false, path: null, proven: false,
      get looked() { return count; },
      step(ms = 10) {
        const until = performance.now() + ms;
        let n = 0;
        while (!self.done && ((++n & 31) || performance.now() < until)) {
          if (!left) { self.done = self.proven = true; break; }
          while (!buckets[low] || !buckets[low].length) low++;
          const node = buckets[low].pop();
          left--;
          if (seen.get(keyOf(node.tubes)) < node.g) continue;
          if (solved(node.tubes)) {
            const path = [];
            for (let k = node; k.parent; k = k.parent) path.push(k.made);
            self.path = path.reverse();
            self.done = true;
            break;
          }
          if (++count > most) { self.done = true; break; }
          for (const [from, to] of moves(node.tubes)) add(pour(node.tubes, from, to), node, [from, to], node.g + 1);
        }
        return self.done;
      },
    };
    return self;
  }

  function solve(tubes, options) {
    const s = solver(tubes, options);
    while (!s.done) s.step(1000);
    return s;
  }

  /** A new puzzle with this many colors and two empty tubes, one that can be solved. */
  function make(colors, random = Math.random) {
    for (;;) {
      const all = [...COLORS.slice(0, colors)].flatMap((c) => Array(DEEP).fill(c));
      for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
      const tubes = Array.from({ length: colors }, (_, k) => all.slice(k * DEEP, k * DEEP + DEEP).join(""));
      if (tubes.some(isDone)) continue;
      tubes.push("", "");
      if (solve(tubes, { most: 20000 }).path) return tubes;
    }
  }

  /** What's wrong with a puzzle someone put in, in words, or "" if it's fine. */
  function trouble(tubes) {
    const count = {};
    for (const t of tubes) for (const c of t) count[c] = (count[c] || 0) + 1;
    const used = Object.keys(count);
    if (!used.length) return "empty";
    const off = used.find((c) => count[c] !== DEEP);
    return off ? `${off}${count[off]}` : "";
  }

  const isPuzzle = (t) => Array.isArray(t) && t.length > 1 && t.length <= COLORS.length + 2 && t.every((x) => typeof x === "string" && x.length <= DEEP && [...x].every((c) => COLORS.includes(c)));

  const Water = { DEEP, COLORS, top, run, isDone, solved, pours, pour, moves, atLeast, solver, solve, make, trouble, isPuzzle };
  if (typeof module !== "undefined" && module.exports) module.exports = Water;
  else root.Water = Water;
})(typeof window !== "undefined" ? window : globalThis);
