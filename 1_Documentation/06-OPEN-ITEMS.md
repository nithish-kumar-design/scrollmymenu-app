# 06. Open items

## To do next

1. **Test on real phones** (iPhone Safari, Android Chrome, a small phone, a notched phone in landscape). Report any gesture that feels off: vertical swipe, sideways swipe, or crossing into another category.
2. **Owner app**: the onboarding flow is built and works in demo mode (`5_Owner_Web_App/`, see `09-OWNER-APP.md`). Still to do: run it with real keys and real menus (reading accuracy, timing, cost), the "before going live" list (database, cloud photo storage, https, SMS registration), and the logged-in management area to customise the menu later. Instagram login is not built.
3. **Hosting for real stores**: the owner app already serves each store at `/m/<id>`; it needs a real host (https, domain) before QR codes can be printed for real. Deploying the diner page to GitHub Pages is separate and still only shows the sample menu.
3b. **Deploy the latest diner page** when ready (it contains the security fix and owner-app hook; folder 3 is ahead of live).
4. **Update `MVP-plan.md`** to match the current product (free-text price, no total, no tags/diet labels, one standard for all businesses, endless sideways loop).
5. Replace the placeholder store name "Your Store Name" and the sample restaurant items with real data.

- Decide the final product name and buy the domain; then rename in the app, the demo and the diner page (the owner portal demo already says ScrollMyMenu).

## Known limits (by design, to revisit later)

- Truncated text can't be read in full anywhere (the details panel was removed). The owner app should show a character guide: about 34 characters for the title, about 70 for the description.
- One photo per item, no variants (sizes, add-ons), no booking or call button, no search.
- One item per screen is too slow for huge catalogues (supermarkets, hardware, fabrics): needs search or a compact list view.
- Live data (cinema showtimes, EV charger availability) is not supported.
- Google Fonts are loaded from the internet; without a connection the text falls back to system fonts.

## Possible additions (not decided)

- Store-level "Call / WhatsApp / Book" button.
- Compact list view for big catalogues.
- Up to 3 photos per item.
- Android/iOS app for the owner (start fresh; the old Flutter prototype was deleted on 18 Dec 2026).

## Housekeeping

- The old Flutter prototype (with an Android install that was never completed) was deleted on 18 Dec 2026. Its old web build is still in the `4_Website_Repo_GitHub_Pages` git history (commit `07ef412`).
- The Figma file used for AI image generation: key `IvBayBf2U1N9cL4I7oBWex` (generations there used paid Figma AI credits).
