# TIDELINE ATLAS

[![rank](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![entry rank](https://make.fun/badge/best-open-world-game-20261224-0000/srakart28/tideline-atlas/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![entry reward](https://make.fun/badge/best-open-world-game-20261224-0000/srakart28/tideline-atlas/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

**Chart a drowned coast on foot and by wind-cart: 5 regions · 14 named
landmarks · 9 chained quests · full route map.**

An original open-world game built for the
[make.fun best open world game bounty](https://make.fun/bounty/best-open-world-game-20261224-0000).
The coast drowned in one night. You are the cartographer sent to draw it
again — walk the white salt pans, sail a wind-cart over the amber dunes,
light the channel beacons, and turn the Broken Tidegate before the monsoon
rain band walks the shore.

## The world

- **5 visually distinct regions** — Mangrove Reach (teal), Saltmere Flats
  (white/pink), Basalt Crown (black/red), Amber Dunes (amber) and Flooded
  Ruins (blue/grey), each with a named banner when you enter it.
- **14 named landmarks** — Rootmother Shrine, Whispering Reeds, Tidal
  Market, Salt Widow Spire, Obsidian Ford, Keelbone Observatory, Cinder
  Bell Tower, Dune Cartwright Yard, Gullwing Lighthouse, Mirror Causeway,
  Broken Tidegate, Sunken Library, Monsoon Watch and Chartmaker's Cairn.
  Each is drawn distinctly, labelled in the world and on the map, and
  charting one raises your chart completion percentage.
- **A route you can follow** — one raised causeway spine links every
  region, with side spurs, brass route stones, a live minimap and a full
  route map (M / Tab) showing regions, all 14 landmarks, the quest route
  polyline, a legend and chart completion.
- **Cross it your way** — on foot (wade shallows, sprint on stamina) or by
  **wind-cart**: press E to board, sail faster with a billowing sail and
  dust/wake trail, but deep water stops the cart cold — find a causeway.

## The 9 chained quests

1. **A Blank Atlas** — meet Mara Venn, chart broker of the Tidal Market.
2. **Scattered Coastline** — recover 3 chart fragments from the salt pans.
3. **The Salt Widow Pays** — deliver them to Ibo Salt at Salt Widow Spire.
4. **Light the Channel** — light 3 beacons (Reeds, Ford, Gull).
5. **A Handle for the Tidegate** — fetch the crank handle from the
   Dune Cartwright Yard.
6. **Turn the Tidegate** — fit the handle and turn the great crank.
7. **The Checkpoint Route** — ride 4 checkpoints to the Gullwing Lighthouse.
8. **Three True Sights** — survey 3 bearing points across the coast.
9. **Leave a Stone** — finish the chart and earn your grade at the Cairn.

Eight named NPCs with roles and dialogue stand at the landmarks. The quest
tracker HUD shows the objective, distance and compass bearing; a brass
arrow at your feet and a star on the minimap point the way.

## Systems

Chart fragments and brass tokens to collect, stamina sprinting, a day
cycle tint, a moving monsoon rain band, birds and ambient particles,
synthesised WebAudio (wind, bells, chimes — no audio files), title /
how-to screen, pause, and a completion screen with stats and a grade.

## Controls

| Key | Action |
| --- | --- |
| WASD / Arrows | Walk · steer the wind-cart |
| Shift | Sprint (stamina) |
| E | Talk · collect · light · mount / dismount cart |
| M or Tab | Full route map |
| Space | Ring the astrolabe (ping quest marker) |
| P / Esc | Pause |
| N | Mute / unmute |
| R | Restart the chart |
| Mouse | Click to set a waypoint ping |

## Play it

Static files, no build step, no network: open `game/index.html` in desktop
Chrome, or run `node serve.ts` and open the printed URL. Screenshot scenes
are staged deterministically with `?shot=cover|map|quest|cart`.

## Structure

`game/src/` splits the game by job: `config.js` (world data), `world.js`
(terrain/water/props), `state.js` (rules), `quests.js` (the 9-quest chain),
`render.js` (world art), `hud.js`, `map.js` (minimap + full map),
`audio.js`, `input.js`, `shots.js` and `main.js`. `main.ts` hands the game
in for make.fun: it validates the entry is offline, copies `game/` and
`screenshots/` to the output directory and writes the dossier.
