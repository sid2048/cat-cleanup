# Purrfectly Spotless

A first-person Three.js game: three cats, one home, five minutes until your guests arrive. Four levels, eight cats, random events, a shop, a photo album, trophies and an endless mode.

## Run

```sh
python3 serve.py          # no-cache static server
open http://localhost:8765/
```

No build step or Node needed. It uses native ES modules plus an import map, and Three.js r170 is vendored in `vendor/three/`.

### Play or share without a server

```sh
python3 tools/bundle.py   # -> dist/index.html (~1.8 MB, everything inlined)
```

Browsers won't load ES modules from `file://`, so the top-level `index.html` needs the server. `dist/index.html` is the whole game in one file: three.js, every module, the CSS and the poster image. Double-click it, or send it to someone. The bundler wraps each module in a function and rewrites `import`/`export` into a tiny registry, so it only understands the forms the code uses: `import * as X`, `import { a, b as c }`, `export const|let|function|class` and `export { … }`. It stops with an error on anything else. Re-run it after changing the game.

To host the game instead, upload `index.html`, `src/`, `vendor/` and `assets/` (or just the single file) to any static web host. Saves live in each player's browser (`localStorage`), so there is no backend.

## Controls

| Input | Action |
|---|---|
| WASD / Shift | move / run |
| Mouse | look (click the game to capture the mouse, Esc to pause) |
| 1–6, mouse wheel | switch tool |
| LMB | use tool (hold for roller, broom, spray, laser) |
| E (hold) | pet the cat under the crosshair: it purrs, calms down and makes fewer messes; petting a cat mid wind-up saves the item |
| E (at the bowl) | fill the food bowl |
| E (at the boombox) | start a 🎶 dance party (recharges in 75 s) |
| E (phone / printer) | answer the ringing phone / cancel a runaway print job |
| F | take a photo of the cat under the crosshair (album) |
| T | give a treat to the cat you're looking at (with the Cat Treats upgrade) |
| RMB | clap: shoos nearby cats, and saves an item if a cat is mid wind-up |
| C / Ctrl | crouch (you also crouch or kneel automatically to pet low cats, roll cushions and scrub spills) |
| R | tear off a full lint-roller sheet |
| M | mute |
| Esc | pause (with sound on/off and quit to menu) |

### Phones and tablets

Touch controls switch on automatically on touch devices (or with `?touch=1`; `?touch=0` forces them off). A laptop with a touchscreen switches them on at the first touch, and the keyboard and mouse keep working.

| Touch | Action |
|---|---|
| Left half of the screen | floating joystick: walk; push it all the way out to run |
| Right half of the screen | drag to look around |
| **USE** (big button) | use the tool in your hand; hold it for the roller, broom, spray and laser, and drag it to keep aiming |
| **✋** | pet (hold), fill the bowl, start a party, answer the phone, cancel the printer. The label shows what it'll do |
| 👏 📸 🐟 🧻↻ | clap, photo, treat (with the upgrade), fresh lint sheet (shows while the roller has fur on it) |
| Tool bar | tap to switch tools |
| ⏸ | pause: sound on/off, quit to menu. Switching apps pauses too |

On phones the shift goes fullscreen (Android), the HUD is compacted, the bonus goals fold into a chip (tap it to open), and the game renders at up to 1.5× pixel density with cheaper shadows. Landscape works best; portrait shows a dismissible hint and rearranges the buttons.

## Levels

Each level is its own map with its own cat lineup and events. Win a level (any grade) to unlock the next. Switching level reloads the page and shows a briefing card.

| # | Level | Cats | Events | What's special |
|---|---|---|---|---|
| 1 | 🛋️ The Studio | Mochi, Pixel, Biscuit | phone, storm | the 80s living room + kitchen: CRT corner, sink, dining table |
| 2 | 🛁 Bed & Bath | Duchess, Noodle, Biscuit | toilet paper, storm | bed, nightstands, dresser, wardrobe, sunny window seat; a tiled bathroom with a bathtub cats nap in, a toilet roll, a vanity of toiletries |
| 3 | 🖥️ The Home Office | Pixel, Opal, Tank | printer, storm | desk with an 80s computer (a cat asleep on the keyboard types gibberish and sets off the printer), swivel chair, dot-matrix printer, filing cabinet, bookshelves, daybed |
| 4 | 🌿 The Sunroom | Mochi, Scout, Noodle | bird, fishing, storm | glass walls onto the garden, terracotta tiles, wicker sofa and armchair, hanging egg chair, fish tank, potting bench and plant ladder full of plants |

**The cats** (`CAT_DEFS` in `cat.js`): Mochi the Shedder, Pixel the Gremlin, Biscuit the Picky One, **Noodle the Kitten** (tiny, big head, constant zoomies), **Duchess the Senior** (fluffy, naps all day, sheds heavily, coughs up 🤮 hairballs you scoop and spray), **Opal the Siamese** (colour points, loud, demands attention constantly), **Tank the Chonk** (wide, always hungry; his knock-offs belly-flop the next item off too), **Scout the Hunter** (tabby, prowls and brings you 🎁 gifts: toy mice, socks, leaves…).

**Events** (`events.js`, one every 45–75 s from the level's list): 📞 the phone rings (answer it or the cats get spooked) · ⛈️ thunderstorm (lights dim, rain, lightning; the cats bolt, then zoomies) · 🧻 a cat shreds the toilet roll (clap to stop it) · 🖨️ the printer spews paper until you cancel it · 🐦 a bird lands on the window sill and every cat races over to chatter, then one gets wound up · 🐟 a cat sits on the fish tank and splashes water onto the floor until shooed.

**Room knick-knacks:** perfume (glass + a flowery puddle), alarm clocks (springs and gears that hurt), lotion (squirts), toothbrush cups, photo frames, pen cups (pens everywhere), desk globes, trophies, plus the original glasses, mugs, plates, vases, plants, cassettes, snow globes and puzzle cubes.

## Progress, shop and extras

- **⭐ Stars:** earned per shift from score (÷25), grade (S 40 · A 30 · B 20 · C 12 · D 6) and bonus goals (15 each). Saved in localStorage (`save.js`).
- **Bonus goals:** 3 random per shift (save 2 items, pet every cat, ×3 combo, throw a party, 2 Spotless moments, fill the bowl twice, take a photo, handle an event, scoop 5 poops, no poop outside the box, never step on anything sharp, finish under 30%). Shown at the top left.
- **🔥 Combos:** every cleaning action (rolling, scooping, dustpanning, spraying, dumping) within 4.5 s of the last keeps the combo going; every 3 hits adds ×0.5 to the points (max ×4).
- **🛒 Shop** (`UPGRADES` in `meta.js`): Mega Roller, Big Scoop, Wide Broom, Comfy Sneakers, Cat Treats, Boombox Batteries, Auto-Feeder, Cabinet Latches, Self-Cleaning Litter Box, Robo-Vacuum (roams and hoovers up debris). The ones that act during a shift live in `gadgets.js`.
- **📸 Album:** press F at a cat. Each cat × kind (portrait, napping, loafing, dancing, zoomies, laser hunt, dinner, cuddles, caught in the act, grooming, favourite spot like the TV/keyboard/bathtub, big moments like fishing or a hairball) is a new photo (+15), kept as a thumbnail.
- **🏆 Trophies:** 26 achievements (S grade, every level A or better, ×4 combo, 5 parties, hairball hero, answer the phone, PC LOAD LETTER, Paparazzi…).
- **♾️ Endless:** pick any unlocked level and any 3 cats you've met. No timer: difficulty climbs every minute ("Wave n"), events come faster, best survival time per level is saved.

## The loops

| Mess | Made by | Clean with |
|---|---|---|
| Fur on couch, armchair, cat tree, cat bed | napping cats (Mochi sheds most) | 🧻 lint roller (sheet fills, then press R) |
| Poop in the litter box (and Duchess's hairballs, outside it) | any cat | 🥄 scoop (holds 3), then dump in a 🗑️ trash can. Every poop is a different size and shape (nuggets, logs, bent chains, the odd swirl) and gives off rising stink lines. Left too long (28 s outside the box, 45 s in it), it draws buzzing flies that loop around and land on it, and more join over time. Scoop it and they scatter |
| Poop outside the box + stain | cats refuse a dirty box (Biscuit is pickiest) | scoop, then 🧴 spray & towel |
| Broken glass/mugs/plates + spills | cats swipe items off counters, tables, shelves (Pixel does it most) | 🧹 sweep into a pile, 🧺 dustpan, dump; spray the spill |
| Smashed potted plants: pot shards, dirt clumps, leaves + a dirt patch | cats swipe plants off the plant shelf, bookshelf, side/coffee table, counters | 🧹 sweep, 🧺 dustpan, dump; spray the dirt patch (dirt doesn't hurt to step on, shards do) |
| Toilet paper, paper sheets, gifts | toilet-roll and printer events, Scout | 🧹 sweep, 🧺 dustpan, dump |
| Retro knickknacks: cassette (tape unspools), snow globe (glass, water, glitter), puzzle cube (pops into pieces that hurt to step on) | cats swipe them off any shelf or table | 🧹 sweep, 🧺 dustpan, dump; spray the water |

### The cats want things too

| Need | What happens | Answer |
|---|---|---|
| Attention (Mochi needs it most) | follows you around meowing with a 💕 bubble | pet them (hold E) |
| Hunger (Biscuit is the most food-driven) | eats from the bowl if there's food; if it's empty, follows you with a 🐟 bubble | fill the 🍽️ bowl by the fridge (E). Fed cats calm down |
| Play | | 🔴 laser (tool 6): cats stalk, wiggle and pounce on the dot on the floor. Shine it near a cat that's winding up on a counter and it jumps down to chase it (item saved). Each cat gets bored after a while (Pixel lasts longest) |

**Dance party:** press E at the boombox on the TV stand. A 120 BPM synth-pop loop plays for 16 s, and every cat drops what it's doing (an item it was about to knock off counts as saved) and dances to the beat on the floor in front of the TV, or in place if it's up on furniture. Busy cats join when they're free. Each cat has its own style:
- **Mochi:** a smug half-asleep sway, a loaf bounce and a little disco.
- **Pixel:** overcommits: spins faster and faster then flops on its back and bicycles the air, does jazz hands, moonwalks, and wiggles its butt with a look back at you.
- **Biscuit:** too cool for it for one bar (one paw tapping), then all in.

During the party the speaker cones pump, the TV switches to an aerobics-cat channel, the neon throbs on the beat, and a disco ball drops from the ceiling, throwing dots across the walls, with pink and cyan lights circling. Dancing cats make no messes, and afterwards they're calmer and less demanding. Then the tape needs 75 s to rewind.

**Victory jig:** when a "✨ Spotless!" banner pops, nearby cats that aren't busy do a 3-second jig (Pixel spins and strikes a ta-da pose).

Ignore a demanding cat until its patience runs out (bubble turns red and pulses) and it goes on a revenge spree: one knock-off, often two. Cats step aside instead of walking through you or each other.

**Retro corner:** a walnut-cabinet CRT TV with curved glass, a channel dial and rabbit ears (cats love napping on top of it: it's warm, and its fur gets a "✨ Spotless TV!" banner) playing a fish video with a blue flicker, a VCR blinking 12:00, tapes, a game console with corded controllers, a boombox, a red wall phone with a curly cord by the fridge, a pink neon cat sign over the cat bed, a cat wall clock (heart eyes roll, tail swings, tick-tock, shows your real local time) between the bookshelf and the kitchen, and a poster above the armchair (`assets/poster.jpg`). All in `src/retro.js`.

**Spotless moments:** clearing the last of a mess pops a "✨ Spotless …! ✨" banner with a random pun, sparkles, a fanfare and +25:
- a fur surface rolled completely clean (at least 10 tufts; the two couch seats count as one surface)
- the litter box scooped empty (sparkle-only if you already got its banner in the last 40 s)
- the kitchen floor free of shards and spills (needs at least one broken item's worth of mess)

**Cat voices:** every call is synthesized with moving mouth formants and per-cat timbre: Mochi is deep and raspy, Pixel squeaky and chirpy, Biscuit nasal and whiny. They meow, mew, trill (when you start petting, after a meal, when fed), chatter at the laser dot, make an insistent "mrrOWW" when demanding, yowl before revenge and grumble at a dirty litter box. Each cat purrs at its own rate with an inhale/exhale rhythm, and sleeping cats purr softly when you stand next to them.

**The guests arrive:** survive the shift and the doorbell rings. The cats trot over to the door, the camera turns to watch, and the door swings open onto a lit hallway. Three 80s guests walk in one by one, waving and commenting on the state of the place (from "Wait, you have cats?!" at S to "…is that poop?" at D). They're a big-curls-and-leg-warmers windbreaker fan, a tracksuit-and-shades guest with a high-top fade, and a guest with a side ponytail and a denim jacket. Once they reach the dance floor someone hits play: "woo!", the music, the disco ball, and the cats and guests all dance together. The guests do step-clap, running man, robot, disco point, raise the roof and sprinkler; at S they open with a cheer jump, and at D one of them dances while holding their nose. After 13 s (or click/Space to skip) the grade card slides in on the right and the party keeps going behind it. Losing (mess hits 100%) skips straight to the card.

The mess meter fills as messes pile up. It's game over at 100%. Survive the 5-minute shift to get a grade (S–D). Cats get more active as the shift goes on, and dishes keep reappearing on the counters.

## Code map

```
src/main.js     Game: loop, states (menu/playing/paused/outro/over), aiming raycast, input, combos, photos, end-of-shift rewards, debug API
src/world.js    builds the current level (?level=… or the saved choice) with the kit
src/kit.js      shared level kit: shell, windows, door, rugs, partitions, litter box, bowl, trash, cat tree/bed, plants, slots, lights, collisions
src/levels/     index.js (level list: cats, events, difficulty) + apartment.js, bedroom.js, office.js, sunroom.js
src/events.js   random events (phone, storm, toilet paper, printer, bird, fishing)
src/meta.js     bonus goals, shop upgrades, achievements, photo kinds, star rewards;  src/gadgets.js  feeder, litter bot, robo-vacuum, treats
src/menu.js     main menu tabs (levels, endless, shop, album, trophies, help);  src/save.js  localStorage progress
src/retro.js    80s corner: CRT TV (nap spot, animated screen + light), VCR, console, wall phone, neon sign, cat clock, poster; buildBoombox + buildDisco (used by every level)
src/guests.js   the end-of-shift guests: low-poly 80s rigs, walking in, speech bubbles, beat-synced dances
src/cat.js      CAT_DEFS (personalities + needs), procedural rig + poses, activity brain
                (nap/knock/litter/wander/zoomies/flee/eat/demand/chase/dance + hairball/gift/tp/fishing/bird), revenge, beat-synced dance moves
src/nav.js      grid A* for cats on the floor (elevated spots are reached by scripted jumps)
src/messes.js   fur (instanced), poop (+ stink lines, flies), stains/puddles, shards, knockable items, mess meter weights
src/tools.js    the 6 tools (incl. laser pointer): idle viewmodels (overlay scene) + world-space rigs while in use (roller rolls on the cushion,
                broom sweeps, towel wipes, scoop/dustpan reach out and tip into the trash), petting hand
src/player.js   FPS controller + collision, glass slowdown (keys or the touch joystick)
src/touch.js    touch controls: joystick, look drag, USE / ✋ / clap / photo / treat / sheet / pause buttons, touch wording
src/hud.js      DOM HUD + menus (incl. the spotless banner);  src/audio.js procedural WebAudio SFX + cat voice synth (SHAPES);  src/gfx.js low-poly palette/helpers
```

Balance knobs: level `difficulty`/`shift`/`events` in `levels/index.js`, `COMBO` in `main.js`, rewards and costs in `meta.js`, `CAT_DEFS` in `cat.js` (shed rate, activity weights, litter rate, pickiness, `needs`: hunger/attention rates, patience, laser love/boredom; `vox`: voice and purr; `dance`: party moves and jig), `PARTY` in `main.js` (length, recharge, tempo, dance spots), `OUTRO` in `main.js` (cutscene timing; camera shots and dance spots come from each level's `W.outro` / `W.partySpots`) and `LOOKS`/`LINES` in `guests.js` (outfits, dance spots, moves, what they say), `WEIGHTS` and `FLY_AFTER`/`FLY_EVERY`/`FLY_MAX` in `messes.js`, `SHIFT_SECONDS` in `main.js`.

## Automated playtesting

`tools/cdp.py` is a stdlib-only Chrome DevTools client. Start a headless Chrome with software WebGL on port 9222 first (for example `meta browser.page launch --extra-chrome-arg=--use-angle=swiftshader --extra-chrome-arg=--enable-unsafe-swiftshader`). Then:

```sh
python3 tools/cdp.py goto http://localhost:8765/            # or ?level=bedroom|office|sunroom, &mode=endless&cats=A,B,C
python3 tools/cdp.py eval "$(cat tools/test_tools.js)"      # exercises every cleaning loop
python3 tools/cdp.py eval "($(cat tools/sim.js))(300)"       # idle-shift balance simulation
python3 tools/cdp.py eval "($(cat tools/pose_preview.js))(['sit','loaf','swipe'])"; python3 tools/cdp.py shot out.png
```

Mobile: `CDP_PORT=9471 python3 tools/mobile_test.py` emulates a phone in one DevTools session (screen size, coarse pointer, multi-touch) and plays through real touch events: menus, joystick, look, both thumbs at once, every button, pause/quit, the guests' arrival, end cards, portrait, a tablet and a level switch. It runs about 75 checks, saves screenshots to `/tmp/mob`, and exits non-zero on any failure. `cdp.py` and `mobile_test.py` read `CDP_PORT` (default 9222), so they can drive their own browser (`meta browser.page launch -p 9471 …`).

In the page, `window.game.debug` provides `start()`, `step(sec)`, `lookAt(px,pz,tx,ty,tz)`, `useTool(i,sec)`, `laser(x,z,sec)` and `cat(name)`.
