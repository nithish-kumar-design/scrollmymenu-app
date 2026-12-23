# Cravely: project folder guide

Cravely is a reel-style menu for any business that has a menu or catalogue: restaurants, salons, garages, shops, gyms and more. A customer scans a QR code, a web page opens (nothing to install), and they swipe through the items like Instagram reels.

Last updated: 18 Dec 2026.

## Where things are

| Folder / file | What it is |
|---|---|
| `3_Latest_Build_Ready_To_Publish/` | **The latest build.** The finished, minified page (`index.html`) plus `img/` (48 photos). Can be ahead of what is live: it includes the owner-app hook and security fix (see `09-OWNER-APP.md`); `4_...` is what is live. |
| `2_Source_Code_Edit_Here/` | **The source.** `Main.dc.html` is the one file to edit; `npm run build` rebuilds the build folder. See `04-BUILD-AND-DEPLOY.md`. |
| `4_Website_Repo_GitHub_Pages/` | The git repo that publishes to GitHub Pages. Copy the build into it and push to deploy. Keeps the deploy history. |
| `5_Owner_Web_App/` | The store-owner onboarding app (login, menu upload, AI reading, photos, QR). Demo mode works with no keys. See its README and `09-OWNER-APP.md`. |
| `6_Owner_Portal_Demo_GitHub_Pages/` | Git repo of the online owner-portal demo (browser-only, sample data). Live: https://nithish-kumar-design.github.io/ScrollMyMenu/ |
| `1_Documentation/` | This documentation (everything from the design and build conversation). |

## Links

- Live page: https://nithish-kumar-design.github.io/hellomenu/
- Design artifact (Claude): https://claude.ai/artifact/R9uf9S3zHPLw89Dkrp6fdt (Main board is the diner screen)
- GitHub repo: https://github.com/nithish-kumar-design/hellomenu (public)
- Owner portal demo: https://nithish-kumar-design.github.io/ScrollMyMenu/ (repo https://github.com/nithish-kumar-design/ScrollMyMenu, public)

## Documents

1. `01-PRODUCT.md`: what Cravely is, who uses it, what is in and out of scope.
2. `02-DESIGN-SPEC.md`: the final diner screen, exact rules and sizes.
3. `03-DECISIONS-LOG.md`: what we tried, what we removed, and why.
4. `04-BUILD-AND-DEPLOY.md`: how to change, build, test and publish.
5. `05-TESTING.md`: what was checked, and what has not been tested.
6. `06-OPEN-ITEMS.md`: what is still to do.
7. `07-DATA-FORMAT-AND-BUSINESS-FIT.md`: the data each store provides, and which of the 278 business types fit.
8. `08-FIGMA-PROMPTS.md`: the prompts used to get redesign variants from Figma Make.
9. `09-OWNER-APP.md`: the owner onboarding app: goal, what was built, decisions, status.
10. `MVP-plan.md`: the product plan (version 2, 17 Dec 2026). Parts are outdated, see open items.

## Working rules agreed in the conversation

- Make changes in the Claude artifact first. Deploy to the live link **only when told "deploy"**.
- Commit to the deploy repo with the local identity `nithish-kumar-design` (never the PC's global git identity). Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Image generation through Figma uses paid Figma AI credits; say so whenever it is used.
