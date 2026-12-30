# Pattern the buck

A 3D map puzzle game about how whitetail bucks use the land. Play it at
https://josephdalsey-wq.github.io/word-app/pattern/

- **Puzzles**: find his bed, his food and his route, then hang a stand he will not smell. Eight maps, plus random days.
- **Explore**: change the wind, season and time of day and see beds, food, travel and scent move.
- **Field guide**: fly to a saddle, bench, point, pinch and other terrain, in 3D and as contour lines.

The maps are made up, and how much each factor counts is a judgment call. Sources are linked in the game.

## Files

- `index.html`, `game.js`: the page, the 3D maps and the game
- `woods.js`: the maps and the deer rules (bedding, feeding, travel, scent, scoring)
- `buck-small.json`: the small 3D buck

To run it locally, serve the folder, for example `python3 -m http.server`.
three.js and the fonts load from public CDNs.
