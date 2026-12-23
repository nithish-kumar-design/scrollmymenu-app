# 03. Decisions log

What we tried, what changed, and why. Newest decisions at the bottom of each section.

## Product shape

- Reels-style menu: swipe up/down = items, sideways = categories. Only **Save** and **My list**. No ordering, payments, likes, or list/reel toggle.
- Started as a restaurant menu; widened to "any business with a menu or catalogue" using one standard structure (title, price, description, image per item).
- **One standard for every business** (decided after seeing per-business accent colours): single yellow accent, no per-business themes.
- Item fields cut down to the essentials: image, title, price (free text), optional description. Removed: veg/non-veg/egg label, tags ("Bestseller"), duration, unit ("/ month"), "Estimated total".
- **Price is free text** so owners can type "$30", "₹30", "RS 30", "From 499". Consequence: no total in My list.

## Screen design

- Early version: square photo in a card with a blurred background and a right-hand button rail. Rated 7.5/10.
- Asked Figma Make for 5 variants, then for 3 "top notch" variants of the same screen. We chose the full-bleed "After Dark" variant and applied its ideas: photo owns the screen, bottom pill buttons, calmer header. The Figma Make output could not be pulled into Claude directly; screenshots were shared instead.
- Tabs went through: filled pills, text tabs on a solid bar, then **text tabs laid over the photo's dark fade** (final, chosen from three ChatGPT mock-ups).
- Header: solid black bar with progress line, then **removed** ("looks odd, hurts the view") and replaced by a light overlay: store name and count as small white text on the photo's fade.
- Removed a category counter chip ("Starters 1 / 5 ⌄") and its category list, because swiping already switches categories.
- Removed the "Swipe up for next" and "Next: X" cues from every item. Only the first item keeps one small chevron above the title.
- Removed the "More ›" link and details panel. The screen now holds exactly three text parameters, with fixed sizes and line limits (title 2, price 1, description 2). Text never shrinks.
- Store name is capped at 24 characters (then "…") so it can't collide with the item count.
- Photo placed full width from the top of the screen (an intermediate version started below the tabs).

## Scrolling and gestures

- Endless loop vertically (end of category flows into the next, last wraps to first) with a vertical slide animation.
- Later also **endless sideways**: first ↔ last category.
- **Browser bar experiment**: we made the page itself scroll so mobile browsers could hide their address bar. It worked, but the bar kept appearing and disappearing, which was disturbing. **Reverted**: each category scrolls inside the screen and the browser bar stays put. This is final.
- A scroll-snap quirk made small mouse-wheel steps snap back, so the wheel is now handled explicitly: one flick = one item.
- Crossing animation copies only the two items involved (not the whole category) to stay light on weak phones.
- **Bug fixed**: wrapping around at the ends overshot by one category (Combos → Starters → Soups) because the wrap started while the finger/trackpad was still moving. Now decided when the finger lifts; trackpad momentum is ignored after a wrap.
- **Bug fixed**: text sometimes stayed hidden after quick swipes (entrance animation never started). It is now re-checked while idle.
- First-visit hint now ignores a plain touch (phones touch the page immediately) and only a real swipe dismisses it.

## Images

- 48 sample photos for the restaurant menu were generated with Figma's AI image tool and compressed (480 px, JPEG about 40 KB). 8 extra photos were generated for the salon/garage/store/gym demos, then those demos were removed.
- Photos load lazily with a retry and a pulsing placeholder (added after "images are missing" on the live site; all files were fine, the mitigations make it robust).

## Cleanup (18 Dec)

- Removed the demo businesses, the page-scroll experiment, the category list, the details panel, per-length text sizing, unused thumbnails and dead code. Page went from 121 KB to 49 KB.
- Store data is now the plain structure `categories → items`.
- Source and build were made reproducible from `2_Source_Code_Edit_Here/`.

## Hosting

- GitHub Pages at `nithish-kumar-design/hellomenu`. The first deploy replaced an older Flutter web build; `flutter_service_worker.js` is a small stub that clears that old build's cache for returning visitors.

## Owner app (18 Dec)

- Built the onboarding web app first (login, upload, AI reading, photos, QR); the logged-in customisation area comes later.
- Phone-number login first; Instagram login later (needs Meta review).
- Menu and QR are ready before photos finish; photos arrive progressively. Uploaded files are not stored.
- The diner page's built-in runtime now escapes all inserted text (owner-supplied names are untrusted).
- Details: `09-OWNER-APP.md`.
- Published a browser-only demo of the owner portal to GitHub Pages (separate repo `ScrollMyMenu`), because Pages cannot host the real server app. Pages serves the `gh-pages` branch.
- QR download is now the approved square sign (yellow, `scroll my menu` logo), drawn in code from the menu link with vector lettering, as a single 2000 x 2000 PNG; with Open my menu (secondary) and Share link. It replaced an earlier rectangular design the same day. Details in `09-OWNER-APP.md`.
- The `scroll my menu` logo replaces the "Cravely" text everywhere in the owner app and on the menu page's footer, in yellow and white for dark backgrounds. Visible names now say ScrollMyMenu. Details in `09-OWNER-APP.md`.
