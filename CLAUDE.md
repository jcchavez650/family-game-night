# Family Game Night — notes for Claude Code

Single-page vanilla-JS web app (no framework, no npm build). Phone-first, with an original toy-box cartoon look (rounded Fredoka font in `fonts/`, glossy pieces, bouncy animations, mascot "Bix"). Owner: JC; players are JC and his kids (ages 7 and 11), each on their own phone.

## Build & test
- **Never edit `index.html` directly.** Edit files in `src/`, then run `python3 build.py`.
- `test.html` (built alongside) uses an in-memory mock DB (`window.FG_MOCK`), so you can test without Supabase. Simulate players by setting `ME` and calling `render()`; `createRoom(id)`, `joinRoom(code)` and `mutate(code, fn)` are globals.
- Headless check: load `test.html` with Playwright, create a room, join as a second `ME`, click around, and assert no `pageerror`.

## Architecture (src/)
- `core.js`: `DB` (Supabase or mock), the room model, `mutate()` (optimistic, version-checked writes with retry), routing (`#/`, `#/r/CODE`, `#/scores`), home/lobby/room views.
- Games register with `reg({id,name,emoji,min,max,blurb,init(n,prev),render(ctx),needs?,score?})`. State lives in `fg_rooms.state` (JSON). `state.winners` is null while playing, `[]` for a draw, or seat indexes.
- `ctx` gives `s` (state copy), `me` (seat), `my` (my turn), `act(fn)` (mutate state), `ui` (local UI state), `el`/`el2` (rebuilt each render), `fixedOnce(key, build)` (persistent area for inputs/canvas so typing isn't interrupted).
- `moves.gen.js`: `G.<id>.move(s, me, mv, nm)` shared move rules (return `false` = illegal). Used by both the UI and `bots.js`. If you change a game's rules, change it here.
- Chess, Battleship (games1.js) and Memory, Rock Paper Scissors, Pig, Snakes & Ladders, Ludo, Crazy Eights, Code Breaker (games2.js) define their `G.<id>.move` right after their `reg()` instead of in `moves.gen.js`. Memory records every face-up card in `s.known` so Robo only remembers what players saw; RPS keeps recent rounds in `s.hist`.
- `games3.js`: Hippo Chomp, the only real-time game. Marble paths are computed from `state.seed` + time on every phone; only eaten marbles are written. Its computer hippos run in the pond loop on seat 0's phone, not in `maybeBot()`. Also Tumble Tower (turn-based block pulling; `ttRisk()` sets how wobbly each block is, the slide-out mini-game decides success on the puller's phone). And Fix-It Bot (turn-based steady-hand game: drag a part along its slot in `FX_PARTS` without touching the sides; success is decided on the player's phone). All three keep their `move()` rules in `games3.js`. Slot shapes were generated so a straight-line drag always hits a wall and no two slots overlap; re-check both if you edit `FX_PARTS`.
- `theme.js`: the original mascot `bixSVG(mood)`, the Hangman balloon scene, Mancala marbles, and Battleship boats (`bsAddBoats` overlays animated boats on the sea grids). Theme styles are at the end of `style.css`.
- `bots.js`: `G.<id>.moves/bot`, plus `maybeBot()` (the human client viewing the room plays the bot's turn). Bot players have `bot: 'easy'|'smart'` and ids starting `bot-`.
- `extras.js`: push (VAPID public key, `enablePush`, `notifyPlayers` → edge function `fg-notify`), messages/reactions (`fg_messages`), sounds (WebAudio), confetti, badges/streaks, and the scoreboard.

## Rules of thumb
- Keep it kid-friendly and simple; big tap targets; works one-handed on a phone.
- Values from other players are text, never HTML (`h()` helper uses textContent).
- Never commit secrets. VAPID private key lives only in the Supabase `fg_config` table.
- Supabase schema changes: add a new file in `supabase/migrations/` and apply it to project `jwjckgwfhpslrhxfrubw`.
