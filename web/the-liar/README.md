# The Liar

A bluffing game for 3 to 8 colleagues, in the browser. Everyone gets the same secret word and takes turns to draw it (**Draw**) or to say a word about it (**Words**), or gets the same secret time to stop a hidden clock at (**Time**). One of you doesn't know it and is bluffing. Find the liar.

Play at https://play.orcavalley.com/the-liar/.

## How to play

1. One person types their name and clicks **Host a room**. They get a 4-letter room code and click **Copy invite link**.
2. Friends open the link, type their name and click **Join room**. The game needs at least 3 players.
3. The host picks the settings and clicks **Start game**.

**Your card.** Everyone gets a secret word and its category, except one player: **the liar**, who only sees the category. Cards are hidden behind **Hold to see your card**, so the person next to you can't read your screen. Press **I'm ready** (or wait 15 seconds).

**Draw** (host setting). Players take turns adding to one shared drawing, in a random order that stays the same for all 3 rounds. The liar is never first, so there's always something on the paper before they draw. Everyone draws in their own colour and watches each line appear live. You get a chime and a buzz when it's your turn.

- **One line** (host setting): pen down, draw, lift. You have 15 seconds to start and 10 seconds for the line.
- **Free draw** (host setting): as many strokes as you like for 5, 8, 12, 15, 20 or 30 seconds. Finished early? Press **Done drawing** and the turn moves on.

Draw enough to prove you know the word, but not so much that the liar can work it out.

**Words** (host setting). The same turns and rounds, but instead of drawing you type a word about the secret word (one or two words, 20, 30, 45 or 60 seconds). Everyone sees it on a board with a row per player and a column per round. You can't use the word itself, a word made from it (*teapot* for *tea*) or the main part of a two-word answer (*cricket* for *cricket bat*), and you can't repeat a word someone already said. Run out of time and your turn shows as **passed**. The liar's words are never checked against the secret word, so a refusal can't tell them what it is (and if they happen to type it, it simply counts).

**Time** (host setting). Instead of a word, everyone gets a secret time to the hundredth of a second, like **6.71 s** (somewhere from 3 to 12 s). The liar only gets a whole-second range 6 seconds wide that it sits inside, like **3 to 9 s** (the target can be anywhere in the range). Everyone presses **Start** at their own pace, counts in their head and presses **Stop**. No clock is shown. A row of name chips shows who hasn't started and who is counting; who is **done** only shows once you've stopped yourself, so nobody (the liar especially) can stop when the others do. When everyone has stopped (or the time runs out; anyone who didn't stop shows under **No stop**), everyone's stop goes up as a pin on one timeline of seconds and you get **60, 120 or 180 seconds** (host setting) to talk it over, then the vote. **Ready to vote** cuts the talk short. The result adds the target line and the liar's range to the timeline, and ranks everyone by how close they got (how many seconds early or late, and Spot on / Close / A bit off / Way off). There's no last chance in Time (the times already give the target away), so a caught liar is simply caught.

**Ready to vote.** Anyone can press it at any time. When everyone but one has pressed it, the drawing stops and the vote starts. Otherwise the vote starts after round 3.

**The vote.** Pick who you think the liar is (45 seconds). Point at a name to see only that player's lines (or words). The most votes is accused; a tie accuses nobody.

**Last chance** (Draw and Words). If the liar is accused, they pick the secret word from 12 options in its category (10 seconds). Pick right, and they steal the win.

**Points.**

| What happened | Points |
| --- | --- |
| Liar caught (and can't name the word) | 2 to everyone else |
| Liar gets away (wrong person accused, or a split vote) | 3 to the liar |
| Liar caught but names the word | 2 to the liar |
| You voted for the liar | 1 extra, whatever happens |

After each game everyone sees the word, the liar, who voted for whom and the points, and can **Replay drawing** (line by line, in the order it was drawn) or **Save picture** as a PNG (in Draw; in Words the board stays up). The host clicks **Next game** (a new word and liar, never the same liar twice running) or **Change settings**.

## Words

2,486 words in 35 categories, all things you can draw: Food, Desi food, Drinks, Fruit & veg, Animals, Birds, Sea life, Bugs, Office, Home, Kitchen, Clothing, Sports, Cricket, Transport, Jobs, Places, Pakistan, Nature, Tech, Music, Tools, School, Fantasy, Space, Celebrations, Body, Feelings, Toys, Actions, Symbols, Landmarks, Garden, Street and Desi home. The host can play all of them or pick categories.

A room never repeats a word, and a room remembers the last 700 words it used. Words live in the database; their source is `server/src/data/liar-words.js`. Add a word to the right category, then run `node scripts/build-decks.mjs --new the_liar`. The tests check for duplicates.

## When connections misbehave

- **Refresh or close and reopen:** rejoin with the same code and name and you get your seat, your card and the drawing back.
- **Two people with the same name:** the second becomes "Sara 2". A seat is only taken over by the same browser tab (after a refresh), the same Google account, or once the original seat has gone offline.
- **Closing the tab** leaves the room straight away. If it was your turn, the turn moves on.
- **Away:** someone the server hasn't heard from for 9 seconds is shown as Away: their turns are skipped and they don't count towards "Ready to vote" or the vote. They come back as soon as their connection does.
- **Dropped connection:** the page reconnects by itself to the same seat. If the host leaves, the room passes to another player.
- **Joining mid-game:** you watch the drawing (no card, no vote) and play from the next game.

## How it works

**Rooms run on the server** (`server/src/games/liar.ts`, one Durable Object per room): it picks the word and the liar, sends each player only their own card, relays every line live and counts the votes. It checks everything that arrives: only the current drawer's ink counts (cleaned and kept inside the sheet), only the current player's word counts (checked against the rules above), votes must be for another player in the game, and only the accused liar can guess, from the 12 options. Nobody's browser receives the word or who the liar is before the result unless they're allowed to see it.

The drawing is an 800 × 600 sheet scaled to each screen, so lines land in the same place on a phone and a monitor.

| File | What it does |
| --- | --- |
| `index.html` | Screens and sheets |
| `style.css` | All styling (tokens and font shared with the other games) |
| `server/src/data/liar-words.js` | The word list |
| `server/src/data/liar-pairs.js` | Close-word groups for "The liar doesn't know" |
| `js/engine.js` | Game rules: picking words and the liar, turn order, "Ready to vote", tally, points, cleaning ink, checking typed words (`clueProblem`), chat checks. No network or DOM; the server uses it |
| `js/sketch.js` | The drawing: pen, live strokes, highlighting a player, replay, PNG export |
| `js/app.js` | Rooms, phases and screens |
| `js/cloud.js` | Re-exports the shared sign-in (`web/shared/cloud.js`) |
| `test/engine.test.mjs` | Rules tests: `node test/engine.test.mjs` |

Stats and crew scores (games, points, liars caught, times as the liar, times got away, right votes) are saved by the server; Google sign-in is optional.

## Testing

- Rules: `node test/engine.test.mjs` (or `npm test`). It checks the word list (size, no duplicates, every category big enough), word picking without repeats, the liar's options, turn order (liar never first), the liar never repeating, the vote threshold, tallies and ties, every outcome and its points, cleaning ink from the network, and the Words game's checks (the word itself, words made from it, repeats, length).
- Browser tests (multi-player, via Playwright) covered: joining and the 3-player minimum, one-line and free-draw turns, the drawing being identical in every browser, hold to peek, vote now, all three outcomes, replay and save, next game, refresh mid-game, the drawer leaving mid-turn, rejoining, joining mid-game as a spectator, forged ink, votes and guesses (ignored), a dropped connection, Away players being skipped, same names, the host leaving, light and dark themes, and phones. Open the game with `?debug` to expose its state as `window.__theliar` for such tests.
- Locally: From the repo root: `npm run dev`, then open `http://127.0.0.1:8787/the-liar/` in three windows with different names.

## Known limitations

- **Crew scores are keyed by player name;** use the same name each time.
