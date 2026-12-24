// Water Sort: the rules, new puzzles, and the solver against a full search. Run from the app's folder: npm test
const W = require("../water.js");
const { check, eq, section, done } = require("./check.js").suite();

const seeded = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
const count = (tubes) => [...tubes.join("")].sort().join("");

/** Every place that can be reached, a pour at a time: the fewest pours, or -1. Uses every legal pour, however silly. */
function plain(start) {
  let now = [start], n = 0;
  const seen = new Set([start.join("|")]);
  while (now.length) {
    const then = [];
    for (const t of now) {
      if (W.solved(t)) return n;
      for (let a = 0; a < t.length; a++) for (let b = 0; b < t.length; b++) if (W.pours(t, a, b)) {
        const u = W.pour(t, a, b), key = u.join("|");
        if (!seen.has(key)) { seen.add(key); then.push(u); }
      }
    }
    now = then;
    n++;
  }
  return -1;
}
function follow(tubes, path) {
  for (const [a, b] of path) { if (!W.pours(tubes, a, b)) return null; tubes = W.pour(tubes, a, b); }
  return tubes;
}

section("Rules", () => {
  const t = ["abb", "b", "", "cccb", "a"];
  eq("all of the color on top goes at once", W.pour(t, 0, 1), ["a", "bbb", "", "cccb", "a"]);
  eq("or as much as fits", W.pour(["abb", "ccb"], 0, 1), ["ab", "ccbb"]);
  eq("onto the same color or into an empty tube", [W.pours(t, 0, 2), W.pours(t, 0, 4), W.pours(t, 0, 0), W.pours(t, 2, 0)], [2, 0, 0, 0]);
  eq("not into a full one", W.pours(t, 1, 3), 0);
  check("sorted means full tubes of one color, or empty", W.solved(["aaaa", ""]) && !W.solved(["aa", "aa"]) && !W.solved(["aaab", "bbba"]));
  eq("what's wrong with a puzzle", [W.trouble(["", ""]), W.trouble(["abab", "aabb"]), W.trouble(["aab", "bbba"])], ["empty", "", "a3"]);
  check("broken saves are turned down", [null, ["a"], ["aaaaa", ""], ["z", ""], [1, 2]].every((x) => !W.isPuzzle(x)) && W.isPuzzle(["ab", ""]));
});

section("New puzzles", () => {
  for (const colors of [4, 6, 8, 10, 12]) {
    const random = seeded(colors), n = 60;
    let fine = 0, solvedAll = 0;
    for (let k = 0; k < n; k++) {
      const p = W.make(colors, random), s = W.solve(p), end = s.path && follow(p, s.path);
      if (W.isPuzzle(p) && !W.trouble(p) && p.length === colors + 2 && !p.some((x) => x && W.isDone(x))) fine++;
      if (end && W.solved(end) && count(end) === count(p)) solvedAll++;
    }
    eq(`${colors} colors: ${n} proper puzzles, all solved`, [fine, solvedAll], [n, n]);
  }
});

section("The fewest pours, against trying everything", () => {
  const random = seeded(5);
  let same = 0, none = 0, n = 0;
  for (; n < 150; n++) {
    // Any mix at all, with one empty tube, so that some can't be done.
    const all = [..."aaaabbbbcccc"];
    for (let i = 11; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    const p = [0, 4, 8].map((k) => all.slice(k, k + 4).join("")).concat(""), want = plain(p), s = W.solve(p, { weight: 1 });
    if (want < 0) none++;
    if (want < 0 ? !s.path && s.proven : s.path && s.path.length === want) same++;
    if (want >= 0 && W.atLeast(p) > want) check("never says more are needed than are", false, p.join("|"));
  }
  eq("the same answer every time", same, n);
  check("including puzzles with no way through", none > 10 && none < n - 10, `${none} of ${n}`);
});

done();
