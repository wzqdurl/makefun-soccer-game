# Verdant Strikers — Five-a-Side Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/wzqdurl/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/wzqdurl/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Under the lights, five against five, three minutes on the clock. **Verdant Strikers** is a complete, original five-a-side soccer game that runs offline in a desktop browser from its own files: you are the Verdant Rovers in green, against Crimson Coast in red — with a marked pitch, two goals, a scoreboard and a clock, and a match that ends at full time.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no external assets — every sprite is drawn in code and every sound is synthesized with WebAudio.

## How to play

| | |
| --- | --- |
| Move | WASD or Arrow keys |
| Pass / Tackle | X — or click the pitch to pass toward that spot |
| Shoot | Hold Z or Space to charge, release to strike — longer hold, harder and higher |
| Sprint | Shift (drains stamina, shown bottom-left) |
| Pause · Mute | P · M |
| Kick off / Rematch | Enter or click |

- **Passing** picks the teammate best placed in the direction you are running, and leads them so the ball arrives at their feet. Clicking the pitch passes toward that spot — a through ball into space.
- **Shooting** is charged: a tap is a placed finish, a full hold is a rising drive that climbs over the keeper. The power meter shows while you charge.
- **Stamina** matters: sprinting drains it, and a tired player is slower. Ease off and it comes back.
- **Tackling** lunges at the ball carrier — time it right and the ball pops loose. Your teammates press and cover on their own; control switches to the Rover nearest the ball.
- **The keeper** reads shots, dives across his line, and clears upfield when he gathers a loose ball.
- **The crowd** watches from all four stands and erupts — with confetti — when the ball crosses the line. The clock runs for three minutes; at full time you get the result and the match stats: shots, passes, possession and tackles.

## Files

- `game/index.html` + `game/style.css` — the page shell
- `game/src/config.js` — tuning, teams, pitch geometry, AI numbers
- `game/src/random.js` — seeded RNG for reproducible scenes
- `game/src/audio.js` — WebAudio synth: kicks, whistle, crowd, goal horn
- `game/src/input.js` — keyboard and mouse input
- `game/src/players.js` — players, formation, stamina, tackling, switching
- `game/src/ball.js` — ball physics: rolling, rising shots, bounces, goals
- `game/src/ai.js` — teammate runs, opponent decisions, keeper dives
- `game/src/match.js` — the match: kickoff, play, goals, full time
- `game/src/render.js` — pitch, crowd, kits, ball, scoreboard, screens
- `game/src/shots.js` — deterministic `?shot=` scenes for screenshots
- `game/src/main.js` — bootstrap and the fixed-step loop
- `main.ts` — the make.fun hand-in program (Node 22, stdlib only)
- `screenshots/` — real renders of this game, taken with Playwright

## Screenshots

1. Title screen · 2. Mid-match — the Rovers build an attack · 3. GOAL! — confetti over the net · 4. Full time — result and match stats

---

<sub>Entered on [make.fun](https://make.fun/?ref=wzqdurl&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
