# Thulla

The Pakistani card game, for 2 to 8 friends in the browser. Get rid of all your cards. If you can't follow suit, hit someone with a thulla and they pick up the whole trick. The last player holding cards loses.

Play at https://play.orcavalley.com/thulla/.

## How to play

Everyone sits around the table with their own colour, and you're always at the bottom. Each player is a little face, tinted in their own colour, that reacts to how many cards they hold: grinning when nearly out, worried and sweating with 13 or more, shocked for a moment after a thulla, and wearing sunglasses once safe. A bar under each player shows the danger at a glance (green, amber, red). Tap 💬 for quick chat (Shabash!, Uff yaar, Jaldi khelo, Ye lo thulla! and more), shown as a bubble over your seat. Cards land in front of whoever played them; a glowing ring shows whose turn it is (and counts down if the timer is on). Your playable cards are outlined green, cards you can play early are outlined amber, and the rest are dimmed.

1. One person types their name and clicks **Host a room**. They get a 4-letter room code.
2. They click **Copy invite link** and send it to up to 7 friends (or just tell them the code).
3. Friends open the link, type their name, and click **Join room**.
4. The host picks the settings and clicks **Start game**.
5. After each round, the host clicks **Play next round** or **End game**. Ending the game shows the final standings, with **Rematch** (same settings) and **Change settings** (back to the lobby).

During a round, the host can click **End round** to stop it for everyone (nobody loses that round).

If someone's page refreshes mid-game, they rejoin automatically, or can rejoin with the same code and name, and get their cards back. Someone who joins while a round is running watches it and is dealt in next round.

## Rules

- One standard 52-card deck is dealt out completely, one card at a time starting with the player after the dealer. When it doesn't divide evenly, the players right after the dealer get one card more. The dealer moves one seat each round.
- Whoever holds the **Ace of Spades** leads the first trick, and must lead it. This happens every round.
- Play goes clockwise. You must follow the suit that was led if you can. Ace is high.
- **First trick:** if you have no spades, play any card. It isn't a thulla; the trick is just discarded.
- **Everyone follows suit:** the trick is discarded face down, and whoever played the highest card of the led suit leads next.
- **Thulla:** after the first trick, if you can't follow suit you play any card. The trick stops right there (players after you don't play), and whoever played the highest card of the led suit picks up every card in the trick and leads next.
- **Getting out:** you're safe once a trick is finished and you have no cards left. Players are ranked in the order they get out.
  - If you play your last card and it's the highest of the led suit, and then someone gives a thulla, you pick the trick up and you're back in.
  - If your thulla is your last card, you're safe.
  - If the player who should lead next is already safe, the next player clockwise who still has cards leads.
- **Giving up:** when only two players are left, either of them can tap **Give up**. They take the loss straight away, the other player takes the next finishing place, and the round summary and history say "gave up".
- **Losing:** the last player still holding cards loses the round. If the final clean trick empties everyone's hands at once, whoever played the highest card loses, since they would have had to lead.

### Optional: play early

If the host turns this on in the lobby: once a trick has been led, anyone can throw in a card of the led suit before their turn comes (you can't give a thulla early). Your card shows on the table with an "early" tag, and the turn carries on in order, skipping you.

The risk: if a player you jumped ahead of (someone seated before you who hadn't played yet) then gives a thulla, **you** pick up the trick instead of whoever played the highest card. If several people jumped that player, the first one to jump picks it up. Players seated after you aren't affected by your early card.

### Optional: taking the next player's cards

If the host turns this on in the lobby: on any of your turns, before you play your card, you can ask the next player for their whole hand. They have 15 seconds to answer.

- **Give my cards:** all their cards go into your hand, they're safe in the next finishing position, and you still play your turn (following suit with your new hand if a trick is under way).
- **Decline** (or no answer in time): nothing changes and you play normally. You can ask once per turn.

You can't ask when only two players are left, or if the next player already played early in this trick.

### Settings (host, in the lobby)

- **Rounds:** unlimited, 3, 5 or 10. After the last round the final standings appear automatically.
- **Turn timer:** off, 15, 30 or 60 seconds. When time runs out, a card is played for you: the lowest card of the led suit if you can follow, your lowest card if you're leading, or your highest card if you can't follow (a thulla).
- **Play early** and **Take the next player's cards:** see above.
- **Crew name** (optional): saves all-time scores, see below.

If the timer is off and it's an offline player's turn, the host gets a **Play for them** button after 30 seconds.

### Scoring

Each game counts how many times each player lost a round and their finishing positions. **Fewest losses wins the game**; ties go to the better average finishing position. The scoreboard (beside the table on wide screens, behind **Scores** on phones and tablets) also shows thullas given and a list of past rounds.

Players named JD or Junaid get a 🍌 after their name everywhere.

## Accounts, stats and saved scores

- **Sign in with Google** from the gear icon. Guests play without signing in and still get their own stats in this browser's guest account.
- **My stats** (Settings): rounds played, times lost, loss rate, average finishing position, thullas given and received. The server saves every player's results after each round.
- **Crews:** in the lobby, the host can type a crew name (for example `office-squad`) and click **Use**. Every round played under that name is saved and adds up across rooms in the scoreboard's **All time** table.
- **Preferences** (this device only): sounds, high-contrast colors (which also switches to a four-color deck: blue diamonds, green clubs), and single-tap play on phones. By default, on a touch screen the first tap raises a card and a second tap (or the **Play** button) plays it, so a stray tap doesn't throw a card. With a mouse, one click plays.

- **Thulla slap:** when you get a thulla, Kaalu the chubby grey cat or Moti the angry hippo pops up showing the back of his hand, winds up, swings in with the palm turning towards you, and smacks it flat against your screen (flash, table shake, "Thulla!" burst, then a paw print left on the glass). Everyone else sees a mini version smack that player's avatar. Choose Random, Cat, Hippo or Off, and tap **Try it** to preview. It's skipped if the device asks for reduced motion.

Tap **?** in the game bar (or **How to play** on the home screen) for a rules summary that matches the room's settings.

## Analytics (traffic and game stats)

Thulla can send anonymous usage stats to Google Analytics through your Firebase project. Once it's set up, you get:
- visitors, daily and monthly users, new vs returning
- countries, devices and browsers
- time on site and pages viewed
- these game events:

| Event | When | Details sent |
|---|---|---|
| `room_created` | someone hosts a room | |
| `room_joined` | someone joins a room | |
| `game_started` | the first round of a game starts (host only) | players, rounds setting, timer, play early, take cards, crew |
| `round_finished` | a round ends (host only) | players, round number, gave up, tricks |
| `game_finished` | the host ends the game | rounds, players |
| `give_up` | a player gives up | |
| `quick_chat` | a quick-chat phrase is sent | phrase |
| `slap_preview` | someone taps "Try it" | cat or hippo |
| `login` | someone signs in with Google | |

No names, room codes or cards are sent. Players can switch it off under Settings → "Share anonymous usage stats". Ad blockers also block it, so real numbers are a bit higher than what you see.

### Turning it on

Analytics is off for every office game until a `measurementId` is set in `firebaseConfig` in `web/shared/cloud.js` (see the open to-dos in `HANDOFF.md`).

## Run it locally

From the repo root: `npm run dev`, then open `http://127.0.0.1:8787/thulla/` in a few browser windows with different names. The rules engine has its own tests (no browser needed): `node test/engine.test.mjs`.

## How it works

**Rooms run on the server** (`server/src/games/thulla.ts`, one Durable Object per room). It shuffles, deals, holds every hand, checks every move and decides each trick (`js/engine.js` has the rules, shared with the server; `js/app.js` draws the table and sends your moves). Each player only ever receives their own cards plus public information: cards on the table, everyone's card count, and whose turn it is. Rated rounds update each player's Glicko-2 rating.

## Known limitations

- Crew scores are keyed by player name, so use the same name each time.

## Customizing

- **Player limit:** `MAX_PLAYERS` at the top of `server/src/games/thulla.ts` and `js/app.js` (8 colors exist, `--p0` to `--p7` in `style.css`).
- **Timings:** `RESOLVE_MS` (how long a finished trick stays on the table), `TAKE_MS` and `STUCK_MS` at the top of `server/src/games/thulla.ts`.
- **Colors and fonts:** the `:root` variables at the top of `style.css`, with dark-mode values below them. Card colors are the `--card-*` and `--suit-*` variables.
