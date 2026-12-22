# Whitetail shot trainer

A 3D whitetail buck for learning shot placement, plus two games. Play it at
https://josephdalsey-wq.github.io/word-app/buck/

- **Anatomy**: turn the deer to any angle, from a ground blind or tree stand, and see the organs and bones.
- **Take the shot**: aim with the organs hidden, then find out what you hit.
- **Call the hit**: look at a shot and say what it hit and whether it was fatal.

Switch between archery and firearm, and between fixed and mechanical broadheads.
It is a training model, not a scan of a real deer.

## Files

- `index.html`, `app.js`: the page and the games
- `anatomy.js`: the shape and position of every organ and bone, and what a shot passes through
- `buck-model.json`: the 3D meshes, generated from `anatomy.js`
- `bake.js`: regenerates the meshes after a change to `anatomy.js` (`npm i meshoptimizer && node bake.js`)

The page loads its model with `fetch`, so to run it locally serve the folder, for example `python3 -m http.server`.
three.js and the fonts load from public CDNs.
