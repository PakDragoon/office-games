# Lettuce Party

A multiplayer five-letter word game for up to 5 players. Everyone gets the same word, and you can watch the others' colored tiles fill in live, without seeing their letters.

## How to play

1. One person types their name and clicks **Host a room**. They get a 4-letter room code.
2. They click **Copy invite link** and send it to up to 4 friends (or just tell them the code).
3. Friends open the link, type their name, and click **Join room**.
4. The host clicks **Start game**. The round keeps going until everyone has solved it or run out of guesses. The results then show the word and a ranking. By default the first person to solve it wins; in the lobby the host can switch to **Fewest guesses** instead, where time only breaks ties.
5. Between rounds, the host clicks **Play next round** or **End game**. Ending the game shows the final standings, with **Rematch** (same settings) and **Change settings** (back to the lobby).

After each round, the results show the word's meaning (from the free [Free Dictionary API](https://dictionaryapi.dev/)) and a **Share my result** button that copies an emoji grid.

Before starting, the host picks:

- **Who wins a round:** first to solve it (default), or fewest guesses with time breaking ties.
- **Rounds:** unlimited, 3, 5 or 10. After the last round, the final standings appear automatically.
- **Time limit:** none, or 1, 2, 3 or 5 minutes per round. Anyone still guessing when time runs out is marked "Out of time".
- **Hard mode:** every revealed hint must be used in later guesses.
- **Crew name** (optional): saves all-time scores, see below.

During a round, the host can also click **End round** to stop it for everyone, for example if someone walked away.

Scores carry over for every round played in the same room: wins, rounds solved, average guesses and fastest time, plus a list of past words. On wide screens they show beside your board; on phones and tablets, tap **Scores** in the top bar.

If someone's page refreshes mid-game, they can rejoin with the same code and the same name and get their board and scores back.

## Accounts, stats and saved scores

- **Sign in with Google** from the gear icon (home, lobby or in-game). Guests play without signing in and still get their own stats in this browser's guest account.
- **My stats** (Settings): rounds played, rounds won, average guesses, current and best win streak, fastest solve, a guess-count chart, and your favorite opening word. The server saves every player's results.
- **Crews:** in the lobby, the host can type a crew name (for example `office-squad`). Every round played under that name is saved and adds up across rooms in the scoreboard's **All time** table.
- **Preferences** (this device only): sounds, high-contrast colors, and sharing anonymous usage stats.

Google sign-in uses the Firebase project `wordle-party-81870` (Auth only); stats and crews are stored by the server.

## Analytics (traffic and game stats)

Lettuce Party can send anonymous usage stats to Google Analytics through the Firebase project: visitors, daily and monthly users, countries, devices, time on site, plus these game events:

| Event | When | Details sent |
|---|---|---|
| `room_created` | someone hosts a room | |
| `room_joined` | someone joins a room | |
| `game_started` | the host starts a game | players, rounds setting, timer, win rule, hard mode, crew |
| `round_finished` | a round ends (host only) | players, how many solved, round number, win rule, hard mode |
| `round_played` | each player's own round | solved, guesses |
| `game_finished` | a game ends | rounds, players |
| `share_result` | someone taps Share my result | |
| `login` | someone signs in with Google | |

No names, room codes or words are sent. Players can turn it off in Settings → "Share anonymous usage stats" (the switch appears once Analytics is set up). Ad blockers also block it, so real numbers are a bit higher than what you see.

Analytics is off for every office game until a `measurementId` is set in `firebaseConfig` in `web/shared/cloud.js` (see the open to-dos in `HANDOFF.md`).

## Run it locally

From the repo root: `npm run dev`, then open `http://127.0.0.1:8787/lettuce-party/` in a few windows with different names.

## How it works

**Rooms run on the server** (`server/src/games/lettuce.ts`, one Durable Object per room): it picks the secret word, checks every guess and works out the colors. Players other than the guesser only ever receive color patterns; letters and the secret word aren't sent until the round ends. The four dailies (Classic, Counts, Word ladder, Hot & Cold) also run on the server (`server/src/daily/lettuce.ts`).

## Customizing

- **Word list:** the server checks every guess, so the lists are bundled into the Worker. The secret word comes from `words/answers.txt`, about 1,900 everyday 5-letter words from [SCOWL](https://www.npmjs.com/package/wordlist-english) (sizes 10, 20 and 35, no proper nouns, plurals and -ed/-ing/-er forms left out). A guess is accepted if it's in `words/valid.txt`, every 5-letter word from SCOWL and [`an-array-of-english-words`](https://www.npmjs.com/package/an-array-of-english-words) (about 12,600). Rebuild both with `node tools/build-words.mjs` (downloads the sources into the git-ignored `tools/.cache/`). Answers don't repeat within a room until every possible answer has been played. Swear words, slurs and other offensive words are never picked as the answer, though they can still be typed as guesses. The server combines `BLOCKED_ANSWERS` in `js/words.js` with the public [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words) list; add words to `BLOCKED_ANSWERS` to block more. The host can also untick **Only accept words from the word list** in the lobby to allow any 5 letters.
- **Player limit:** change `MAX_PLAYERS` at the top of `server/src/games/lettuce.ts` and `js/app.js`. Above 5, add a `--p5` color in `style.css` and a matching `.rival.c5` rule for each extra player.
- **Colors and fonts:** all in the `:root` variables at the top of `style.css`, with separate dark-mode values below them.
