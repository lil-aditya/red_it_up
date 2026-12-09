# Wick

A daily chain-reaction puzzle for Reddit, built on Devvit Web.

Every night a lake fills with lanterns, and you get a few matches. Strike a lantern and its flame jumps to the lanterns around it, each kind in its own way. Light as many as you can before your matches run out. Each night has a **par**: the most lanterns it's possible to light, computed exactly. When you finish, you see where everyone else struck their matches.

**Play it:** [r/WickLanterns](https://www.reddit.com/r/WickLanterns/) · [tonight's post](https://www.reddit.com/r/WickLanterns/comments/1ygcqtw/wick_3_wednesday_dec_9_glow/) · [app listing](https://developers.reddit.com/apps/wick-lanterns)

## How to play

- Tap a lantern to see how far its light would spread. Tap it again (or **Strike**) to light it.
- Strikes are final, and only your first night counts.

| Lantern | When lit |
| --- | --- |
| Paper | lights the lanterns beside it |
| Star | lights the four diagonal lanterns |
| Sky | rises, lighting every lantern above it |
| Double wick | needs flame from two different lanterns (or a match), then acts like paper |
| Soaked | never lights |

The week gets harder:

| Day | Name | Matches | New |
| --- | --- | --- | --- |
| Mon | Glimmer | 2 | Paper and star lanterns; every lantern can be lit |
| Tue | Flicker | 2 | Soaked lanterns |
| Wed | Glow | 2 | Sky lanterns |
| Thu | Flare | 2 | Double wicks |
| Fri | Blaze | 3 | Everything together |
| Sat | Beacon | 3 | More double wicks |
| Sun | Festival | 3 | The biggest night |

## Reddit features used

- **Daily posts:** a scheduler job posts each night at 00:01 UTC. Installing the app posts tonight's straight away, and moderators get a subreddit menu item to post it by hand.
- **Community reveal:** finished players see a glow map of where everyone struck, a score histogram, how many people struck exactly the same lanterns, and tonight's top players with their avatars.
- **Streaks:** tracked per user. Only tonight's post keeps a streak alive. Older posts stay playable as an archive.
- **Score comments**, following Reddit's rules: the player taps *Comment my result* to post it themselves. Score-only replies go under one pinned "lantern log" comment; adding a note makes it a top-level comment. The comment never shows where they struck.
- **Join the subreddit:** a separate, optional button.
- **Logged-out players can play.** A finished or half-played night is credited to the account after logging in.
- **Feed card:** the inline card shows tonight's board and live counts. It only reacts to taps on its button, so there are no scroll traps.

## Develop

Needs Node 22.12 or newer.

```bash
npm install
npm run preview      # local preview with a mock Reddit, at http://localhost:5200/splash.html
npm run test:unit    # lantern rules, solver, generator and server logic
npm run test:types && npm run lint
npx tsx scripts/gen-report.ts 28   # quality report for the next 4 weeks of boards
```

Preview query options (on `splash.html` or `game.html`):

- `?date=2026-12-10` shows another night.
- `&crowd=40` simulates 40 earlier players.
- `&finish=par` jumps straight to the results.
- `&user=name` plays as a fresh player.
- `&anon` plays as a logged-out visitor.

Run it on Reddit:

```bash
npx devvit login
npm run dev          # devvit playtest: installs to your test subreddit, live reloads
npm run deploy       # type-check, lint, then devvit upload (does not publish)
```

After installing, use the subreddit's mod menu item **Post today's Wick lanterns** if no post appeared.

The app is registered as `wick-lanterns`. To run your own copy, pick a new name and change `name` in both `devvit.json` and `package.json`. App icons must be under 500 KB.

## How it works

- `src/shared/puzzle.ts`: lantern rules, the cascade simulation (wave by wave, for animation), and an exact solver. The solver tries every set of strikes and computes how far the light spreads. Order never matters because lit lanterns only ever add flame. The seeded daily generator keeps a board only if:
  - every match matters;
  - no single strike lights most of the board;
  - on harder days, always taking the biggest-looking strike falls short of par;
  - only a small share of strike sets reach par.
- `src/server/core/game.ts`: strike-by-strike progress (a reload can't undo a strike), crowd stats, streaks, the leaderboard, and guest-night adoption. It is written against a small Redis interface, so tests and the local preview run the same code on an in-memory store.
- `src/server/routes/`: `/api/*` endpoints for the game, plus the scheduler, trigger and menu handlers.
- `src/client/`: React and SVG. `splash.tsx` is the inline feed card; `game.tsx` is the expanded game and results view.
- `tools/preview/`: the local preview server, a mock Devvit client, and a player simulator. Not shipped.
