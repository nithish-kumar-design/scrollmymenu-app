# 04. Build and deploy

## What is where

- `2_Source_Code_Edit_Here/Main.dc.html`: **the single source file.** It holds the screen template, the CSS and the script. The store data is the `STORE` object at the top of the script.
- `2_Source_Code_Edit_Here/photos/`: the 48 compressed photos (`<id>.jpg`).
- `2_Source_Code_Edit_Here/menu_photos_map/blobs.txt`: maps each photo id to the artifact asset address used inside `Main.dc.html` (`/_blob/<hash>`), so the build can swap them for `img/<id>.jpg`.
- `2_Source_Code_Edit_Here/static/`: files copied into every build (`flutter_service_worker.js`, `.nojekyll`, `README.md`).
- `2_Source_Code_Edit_Here/kill_sw.js`, `favicon.txt`: small pieces added to the page head by the build.
- `3_Latest_Build_Ready_To_Publish/`: the output (created by the build, safe to delete and regenerate).

## Change and rebuild

1. Edit `2_Source_Code_Edit_Here/Main.dc.html`.
2. In `2_Source_Code_Edit_Here`: `npm install` (first time only), then `npm run build`.
   - Step 1 (`build_standalone.js`) turns the source into a plain page with a tiny built-in runtime.
   - Step 2 (`build_minify.js`) minifies the CSS and script and writes `../3_Latest_Build_Ready_To_Publish/` (page + photos + static files).
3. Open `3_Latest_Build_Ready_To_Publish/index.html` through any local web server to test (photos need to be served over http, not opened as a file). Example: `python -m http.server 8801` inside that folder.

## Keep the owner app's copy of the page in step

The owner app serves the customer page from `5_Owner_Web_App/public/diner-template.html`. `npm run build` copies the new page there by itself; restart the owner app to see it. Tests run on GitHub on every push (`.github/workflows/test.yml`).

## Deploy (only when you say "deploy")

1. Copy the contents of `3_Latest_Build_Ready_To_Publish/` (except `BUILD-INFO.txt` if you like) into `4_Website_Repo_GitHub_Pages/`.
2. In `4_Website_Repo_GitHub_Pages/`: `git add -A`, `git commit` with the local identity, `git push origin main`.
3. GitHub Pages updates in about 30–60 seconds. Check https://nithish-kumar-design.github.io/hellomenu/ (add `?v=2` to dodge the browser cache).
4. A returning visitor may keep the old page for a few minutes; a reload fixes it.

Git identity for this repo (already set locally): `nithish-kumar-design <287303654+nithish-kumar-design@users.noreply.github.com>`. Do not use the PC's global identity.

## Update the Claude artifact (design review copy)

The artifact "Cravely – Prototype" (slug `c399babd-10a0-48f2-860e-d6644fd2e0cb`) runs the same `Main.dc.html` as `project/Main.dc.html`. Publish with `publish_files` (mode patch) using the artifact's current version as `base_version`. Last version published: `1797540592-bac1`.

## Latest deployed build

| | |
|---|---|
| Live commit | `9c51fea` (sideways wrap-around fix) |
| Page size | 48.7 KB, 48 photos (about 2 MB total, only ~340 KB on first load) |
| Earlier commits (newest first) | `12e09f4` clean build, `62ed474` light overlay header, `d7c631d` seamless tab fade, `4895022` text tabs on photo, `8ea3cce` photo full width and store-name limit, `e11aa7d` browser bar stays, `5fabcff` full-bleed layout and free-text prices, `f6c5fa0` photo placeholder and lazy loading, `d4d4e0a` one-swipe category crossing, `e4f529d` photo retry, `ad3fc0e` first standalone deploy |
| Old Flutter web build | still in git history (commit `07ef412`) |

## Tools needed

Node.js (the build uses the `terser` and `clean-css` packages, installed by `npm install`). Nothing else.

## Publish the owner-portal demo (separate site)

The real owner app needs a server, so GitHub Pages can only show a browser-only demo of it.

1. In `5_Owner_Web_App`: `npm install` (first time), then `npm run build:static`. This writes `dist-static/`. Before that, make sure `public/diner-template.html` is current (see "Keep the owner app's copy of the page in step").
2. Copy everything in `dist-static/` into `6_Owner_Portal_Demo_GitHub_Pages/` (replace the files).
3. In that folder: `git add -A`, `git commit`, then push to **both** branches: `git push origin main` and `git push origin main:gh-pages`. GitHub Pages serves the **`gh-pages`** branch for this repo (it switched on automatically when that branch was first pushed).
4. Live in about a minute: https://nithish-kumar-design.github.io/ScrollMyMenu/ . Repo identity and commit message rules are the same as for the diner page.

Last published: commit `0c4be87` (18 Dec 2026). The demo uses the name "ScrollMyMenu" (set in `5_Owner_Web_App/demo/static-config.js`); the real app still shows "Cravely" until the final name is decided.
