# Dragcoin Arena

**Every monster that falls joins the side that beat it. Protect your best, or bait theirs.**

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/adisyabismaf-hash/dragcoin-arena/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/adisyabismaf-hash/dragcoin-arena/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

An entry for the make.fun bounty [Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).

![A battle: a fallen Magmaw switches sides](screenshots/1-cover.jpg)

## The hook

When a monster is knocked out, it doesn't go to the graveyard. It goes to the hand of whoever beat it, at 50% HP, and that side can play it right away. Every attack is a choice: kill their best monster and take it, or hold back so your own best one isn't the next to change sides.

## How to play

- Energy: +3 a turn, unused energy stays banked (up to 10). Cards cost 1 to 9.
- Six slots a side. The three front slots guard the back slot in their lane.
- At the end of your turn your monsters strike in SPD order: ATK × element bonus − DEF/2.
- Five elements in a cycle: Water > Fire > Wind > Earth > Thunder > Water. A hit on the element you beat does +15%; the reverse does −15%.
- 15 magic cards (Shield, Mirror, Freeze, Rally, Decoy and more). Each is cast once and then burns.
- Red dashed arrows show where each rival monster will strike next.

Controls: mouse to pick a card and its target, Space or Enter to end the turn, Esc to deselect.

## The journey

- 100 monsters (per element: 10 R, 6 SR, 3 SSR, 1 Legendary), each with a hidden ability you unlock in Training.
- An overworld with five stadiums. Each owner plays one stadium rule. Win their badges to face the Grand Champion in the Main Hall.
- Lose a road duel and that road is chained shut (PATH BLOCKED) until you use a Trail Pass.
- Dragcoin: buy potions, gear and magic in The Dragon's Hoard, or try the summon gate (pity counters are saved).
- Bag and deck: every card you own sits in a 50-card bag. The deck screen (from the Bag or before a fight) picks 12 of them; AUTO fills it with your strongest.
- Training: EXP, hidden abilities, merging duplicates, gear, and a potion button for fainted monsters.
- Three save slots plus an autosave, with .json export and import. Nothing leaves your machine.

## Run it

The game is `game/`: static files with no build step and no network. Serve it locally and open it in a desktop browser:

```
node tools/serve.ts
```

Then open http://127.0.0.1:8123. Node 22, standard library only.

- `node main.ts` writes `dossier.json` for the judge (with `MAKEFUN_OUTPUT_DIR` set to an output folder).
- `node tools/sim.ts` runs AI-vs-AI battles to check balance.
- `node tools/smoke.ts` plays through battles, the summon gate and save/load in headless Chrome.
- `node tools/shoot.ts` renders the four screenshots.

## License

MIT, see [LICENSE](LICENSE). `vendor/makefun-game.ts` is the make.fun library, unchanged.
