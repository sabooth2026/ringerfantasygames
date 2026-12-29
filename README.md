# Fantasy Archery (fantasyarchery.live)

Fantasy leagues for big archery tournaments. First league: the 2027 Lancaster Archery Classic.
Hosted on GitHub Pages; sign-ins and data live in the existing Firebase project `ringer-fantasy`.

## Before launch
1. **Pages:** Settings → Pages → Deploy from a branch → `main`, `/ (root)`. Test address: `https://sabooth2026.github.io/ringerfantasygames/`
2. **Database rules:** Firebase console → Firestore Database → Rules. Paste the block from `firestore.rules.add` next to the other `match` blocks, then Publish. It only adds; existing Texas Ringer rules stay as they are.
3. **Sign-in:** Firebase console → Authentication → Settings → Authorized domains. Add `sabooth2026.github.io`, `fantasyarchery.live` and `www.fantasyarchery.live`.
4. **Open the league:** sign in, go to Commissioner, check the lock time, and choose Open the league.
5. **Domain, last:** remove the forward to texasringer.live, point DNS at GitHub Pages, then set the custom domain under Settings → Pages.

## During the event (Commissioner tab)
- Paste a fresh copy of the registration page after registration closes on January 14.
- Qualifying: open the ianseo page listing every division, select all, copy, and paste it into Paste all scores. Repeat as scores change.
- For each division: start the bracket once every line has shot, tap match winners, check the finalists' seed order, tap shoot-up winners.
- Several commissioners can work at once. Each division is saved separately.

Practice mode, with make-believe teams and random scores kept in one browser: `/lancaster-2027/?demo=1`

## Adding a tournament
The front page features the current big tournament and switches to the next one 3 days after it ends. Finished leagues move to Past leagues and stay online.
1. In `js/events.js`, fill in the event: divisions, roster spots (any number up to 12), scoring, lock time, archer list file and front page wording. For a club or just-for-fun game, add `local: true`.
2. Copy the `lancaster-2027` folder and name it after the event's id (for example `vegas-2027`). Update the title, description and `og:` lines at the top of its `index.html`, which link previews use. Add its preview image in `tools/make-art.py`.
3. Set its status to `ready`, then open the league on its Commissioner tab.

The database rules cover every league, so they don't need changing again. Vegas also needs its own scoring in `js/engine.js` first.
A game with no bracket works too: skip the bracket and only qualifying rank counts.

## Projections
Based on 2026 qualifying scores (`data/scores-2026.json`, from https://info.ianseo.net/26LAC/), or 2025 (`/25LAC/`) for archers with no usable 2026 score. `js/project.js` holds the model. Saving a new archer list on the Commissioner tab recalculates them. To redo the starting list: `node tools/add-projections.mjs`. To read another year's results: `node tools/parse-scores.mjs <year> <saved page text>`.

## Files
- `js/events.js`: league settings (divisions, cuts, roster spots, points, lock time). Add the next event here.
- `js/home.js`: front page. `js/engine.js`: scoring. `js/import.js`: reads pasted lists and scores. `js/store.js`: database. `js/app.js`: pages.
- `data/lancaster-2027.json`: starting archer list. A list saved on the Commissioner tab replaces it.
- Tests: `npm test`, `python3 tests/browser.py`, `python3 tests/live.py` (the last one uses a stand-in for Firebase and doesn't test the real rules).

## Flags
`data/places.json` holds each archer's state or country, read from the Lancaster and Vegas results pages by `tools/make-places.mjs`. It is kept apart from the archer list, so pasting a new list keeps the flags. To correct one, add the archer to `FIX` in that tool, or move the name in the file.
Flag pictures in `img/flags` come from the npm packages `flag-icons` (MIT) and `us-state-flags` (ISC).

## Youth Showdowns
`lancaster-2027-youth/` is a second league page, marked with `parent` in `js/events.js`. It has its own archers, teams, scores and Commissioner tab, never shows on the front page, and opens only for people in a Youth Showdown. A Youth Showdown is one whose id starts with `youth-`. The youth list (`data/lancaster-2027-youth.json`) carries past scores: `y` is a Lancaster score, `vg` is `[score, X's, year, out of]` from Vegas, used only when there's no Lancaster score. Pasting the results page on either Commissioner tab offers the other league's scores too. Test: `python3 tests/youth.py`.
