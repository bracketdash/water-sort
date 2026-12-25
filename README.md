# Water Sort

Pour the colors until each has a tube to itself. The page shows the best pour and how many are left, and Auto pours until it's done.

1. Go here: https://bracketdash.github.io/water-sort/
2. Tap **Auto** and watch, or tap a tube to pick it up and then the one to pour it into.
3. The dashed outlines and the blue button show the best pour. The line under the tubes says how many more it takes. If you've poured yourself into a corner, it says so, and Undo takes you back. Turn off **Show hints** to work it out yourself.
4. Pick from 4 to 12 colors for a new puzzle. Turn on **Start another once it's sorted** to keep Auto going.
5. Stuck on a puzzle in another game? **Enter your own** takes it: pick a color, then tap a tube to fill it from the bottom up. Change how many tubes there are if yours has more or fewer empty ones.
6. **Letters on the colors** helps if some of them look alike to you.

Your puzzle is saved in your browser.

## How it works

The page counts the places in every tube where two different colors touch. Each of those has to be parted, and so do tubes that share a color at the bottom, so that's the fewest pours that could possibly do it. The solver tries the pours that look closest to finishing by that count, never looks at the same tubes twice (in any order), and skips pours that can't help, like emptying a one-color tube into an empty one.

It looks for the shortest way first, and then the line says "and no fewer". If that would take too long, it settles for a good way and leaves those words out. Most puzzles take a few thousandths of a second. Every new puzzle is solved before you see it.

It knows only tubes that hold four, with every color showing. Games that hide colors or lock tubes need more than it can take in.

## Built with

[Playset](https://bracketdash.github.io/playset/) draws the page: its stylesheet, the Auto button, the help window and the light / dark / system switch. Its utils plugin saves the game. Both load from jsDelivr, and the switch for how fast it pours comes from [Hatchlings](https://github.com/bracketdash/hatchlings). The rest of the folder is the page, `app.js` (the page's code and the drawing), `water.js` (the rules, new puzzles and the solver) and `styles.css`. Open `index.html` straight from disk, or see it live.

Tests: `npm install`, then `npm test`. `tests/water.test.js` checks the rules, that every new puzzle is solved, and the fewest pours against a search that tries everything. `tests/page.test.js` checks that `index.html` asks for the newest copy of each file. Run `npm run stamp` after changing one, so nobody's browser mixes the new page with an old file it had saved.
