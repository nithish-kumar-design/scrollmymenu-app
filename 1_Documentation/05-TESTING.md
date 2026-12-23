# 05. Testing

## Checked on the final build (in the built-in browser, 390×844 unless noted)

- 15 categories, 60 items, 15 tabs render; the page itself never scrolls (so the browser bar can't flicker); no sideways overflow.
- Every title is at most 2 lines, price 1 line, description 2 lines, at one fixed size set (26.5 / 24 / 15 px), on all 60 items.
- The position counter ("Item N of 60") is correct at every one of the 60 positions.
- All 48 photos load, none broken, no failed requests, no console errors. On a cold load only 8 photos (about 340 KB) are fetched.
- Save, Saved state and count badge; My list shows the item with its price as typed and no total; Remove, Undo, Clear, Keep browsing.
- Double-tap saves with the burst.
- End of a category slides into the next; going up from the start goes to the previous category's last item.
- Sideways wrap-around both ways (first ↔ last category), checked with scripted events and with **real mouse-wheel input** (8 ticks and 3 ticks; lands exactly on Starters / Combos, no overshoot).
- Up from the very first item lands on the very last item; down from the last lands on the first.
- Arrow keys wrap too. Tab tap jumps and centres the active tab.
- Text is visible after every transition.
- First-visit hint: appears, survives a plain touch, a real swipe dismisses it for good.
- 320×568 phone: layout fits, long titles clip to 2 lines with "…". Landscape 844×390: side-by-side layout works.
- Item with only a title (no photo, no price, no description) looks correct.
- Live site verified after each deploy.

## Not tested (important)

- **Real phones.** Touch swipes, momentum, iPhone Safari and Android Chrome behaviour were not tested on real devices. Touch swipes were simulated only; the touch version of the wrap-around fix follows the same cause as the wheel fix but is unconfirmed.
- Notched phones in landscape (safe-area caps were chosen by reasoning, not seen).
- Right-to-left text on the final data (the earlier test data had Arabic and Japanese items; only Japanese remains in the sample).
- Slow-network behaviour beyond the photo retry logic.
- The other 277 business types (only the restaurant sample is in the final build; salon, garage, store and gym were checked in an earlier design stage).

## How to retest quickly

Serve `3_Latest_Build_Ready_To_Publish/` over http and check: swipe through a whole category, cross into the next one, wrap from the last category to the first and back, save and open My list, rotate to landscape, open at 320 px width.

## Owner app (5_Owner_Web_App)

See its README ("What has been verified"). In short: 8 automated tests pass (`npm test`); the full flow was run in a browser at phone and desktop sizes; QR codes decode to the right address; hostile text in item names cannot run code on the customer page. Not yet verified: the live Claude / OpenAI image / Twilio services, real menu photos, real phones, Instagram login.
