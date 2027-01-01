# Fast Fingers

A typing race for friends. Everyone in the room gets the same paragraph at the same moment: type it first, type it right. Or practise on your own.

**Play:** https://play.orcavalley.com/fast-fingers/ · part of the [office games](https://play.orcavalley.com/)

⌨️ Game idea by [Junaid](https://www.linkedin.com/in/junaid-salman-9a6662208/).

## How it plays

- **Rooms (1 to 8 players):** one player hosts and shares the 4-letter code or the invite link. After 3, 2, 1 everyone types the same paragraph. Lanes above the text show how far everyone is and how fast they're going.
- **A wrong key doesn't move you on.** The character turns red until you hit the right one, so there's nothing to delete. Every wrong key lowers your accuracy.
- **Or keep going past mistakes** (a host setting, and a practice toggle; the daily always uses the rule above): wrong letters show red and you carry on. Backspace fixes the word you're on, Space moves to the next word. Only right letters count towards your speed, and finishers are ranked by speed.
- **Speed** is words per minute, where five characters count as one word.
- **The host's choices:** paragraph length (short, about 30 words; medium, about 55; long, about 100), capital letters on or off, punctuation on or off.
- **A race ends** when everyone has finished. Once the first player is done, the others get 1.5 times the winner's time on top (at least 20 seconds). Whoever hasn't finished is ranked by how far they got. The host can also press **End race now**.
- **Latecomers** watch the race in progress and are in the next one.
- **On your own:** practice with the same choices. No countdown: the clock starts on your first key. Your best speed for each combination of settings is kept in the browser. Enter starts the next paragraph.

## How it works

Plain HTML, CSS and ES modules with no build step, served by the office games Worker.

- **Rooms run on the server** (`server/src/games/fastfingers.ts`, one Durable Object per room). It picks the paragraph, runs the countdown, checks every progress report (it can only go forward, and never faster than a person can type) and sends everyone the lanes.
- Each player's own typing is handled in their browser so keys feel instant; progress goes to the server every half second and straight away on finishing.
- Same reliability as the other office games: refresh and you get your seat and your progress back, a closed tab leaves the room, quiet players are marked Away and not waited for, and a dropped connection reconnects by itself.
- **Practice** runs in the browser with the same engine and never reaches a leaderboard. The **daily** paragraph runs on the server (`server/src/daily/fastfingers.ts`).
- Stats and crew scores are saved by the server. Google sign-in (Firebase Auth) is optional; guests never download Firebase.

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | Screens and styling |
| `server/src/data/fast-fingers-passages.js` | The 178 paragraphs (all original, plain keyboard characters) |
| `js/engine.js` | Settings, cutting a paragraph to length, the capitals and punctuation options, checking keys, speed, accuracy, time limits, ranking. No page or network code; the server and practice both use it |
| `js/app.js` | Rooms, typing, lanes, results, practice, daily |
| `js/cloud.js` | Re-exports the shared sign-in (`web/shared/cloud.js`) |
| `test/engine.test.mjs` | Engine tests |

## Running it

From the repo root: `npm run dev`, then open `http://127.0.0.1:8787/fast-fingers/` in a few windows with different names. Add `?debug` to the address to expose the page's state on `window.__fastfingers` for automated tests. `npm test` runs every engine and server test.

## Adding paragraphs

Add a string to the end of `server/src/data/fast-fingers-passages.js`, then run `node scripts/build-decks.mjs --new fast_fingers`. Keep it to about 100 words in plain keyboard characters, with the first one or two sentences making a good short race (20 to 50 words) and the first few a medium one (45 to 85). The tests check all of this.

## Analytics

Off until a `measurementId` is set in `web/shared/cloud.js`. Events: `room_created`, `room_joined`, `game_started`, `game_finished`, `practice_started`, `login`.
