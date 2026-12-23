# customer-menu: source of the diner menu page

- `Main.dc.html`: **the one file to edit.** Template, CSS and script together. The store data is the `STORE` object at the top of the script.
- `photos/`: the 48 compressed sample photos. `menu_photos_map/blobs.txt` maps each photo id to its address inside `Main.dc.html`.
- `static/`, `kill_sw.js`, `favicon.txt`: small files the build adds to the output.
- `build_standalone.js` + `build_minify.js`: the build. Run `npm install` once, then `npm run build`. Output goes to `build/`.

Full instructions, including deploying: `../docs/04-BUILD-AND-DEPLOY.md`.
