# The Ninth Ledger

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Lightbeteceh/best-card-game-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Lightbeteceh/best-card-game-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**A lane-duel card game against the Archivist.** Shelve vivid specimen
cards on three shelves, then every shelf clashes at once — the higher
total deals the difference as damage, ties strike off both sides, and
winning cards stay but wear down. 20 original cards in 4 colour-coded
houses, 6 keywords printed on every card, same-house synergy, an AI that
searches every legal placement, 3 difficulties, seeded replays,
synthesized sound, mouse + full keyboard play, fully offline.

Built for the Make.fun bounty **best-card-game-20261218-0000**
("Make the best card game", $100, deadline 19 Dec 2026 00:00 UTC).

## Play

Open `game/index.html` in a desktop browser. No build step, no network
requests, no dependencies — fonts, art and sound are all local or
synthesized in code.

- **Mouse:** click a card in hand, then a highlighted shelf. End turn to clash.
- **Keyboard:** `1–7` pick a card, `A`/`D` choose a shelf, `Enter` shelve,
  `T` end turn, `H` rules, `M` mute.
- Three difficulties: Apprentice (blunders), Archivist (exact search),
  Grand Archivist (46 life, deeper search). Opening hand may be redrawn once.
- Every duel is seeded; the seed is shown on the table and the final
  account, so any game can be replayed card for card.

## Rules in brief

Both sides hold 36 life and a 30-card deck of 20 original specimens in
four houses (Ink, Brass, Glass, Thorn). Ink refills each round (3 rising
to 6); the lead alternates. At most two cards per shelf; same-house
neighbours grant +1 power. Keywords: SURGE, ECHO, HEX, GUARD, PIERCE,
SIPHON — printed on every card. Winning cards stay shelved but wear by
2 power; deadlocked shelves strike off both sides. Reduce the Archivist
to zero, or stand higher at the closing bell after round 14.

## Layout

- `game/` — the playable static game (`index.html`, `style.css`,
  `cards.js`, `engine.js`, `app.js`, `fonts/`).
- `game/engine.js` — pure rules + AI, no DOM. The browser and the Node
  balance simulator run the identical file.
- `test/unit.mjs` — engine assertions. `test/simulate.mjs` — AI-vs-AI
  balance runs (240 games per pairing).
- `screenshots/` — `1-title`, `2-table`, `3-win`, `4-loss` JPEGs (1280×800), rendered
  from the game's own code (`?scene=title|table|win|loss&shot=1` stages
  real engine states reached by playing real rounds).
- `main.ts` — Node 22 entry point; copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` with the vendored `vendor/makefun-game.ts`
  (copied unchanged from the official kit).

## Balance (measured, AI vs AI, 240 games each)

- Exact AI vs exact AI: first player wins 53.8%, ~6.9 rounds.
- Exact AI vs Apprentice: 79.2%. Exact AI vs Grand Archivist: 25.0%.

## Credits

Game design, names, card art (hand-drawn SVG paths) and synthesized
sound are original to this entry. Typefaces: Playfair Display and
Montserrat, both under the SIL Open Font License 1.1, bundled in
`game/fonts/`.

## License

MIT — see `LICENSE`.
