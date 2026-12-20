# 🎲 Family Game Night

A phone-friendly web app for playing 23 games online with the kids (22 turn-based, plus real-time Hippo Chomp). Moves sync live between phones, and it sends "Your turn!" notifications.

**Games:** Checkers, Chess, Battleship, Connect Four, Tic-Tac-Toe, Dots & Boxes, Reversi, Mancala, Gomoku, Hangman, Memory Match, Rock Paper Scissors, Word Guess, Pig, Snakes & Ladders, Ludo Race, Crazy Eights, Draw & Guess, Mystery Face, Code Breaker, Hippo Chomp, Tumble Tower, Fix-It Bot.

**Features:** 4-letter room codes, live sync (Supabase Realtime), push notifications + Nudge, quick messages & emoji reactions, computer opponents (Robo / Robo Pro) for 19 games (everything except Hangman, Word Guess, Draw & Guess and Mystery Face), sounds/animations/confetti, badges, streaks, weekly leaderboard, iOS-style light/dark design.

## Use it
Open the GitHub Pages link on each phone → Share → **Add to Home Screen** → pick a name and an avatar. Start a game, send the code, play.

## Project layout
| Path | What |
|---|---|
| `index.html` | The built app (served by GitHub Pages). **Generated — don't edit by hand.** |
| `fonts/` | Fredoka font (SIL Open Font License, see `fonts/OFL.txt`) |
| `src/` | Source: `core.js` (rooms, sync, views), `games1.js` / `games2.js` (the 20 turn-based games), `games3.js` (Hippo Chomp, real-time; Tumble Tower, block-pulling; Fix-It Bot, steady-hand), `moves.gen.js` (shared move rules used by people and bots), `bots.js` (computer players), `extras.js` (push, chat, sounds, badges, scoreboard), `style.css`, `template.html` |
| `sw.js`, `manifest.json`, `icon*` | Service worker (push notifications) and home-screen app files |
| `supabase/` | Database schema and the `fg-notify` edge function (both already deployed) |

## Develop
```bash
python3 build.py          # rebuilds index.html (and test.html)
python3 -m http.server    # open http://localhost:8000/test.html for offline mode with a fake database
```
`node tests/sim.js` plays whole games Robo-vs-Robo and random-taps-vs-Robo with no browser, and fails on any illegal or stuck move.

`test.html` runs entirely in memory (no Supabase). Switch players in the browser console with `ME = {id:'p2',name:'Kid',emoji:'🦄'}; render()`.

## Backend
Supabase project `jwjckgwfhpslrhxfrubw`. Tables: `fg_rooms`, `fg_results`, `fg_messages`, `fg_push_subs`, `fg_config` (private). The publishable key in `src/core.js` is meant to be public; row-level security limits what it can do.
