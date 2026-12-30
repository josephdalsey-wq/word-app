# Whitetail trainer

A 3D whitetail game in three parts. Play it at https://josephdalsey-wq.github.io/word-app/buck/

- **Hunt**: find where he beds, feeds and walks, pick a ground blind or tree stand, then take the shot. 300 checked situations on 60 maps from 2 to 1,000 acres, each with its own wind, weather and season, plus brand new ground made on the spot.
- **Scout**: a live map where wind, weather, season and property size change things, plus a field guide to terrain.
- **Shoot**: see-through deer anatomy and two shot placement games, with archery or firearm.

The maps are made up and the deer is a training model. How much each factor counts is a judgment call. Sources are linked in the game.

## Files

- `index.html`: the page. `#hunt` holds the maps (ids start `h-`), `#shot` holds the 3D deer (ids start `s-`)
- `shell.js`: the tabs, and the hand-off from the map to the shot
- `hunt.js`, `woods.js`: the map half, and the maps and deer rules behind it
- `sits.js`: the 300 checked situations
- `shot.js`, `anatomy.js`: the shooting half, and the shape of every organ and bone
- `buck-model.json`, `buck-small.json`: 3D meshes
- `bake.js`: rebuilds `buck-model.json` after a change to `anatomy.js` (`npm i meshoptimizer && node bake.js`)

To run it locally, serve the folder, for example `python3 -m http.server`.
three.js and the fonts load from public CDNs.
