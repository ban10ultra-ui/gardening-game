# PETAL & PAIL

A cozy one-screen gardening game. Tend twelve beds through Spring, Summer
and Autumn: plant seeds, water them every day, harvest what ripens, fill
villager orders, and reach **350 coins** before Autumn ends.

## How to play

1. **Plant** — pick a seed packet in the left panel (or press `1`), then
   click an empty bed.
2. **Water** — choose the watering can (`2`) and click each planted bed.
   Dark soil is watered soil. A bed left dry wilts; two dry days and the
   crop is lost (the trowel, `4`, clears it). Rainy days water everything
   for free.
3. **Sleep** — press `Space` or the Sleep button to end the day. Watered
   crops grow: seed → sprout → bud → ripe. The garden journal summarises
   the night.
4. **Harvest** — ripe beds glow and say READY. Click them with the basket
   (`3`) to pick.
5. **Earn** — deliver the villager order on the right for a bonus, or click
   a basket row to sell a single crop. Spend coins on more seeds (Buy
   buttons in the seed panel).

## The garden

- **Four crops**, each with its own art, growth time and favourite season
  (crops grow half again as fast in season):
  Sunmelon (3 days, loves Spring), Moonberry (4 days, Summer),
  Ember Pepper (3 days, Summer), Cloud Cabbage (5 days, Autumn).
- **Three seasons** of seven days each, with a calendar showing the day,
  the weather (sunny / rainy / windy) and season progress. Light and
  colours turn with the year.
- **Villager orders** — Mira, Tomas, Priya and friends ask for crops and
  pay above market price.
- **Win** by holding 350 coins when Autumn ends; either way the season
  closes with a full garden report.

## Controls

- Mouse: choose tools, beds, seeds, orders and Sleep.
- Keys `1`–`4`: seed packet / watering can / harvest basket / trowel.
- `Space`: sleep (or start the next day from the journal).
- `Enter`: start / garden again. `Esc`: pause. `M`: mute.

## Tech

Plain static files under `game/` — canvas art and WebAudio sounds only, no
network, no build step. `?seed=N` fixes weather and orders;
`?shot=start|play|harvest|end&seed=1` stages the screenshot scenes.
Play locally with `node serve.ts`, then open http://localhost:8080.

## Build notes

The garden is plain browser JavaScript with no build step: `game/index.html`
loads `game/src/main.js`, which wires the world rules, renderer, input and
sounds together on a fixed 1280x720 canvas. Every plant, tool and sound is
drawn or synthesised in code, so the game plays offline from its own files.
Screenshot scenes live behind `?shot=start|play|harvest|end&seed=1`; each one
plays the real rules forward from a seeded garden, which keeps the four
renders repeatable. To hand the entry in, run `node main.ts` with
`MAKEFUN_OUTPUT_DIR` set: it copies `game/` and `screenshots/` out and writes
`dossier.json` beside them.
