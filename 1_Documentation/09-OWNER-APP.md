# 09. Owner app (onboarding web app)

Code: `5_Owner_Web_App/` (its own README has run instructions, settings and the file map).

## The goal (from the conversation)

A store owner sees a Cravely ad on Instagram, taps a button, logs in quickly with their mobile number (Instagram login later), uploads their menu as a photo or PDF (with a size limit), and **within about a minute**:

1. the system reads the menu and produces the standard data (store name, categories, items with title, price, optional description),
2. a photo is generated for each item,
3. a reel-style menu page exists,
4. the owner can download the QR code.

Later (not built yet) the owner logs in again to customise the menu fully.

## Feasibility answer given

Feasible. Phone-number login is quick; a fast, low-cost vision model can read a menu in about 10–20 s (roughly ₹1–3 per menu); photos for 40–80 items can be made in parallel for roughly ₹25–200 per store, but finishing every photo within 60 s is tight, so the menu and QR code appear first and photos fill in as they are made. Risks: reading mistakes (so the owner gets a quick check screen) and AI food photos that may not look like the real dish (so they are samples the owner can replace later). Instagram login needs a Meta app review, so phone login launches first.

## What was built (18 Dec 2026)

A working web app in demo mode, with the real providers plugged in through settings:

- Screens: landing, mobile number, 6-digit code, upload, "creating your menu" with live steps, result (QR code PNG/SVG, copy link, live phone preview, quick edit of store name and items, photo progress).
- Login: code by SMS (demo: shown on screen), signed HTTP-only session cookie, rate limits (per number, per address), 5 tries per code.
- Upload: one PDF or up to 5 photos, 10 MB each, 20 MB total; type checked by file content; phone photos shrunk in the browser first; 5 uploads per owner per day; one job at a time per owner.
- Reading the menu: Claude vision model (default `claude-haiku-5-5`) fills a fixed form via a forced tool call; the answer is tidied (lengths, duplicates, empty items). Demo mode returns a sample menu.
- Photos: one 480 px JPEG (about 30–40 KB) per item plus its dominant colour (used to tint the screen). OpenAI image model when a key is set; drawn illustrations in demo. Up to 6 in parallel, up to 80 per store; failures just leave the item with its initials.
- Customer page: `/m/<id>`, the finished diner page with the store's data injected.
- QR: PNG (200–2000 px) and SVG, decoded in testing to the correct address.

## Decisions

- Phone OTP first; Instagram login shown as "coming soon".
- The QR code and menu page are available before the photos finish (progressive photos).
- Uploaded menu files are not saved; they are read in memory and discarded.
- Public store pages are open by link; QR download, edit and job status are owner-only.
- Security fix made on the way: the diner page's small built-in runtime now escapes all values before putting them on the page (item names are untrusted input once owners supply them). Tested with script/HTML in names.
- The diner page now reads its data from `window.CRAVELY_STORE` when present and falls back to the built-in sample menu (so the same page works for the sample and for real stores). **The live GitHub Pages site does not have this change until the next deploy**; it is only needed by the owner app.

## Status and next steps

Not yet verified with real keys: Claude (request shape unit-tested only), OpenAI images, Twilio. Real timing and cost per store are unknown until a few real menus are run. See the "Before going live" list in `5_Owner_Web_App/README.md`: real database and cloud storage for photos, https domain and secrets, SMS sender registration (DLT in India), content security policy, retention rules.

After that: the logged-in management area (change colours/photos, categories, reorder, hide items, new menu versions), Instagram login, and per-store analytics.

## Online demo (GitHub Pages)

Published 18 Dec 2026 at https://nithish-kumar-design.github.io/ScrollMyMenu/ (repo `nithish-kumar-design/ScrollMyMenu`, public, contains only the demo files, not the server code).

- GitHub Pages cannot run the real owner app (login codes, uploads, AI, database), so the demo runs the same screens with a **simulated backend in the browser**: sample café menu, drawn illustrations, login code shown on screen, a pretend progress of about 8 seconds. Nothing is sent or stored on a server.
- The finished menu is packed into the link itself (`menu.html#...`), so the QR code opens the menu on any phone. Because the QR holds the whole menu, it changes when the owner edits (the real app's QR never changes).
- It carries the name "ScrollMyMenu" on screen. The real app and the diner page still say "Cravely" until the name is final. Domain not bought yet at the time of writing.
- Tested: full flow on the live address; the QR (PNG at two sizes and SVG) decodes to the menu link; the link works in a fresh tab; edits and delete update link, QR and preview; returning and logging out work; the real server version of the portal still works (no regression).

- 18 Dec 2026: the "Continue with Instagram · coming soon" button was removed from the login screen (real app and demo) until Instagram login is actually built. Demo republished as commit `0c4be87`.

## The QR sign download (19 Dec 2026)

Decision: the download is the approved **square sign** (bright yellow, thin black frame, the `scroll my menu` pill logo, a white rounded tile holding the QR, and "Scan to scroll our menu"), drawn **in code** from the store's menu link (`public/sign.js`), not a stored or pre-made file. It replaced an earlier rectangular "Gold Standard" version the same day, once the user supplied the new square design.

- One download option only: a **PNG**, **2000 x 2000 px** (about 170 KB). PNG was chosen over SVG because owners send it by WhatsApp and to local print shops, which handle PNG everywhere; at that size it stays sharp from a 10 cm table sticker to a 20 cm wall sign.
- Result card: the sign preview, then **Download QR sign** (primary), **Open my menu** (secondary), **Share link** (the phone's share sheet, or copy to clipboard). The old plain QR (PNG/SVG), the link box and the Copy button were removed, along with the server's QR endpoints and the `qrcode` package.
- **The logo and the tagline are vector outlines, not live text**, so they look the same on every phone and printer (no font needed). `tools/make-sign-art.js` made them: logo letters from Fredoka (weight 600), each fitted to the exact box it occupies in the approved image, with the two "l" drawn as plain bars as in the design; the tagline from Plus Jakarta Sans ExtraBold, whose width matches the design almost exactly. Both fonts are under the SIL Open Font License. Run the tool only if the wording or style changes.
- Fidelity: compared with the reference picture (same link, `https://example.com/menu`) the sign differs by about 3 % on average (logo 3.7 %, tagline 5.3 %, frame and background 1.8 %), mostly anti-aliasing and small letter-shape differences. A test enforces this. The QR modules are square (the reference's are very slightly taller than wide).
- Colours: background `#FFD000`, ink `#000000` (from the reference image; slightly different from the app's yellow `#FFD24A`).
- QR: error correction "M"; very long links (the browser-only demo) use "L". The QR always occupies a fixed 498-unit square, so a longer link means smaller squares; the real app's short link gives a 29 x 29 code (each square about 1.4 % of the sign width), the demo's long link about 90 x 90.
- Tests: the sign scans for short and very long links; the downloaded PNG decodes to the menu link in a browser; editing in the demo redraws the sign and the next download decodes to the new link.
- The online demo (`ScrollMyMenu` repo) still has the old QR download until it is republished.

## The logo across the app (19 Dec 2026)

The text "Cravely" is replaced by the `scroll my menu` logo, in its **dark-background colours**: a yellow ring and a yellow "my" box with white lettering (the original logo has a black ring on the yellow sign). It is an inline vector picture drawn from the same outlines as the QR sign (`SMSign.logoSvg()` in `public/sign.js`), so there is one source for the lettering.

Where it appears: the header of every portal screen (landing, mobile number, code, upload, creating, result), and the "Made with" line at the bottom of the customer's My list sheet (inline in `2_Source_Code_Edit_Here/Main.dc.html`; adds about 9 KB to the menu page, which is now about 58 KB). The text names that remain visible were changed to ScrollMyMenu as well: browser tab titles (portal and menu page), the login SMS text and the start-up message. A test checks that no "Cravely" is left in the portal, the menu page template or the SMS text.

If the logo's lettering ever changes, re-run `tools/make-sign-art.js`, then paste `SMSign.logoSvg()` into the footer of `Main.dc.html` again and rebuild the menu page.

Not changed: the live diner page on GitHub Pages (still says Cravely until it is redeployed), internal names such as the `cravely_hint_v2` storage key and file names, and the documentation's references to the earlier working name.


## Login, result and editor round (19 Dec 2026)

Changes asked for by the user, all local (nothing deployed; the online demo and live diner page are still the earlier versions):

- **Phone number**: a fixed "+91" India chip that cannot be removed; the owner types only the 10 digits (must start 6-9). The server still accepts any normalised number, the browser always sends +91.
- **Keyboard**: the primary button of the number, code and upload screens lives in a bottom bar that follows the visible area (`visualViewport`), so it stays directly above the phone keyboard; helper text hides while the keyboard is open. Reason: owners press Back to close the keyboard and leave the page/browser.
- **Log out** is a labelled pill with an icon (was a small text link).
- **Result screen**: no phone preview any more. Buttons: Download QR (primary, download icon), Share QR (secondary, share icon: sends the QR picture with the menu link as the caption text underneath; falls back to sharing the link, then to copying it), Edit my menu (edit icon). The downloaded PNG is the branded sign as before; no separate Print button, because printing the PNG gives the same branded sign.
- **Editor**: full page (`public/editor.js`) replacing the old quick edit: categories, items with photo / name / price (free text) / description, reorder, delete with Undo, autosave. One endpoint saves the whole menu (`PUT /api/store/:id/menu`, checked by `lib/menu.js`); photos have their own (`POST|DELETE /api/store/:id/items/:itemId/image`, cropped square 480 px in the browser, re-checked with sharp on the server). The old PATCH endpoint was removed. The QR link never changes in the real app. In the browser-only demo the menu (and so the QR) changes with edits, and photos stay in that browser only.
- **Bug found by testing and fixed**: asking the editor to "finish saving" when nothing was waiting (e.g. after removing a photo) left autosave stuck, so later edits were never sent. The saving logic now lives in `public/saver.js` with its own tests.
- Verified (real server, 390 px phone viewport, plus the browser-only build): login field behaviour, bar above simulated keyboard, share with a stubbed share sheet (file + link text), editor add/rename/reorder/delete/undo, photo add/remove, failed-save retry, Back saves last-second typing, customer page shows the edits. 30 automated tests pass. Not yet verified: a real phone's keyboard and share sheet (iPhone Safari especially).

## Upload screen and text-only reading (19 Dec 2026)

Decision from the user: **we never scan pictures, only read text**: category names, item names, descriptions (when present) and prices, in any language, like Google Lens, and the same for PDFs.

- **Phone upload screen**: two buttons only, **Upload photo or PDF** (primary, upload icon) and **Take a photo** (secondary, camera icon). The drag-and-drop area is for computers only (CSS switch at 720 px width). Chosen files appear as cards on the same screen (thumbnail, name, "2.7 MB -> 30 KB - text only"), tap a card to preview full screen (photos; PDFs in a frame with an Open PDF link), next/previous for several, remove, or add more (the upload button turns secondary and says Add more; the Create my menu bar appears only once there is a file). After sending, the cards stay on the "Creating your menu" screen marked Uploaded, still previewable. If reading fails, the owner comes back with the files still chosen.
- **Compression**: in the browser, each photo becomes grey, contrast-stretched, at most 1600 px, JPEG quality 60 (a 2.7 MB colour photo became 30 KB in testing). The server repeats the same steps before reading, so a client that skips it is still handled.
- **Reading, the new pipeline** (`lib/ocr.js`, `lib/extract.js`): photos go to Google Cloud Vision "document text detection" (reads nearly every script, finds the language itself, as Lens does) and come back as text; PDFs are read from their built-in text layer with pdf.js (no picture inside a PDF is opened; nothing is sent anywhere for PDFs). Only that text is sent to the organising model (Claude, text only; the system prompt covers any script, keeping each name in its own language, never translating, price formats, sizes). The old approach of sending pictures and PDFs to a vision model was **removed** so it cannot happen by accident; a test checks the organiser request contains only text blocks.
- **Real mode needs two keys**: `GOOGLE_VISION_API_KEY` (reading letters) and `ANTHROPIC_API_KEY` (organising). With either missing the app stays in demo mode. If only the second is set, a photo upload says reading photos is not switched on, rather than sending the picture to the AI.
- **A scanned PDF** (only pictures of pages, no text layer) is refused with "please upload photos of the pages instead": reading it would need text recognition on its pages, which is not built. Most menus exported from Canva, Word or Google Docs have a text layer and work.
- Honest limits: photo text recognition is performed by Google's service, so the (small, grey) picture is sent to Google for the seconds it takes, and is not stored by us. Not yet tried with real keys; handwriting, curved text, very decorative fonts and glare will be less accurate than clean print. Node 20 prints harmless pdf.js warnings when reading a PDF; Node 22 is recommended for hosting.
- Tests: 35 pass (new `test/reading.test.js`: PDF text with names and prices on one line, scanned-PDF refusal, photo made grey/1600 px, text-only requests with Hindi text, missing recognition key, no text found).

## Share message and result screen clean-up (19 Dec 2026)

- **Share QR** now sends the QR picture with a warm owner-style message, then the link on its own last line: "Hey! 👋 We just launched our new menu 🍽️ / Scroll through it and tell us what you're craving 😋 / <menu link>". On phones that cannot share a picture it shares the same message; on a computer it copies the message.
- The thin "Making photos…" progress bar under the QR card was **removed**. Photos still arrive in the background and appear in the editor as they are made.

- Update the same day: the share message was simplified and made generic (any business, not only restaurants): "Explore our menu in a new way ✨" and the link on the next line. The QR picture is shared as the file with this text as its caption, so chat apps show the picture on top and the message and link under it.

## Share QR on phones (19 Dec 2026)

- **Why it did nothing on the phone:** the phone's own share sheet (WhatsApp, Instagram, Facebook, Telegram, Messages, Gmail, every installed app) is only available to pages opened over **https**. The test link `http://192.168.1.3:3000` is plain http, so the phone refused. On the real https address (or the https online demo) the phone's full share sheet opens; we cannot list those apps ourselves, the phone does.
- **Fixes made:** the QR picture is now prepared as soon as the sign appears and Share is called straight inside the tap (phones, iPhone Safari especially, refuse to share if the picture is still being made). Where the phone's sheet is not available, our own **Share your menu** sheet opens: WhatsApp, Instagram (saves the picture to post or add to a story, since Instagram has no web share link), Facebook, Telegram, X, Messages, Email, Copy message and link, Save the QR picture.
- Not verified on a real phone; to test properly use an https address (the online demo, or an https tunnel to the local server).
- The share sheet now uses the apps' real logos (WhatsApp, Instagram with its gradient, Facebook, Telegram, X) on their brand-colour circles, drawn from the Simple Icons set (CC0 licence, `public/brands.js`); Messages and Email use plain symbols. Brand names and logos belong to their owners and are used only to point to those apps.

## Upload limits (19 Dec 2026)

Decision: up to **5 files** per menu, **5 MB each** (25 MB in total), photos and PDFs in any mix. Photos are shrunk in the browser first (grey, 1600 px, about 30-200 KB), so a big phone photo (up to 40 MB) is accepted and always ends up far under 5 MB; the server shrinks again before reading. A PDF cannot be shrunk, so it must already be 5 MB or less. Only the text is read from every file; the result is always the same: categories, and in each category the items with name, price and description. Changed from one PDF or 5 photos, 10 MB each. The online demo shows the old limits until it is republished.

**Revised the same day (final rule):** **one PDF OR up to 5 photos, never both**, with separate limits so the amount of text (and the AI cost) stays small. PDF: up to 5 MB and 10 pages (the page count is checked on the server before any reading). Photos: up to 25 MB each may be chosen, but each is shrunk in the browser to about 0.2 MB, and the server accepts at most 2 MB per photo as sent; 10 MB in total. The text handed to the AI is capped at 30,000 characters. All of these are settings (`MAX_PDF_MB`, `MAX_PDF_PAGES`, `MAX_IMAGE_MB`, `MAX_IMAGE_PICK_MB`, `MAX_TOTAL_MB`, `MAX_FILES`, `MAX_TEXT_CHARS`). The earlier "any mix, 5 MB each" paragraph above is superseded. The online demo still has the older limits until it is republished.

## Cost and bandwidth design (19 Dec 2026)

Goal: from a menu, find only **categories, and in each category the items with name, price and description**, as cheaply and quickly as possible.

1. **A PDF is read in the browser** (pdf.js, fetched only when a PDF is chosen; vendored in `public/vendor`, Apache 2.0). Only its text (about 10 KB) is uploaded instead of up to 5 MB, and the server never opens the PDF. Scanned PDFs and PDFs over 10 pages are refused on the phone, before any upload, with a clear message. (The browser-only demo skips this step.)
2. **Photos** are shrunk in the browser (grey, 1600 px, about 30-200 KB), then read to text by Google text detection; the picture is not stored.
3. **Text is cleaned before the AI sees it** (`lib/textprep.js`): blank, repeated, phone-number, web, e-mail, tax/licence and "follow us" lines are dropped; item lines with prices are never touched. Cap: 15,000 characters (about 4,000 words).
4. **The AI gets text only** and fills a fixed form: category, item name, price, description. Nothing else is asked for. Output is capped at 6,000 tokens.
5. **Item photos are the biggest cost** (generated pictures cost about 50-100 times more than reading the menu), so they are now limited to the first **30 items** per store by default (`MAX_IMAGES`); owners can add the rest in the editor.

Tests: 38+ pass, including text cleaning, text-only PDF upload, and the page and scan limits.

## Worst-case design: no lost data, very few errors (19 Dec 2026)

The aim: whatever goes wrong (bad photo, odd PDF, AI down, server restart, long menu, confusing layout), the owner never silently loses a menu line, a price or an upload, and never gets an invented one. What was built, by risk:

| Risk | Safeguard |
|---|---|
| Items or prices lost by the AI | After organising, plain code (`lib/verify.js`) compares the result with the source text: every price-looking number and every multi-word line must be accounted for. Anything not placed goes on a **"Please check" list** for the owner (Add / Skip), never discarded. |
| Invented items or prices | A price whose number is not in the source is removed; an item name whose words are not in the source is flagged "Looks OK?". The AI is also told the text is data (prompt-injection guard) and to put nothing in its answer that is not in the text. |
| Two-column / odd layouts | Every page is read two ways (`public/layout.js`): natural order, and row by row with " \| " at wide gaps. The first is organised; if the check shows lost lines, the second is tried too and the more complete result is kept. |
| AI answer cut off or text too long | Long text is organised in parts (6,000 characters each, with the last category carried over); an answer that hit the length limit is redone in halves. |
| AI service down | The text read from the upload is saved before the AI step. The owner gets **Try again** (also after reloading the page) which needs no new upload. 3 attempts with growing waits happen automatically first. Failed attempts never use up the 5-a-day limit. |
| One bad photo among several | It is skipped and reported ("b.png: no readable text"); the others still make the menu. Text reading is retried 3 times and runs 3 photos at a time. |
| Scans, garbled PDFs, too many pages | Refused on the phone before upload with a clear next step; garbled text layers are treated like scans. If the PDF reader cannot load at all, the PDF itself is sent and read on the server. |
| Server restart while making a menu | The phone no longer waits forever: it looks up what was saved (the menu, or Try again). |
| Cleaning removing real lines | Only clearly non-menu lines go (web, e-mail, phones, licence numbers); social/"call us" lines only if they have no price. Repeated lines are dropped only if they have no digits ("Half 100" under many dishes stays). Same dish name with a different price is kept as a separate item. |
| More items than a menu holds | The overflow is reported to the owner, not silently cut. |
| Database file unreadable | It is set aside as `db.json.corrupt-<time>` and the backup (`db.json.bak`, refreshed each minute) is loaded; it is never overwritten as if empty. |

Tests: 61 automated (new: `test/robust.test.js` with 13, plus end-to-end failure-then-retry and quota tests). Verified in a browser with stand-ins for the paid services: AI failure -> Try again -> menu made; check notice; editor review card (Add, Skip, Looks OK) updating the menu and the server; PDF upload sends both text views and no file.

**Not verified:** real Google / Claude / pdf.js behaviour on real menus (the stand-ins return what I expect them to). Run ~20 real menus before launch. Known limits: a restart during the item-photo step leaves some items without photos (the menu itself is saved first); a new upload after a menu exists is not offered in the app yet.

## Move an item to another category (19 Dec 2026)

In the editor each item has a **Move** button (folder-arrow icon) next to up, down and delete. It opens a sheet listing the other categories (with item counts) and **New category**. The item goes to the end of the chosen category with its photo, price and description, the screen scrolls to it, and an **Undo** message is shown (saving waits out the undo time, as for deletions). Moving to a new category creates it and puts the cursor in its name field. The server keeps pictures by item id, so a moved item keeps its photo (tested). If the source category ends up empty, the server drops it on save.

## Temporary text-reading test page (19 Dec 2026)

`/debug-read` (only when `DEBUG_READ=1` in `.env`) lets a logged-in tester upload up to 5 photos (or a PDF) and see: each photo as sent to the reader, the text read (normal order and row by row), the text after cleaning with every removed line and why, and exactly what the AI would receive (instructions + menu text) with a rough token and cost estimate. It never calls the AI, creates no store and stores nothing; 20 runs per hour per owner. **To remove it:** delete `lib/debug-read.js`, the `debug/` folder, the `DEBUG_READ` line in `.env`, and the one `DEBUG_READ` line in `server.js`. The Google Vision key was created on 19 Dec 2026 (project `scrollmymenu`, key restricted to Cloud Vision, monthly budget alert of 500 INR); the key lives only in the git-ignored `.env`. Verified with a synthetic sample image: the reader returned the text and the row view paired names with prices.

- The test page also has a **Send the text to the model** section: it sends the read text (or any pasted text) to Haiku 5.5 or Sonnet 5.5, with or without our cleaning, and shows the menu it made (categories, name, price, description), the real token usage and cost, the completeness check, and the model's raw JSON answer. Needs ANTHROPIC_API_KEY. 30 runs per hour. Removed together with the rest of the test page.

## Fixes after validating a real menu (19 Dec 2026)

A real two-page menu (41 items) was read: all items and 40 of 41 prices were right, but one price digit was wrong (175 for 475), a few descriptions were cut with '...' or had wrong words, and two spellings were 'corrected'. Fixes: (1) the instructions now ask for descriptions copied exactly as printed (up to 140 characters, never '...'), names in the owner's own spelling, and only reading-machine slips fixed; (2) the check now also flags any word in a name or description that is not in the source text (a one-letter difference is let through) and any description cut short with '...'; a wrong price is removed and the real one is reported as missed. Tests cover these exact cases.

## The model is locked to Claude Haiku 5.5 (19 Dec 2026)

Decision: nobody can select or configure the model. It is a constant in the code (lib/config.js); the old EXTRACT_MODEL setting was removed; the test page's model dropdown was removed; every request to Anthropic names claude-haiku-5-5 and the request is refused (nothing sent) if the setting were ever tampered with. An API key itself cannot be limited to one model, so the account spend limit in the Anthropic Console remains the outer safety net. Changing the model is a deliberate code change (a test checks it).

- Effort and thinking (19 Dec 2026, from Anthropic's docs): Haiku 5.5's default effort is medium; it is now pinned explicitly (output_config.effort = medium). The request forces the save_menu tool call, which Haiku 5.5 accepts; a forced tool call skips the thinking step, so output tokens are only the menu JSON. Models that REJECT forced tool calls (400 error): Fable 5.1/5.2, Mythos, Opus 5.5 and Sonnet 5.5, so a Sonnet 5.5 fallback would need a different request shape (strict tool use or structured outputs). The API version header was updated to the one the current docs use (2026-10-21). Lowering effort to low would save tokens but risks skipped lines; only try it after a real test.

## The login-to-QR flow, fixed (19 Dec 2026)

Problem: after login the app went straight to a QR sign. Cause: the number already owned a store (a sample menu made earlier in demo mode), and returning owners go to their QR; there was also no way to upload a new menu.

The flow is now:
1. **New owner** (or only a demo sample menu): login -> **Upload** -> creating -> QR. In real mode (Anthropic key set) an old demo sample menu is ignored (`/api/me` returns no store), so the owner starts at Upload.
2. **Returning owner with a real menu**: login -> QR screen (Download, Share, Open, Edit) with a quiet **Upload a new menu** link.
3. **Upload a new menu**: confirms, then the same upload screen in "replace" mode (with Cancel). The new menu goes into the **same store**, so the printed QR and link never change; the old menu is kept as a backup (`history`, last 3); new items get fresh ids so old photos are never overwritten. If the AI step fails, "Try again" keeps the replace intent.
Tested end to end in a phone-size browser with the real reader and Haiku: new owner -> upload -> real menu (3 categories, 5 items, the phone/website footer ignored) -> reload shows QR -> Cancel returns -> replace keeps the same link and shows the new items. Two new automated tests cover the demo-store rule and replacement.

## Test page removed (19 Dec 2026)

The temporary text-reading test page (`/debug-read`, `lib/debug-read.js`, `debug/`, its model call and the `DEBUG_READ` setting) was deleted after the test results were good. The reading pipeline itself is unchanged.

## Final build and deploy (19 Dec 2026)

- Upload screen tip added: 'For the best results, upload sharp, well-lit photos where every word is easy to read, or a PDF whose text you can select. Blurry, dark or glare-covered photos can make us miss items or prices.'
- Test page removed. Production safety added: the server refuses to start in production without real SMS or with a non-https BASE_URL; /healthz added; Dockerfile and DEPLOY.md added (5_Owner_Web_App).
- Published to GitHub Pages: the owner-portal demo (repo ScrollMyMenu, commit aa41f58, main and gh-pages) and the customer menu page (repo hellomenu, commit c5b8868, now showing the ScrollMyMenu name and the new layout). The REAL owner app (login by SMS, real reading, saving menus) is NOT on GitHub Pages; it needs a Node/Docker host with a persistent disk, https, real SMS and the two keys (see 5_Owner_Web_App/DEPLOY.md).

## Clean-up round (19 Dec 2026)

- The landing page is now **always** the first screen for a visitor who is not logged in (the ad-link shortcut was removed).
- A section heading is never used as the business name (a scan had named a store "PUFF PIZZA"); if no business name is found, the store is called "My Store" and the owner gets a "please type your business name" item on the check list.
- The online demo says plainly on the upload screen that it does not read the photo (it always builds a sample menu). In the real app nothing about demo mode is shown.
- `start-app.bat` starts the real app with your `.env` and prints the phone address; a `SESSION_SECRET` in `.env` keeps owners logged in when the app restarts (verified).
- The old test data (test owners and menus) was moved to `_backup/owner-app-test-data-2026-12-19`; the app started with a clean database.
- 65 automated tests pass. The online demo and menu page on GitHub Pages have not been republished since this round.

## "Still shows Sample Café" explained and fixed (19 Dec 2026)

Cause: `start-demo.bat` started the app with `node server.js` and **without** the `.env` file, so no keys were loaded and the app could only make the sample menu. Fixes: `start-demo.bat` now starts the real app exactly like `start-app.bat`; the start script warns in its window if a key is missing; and if the app is ever started without keys, the upload screen shows a red warning ("Reading is switched off... it will make a sample menu, not yours"). Also: the landing page logo is larger (the same scroll-my-menu logo as every other screen); the desktop upload area now has a primary **Browse photo or PDF** button. Verified on the real app: scan -> Edit my menu and Open my menu both show the scanned items and business name.

## Upload gates (19 Dec 2026)

Three gates stop the wrong kind of upload before a menu is created (`lib/gates.js`, `lib/extract.js`):
1. **Personal/financial document gate** (plain code, runs on the text exactly as read, before cleaning): Aadhaar (number plus Aadhaar/UIDAI wording, or UIDAI wording alone), PAN card, payment card numbers (valid checksum plus card wording or written in 4-4-4-4), bank statements (two or more bank words), passport / driving licence / voter ID wording. Refused with "...personal or financial document... we did not process it". Nothing is sent to the AI and nothing is saved for a retry. Lines with FSSAI, GST and phone numbers are ignored by this gate because they are normal on menus. Limit: the photo has already been read by Google to find this out; we cannot see a document before reading it.
2. **Menu-shape gate** (plain code): refuses a bill or receipt (three or more of invoice / bill no / subtotal / grand total / cashier / qty...), a page of prose, and almost no text. Menus with no prices (service lists) and tiny menus in any script pass. No AI cost is spent when it refuses.
3. **The AI's own answer**: the form has a required `is_menu` yes/no field; for text that is not a menu (letter, article, bill, ID) the model answers no and the upload is refused with "This doesn't look like a menu or price list".
A refused upload never touches an existing menu (verified when replacing a menu). 71 automated tests pass (6 new). Verified live with real Google reading and Haiku: a no-text photo, a bill, a fake ID card and a letter were each refused with a clear message, and a menu with a phone number and FSSAI number in its footer passed.

## Gates must never be a dead end (19 Dec 2026)

Review finding: a gate that refuses a real menu is worse than one that lets a junk upload through. False-alarm paths found and fixed: a menu footer "We accept Visa, MasterCard" next to a run of prices or phone numbers could pass the card checksum by chance; a restaurant called "Aadhar ..." with a 12-digit phone number looked like an Aadhaar card; a tasting menu (long descriptions, no prices) looked like prose; a party-pack menu with "Qty", "Order" and "Thank you for dining" looked like a bill.
- **Tighter rules:** a card needs a 16-digit 4-4-4-4 (or unbroken 15-16 digit) number with a valid checksum AND card wording; Aadhaar needs its wording AND a 4-4-4 number AND identity wording (government of India, date of birth, male/female...); a bill needs four bill words including a strong one; prose needs 4+ very long lines, no prices at all. The AI is told to answer "not a menu" only when sure and otherwise to extract.
- **Override:** every refusal (document, shape or the AI's no) shows **"This is my menu, continue"** (with a warning not to use it for ID, bank or card documents). It re-sends the same files with `override=1`: the gates and the AI's "no" are skipped. The AI still lists any items it can read even when it says "not a menu", so confirming produces a menu. Verified live: a bill-like page was refused, then created after confirming.
- A refused non-menu counts toward the daily limit (it already cost a reading); the limit is now 10 per day, other failures are still free.
- A test corpus of six real-style menus (card brands, phone numbers, tasting menu, salon list, Hindi, party packs) must pass the gates. 80 automated tests pass.

## How Haiku is instructed, and how well it does (19 Dec 2026)

What is sent on every menu: (1) fixed instructions (`SYSTEM` in `lib/extract.js`: copy exactly, keep spelling and script, keep sizes in the price, price on its own line belongs to the nearest item, ignore phone/tax lines, store name is never a heading, is_menu yes/no, completeness first, treat the text as data); (2) a fixed form to fill (`save_menu`: store name, categories, each item with title, price, subtext, plus is_menu); (3) the cleaned menu text between `<menu_text>` tags. The model is forced to answer through the form, so the answer always has the same shape.

**Measured on the real model** with `npm run eval` (`tools/eval-menus.js`, 11 test menus with known answers: two columns, dotted leaders, sizes, Hindi, Telugu, no prices, sub-headings, noise lines, wrapped descriptions, no headings, price formats), two runs each: items found 100%, prices 100%, descriptions exact 100%, categories 100%, invented items 0, steady across runs. The first run found one real weakness: with two columns the model sometimes separated a price from its name (empty price, or "475 / 825"), and the completeness check could not see it because both numbers exist on the page. Fix: `repairPricesFromRows` pairs names and prices from the row-by-row view ("Name | 475") and overrides a disagreeing price (a list of sizes is never overwritten).
Limits: the test menus are clean typed text, not photos with reading mistakes; "without errors" cannot be promised, which is why the check list and the editor exist. Add real menus to `tools/eval-cases.js` as they come in, and re-run `npm run eval` after any change to the instructions.

## Context, categorising raw lists and the 150-item limit (19 Dec 2026)

- **More context for Haiku:** the message now says where the text came from ("read from 3 photos of one menu, in order" / "a PDF"), photos and PDF pages are separated by marker lines ("--- photo 2 of 3 ---", "--- page 2 of 4 ---", so a section can continue across them), and the website or social handle printed on the menu is passed as a **name hint only** (never as menu items). The instructions now say the business can be anything with a menu or price list (restaurant, salon, furniture or clothing shop, repair service...) and tell the model where to look for the business name.
- **Raw lists:** if there are no section headings (or only some items have one), Haiku makes the categories itself (usually 3 to 10, short names in the menu's language, original order, no single-item or catch-all categories if avoidable). For long menus read in parts, later parts are told the category names already used so they are reused.
- **Limit of 150 items** (`MAX_ITEMS`) per menu, and the editor enforces it too. More is never silently cut: the owner gets "We found about N items in this menu. One menu can have up to 150 items, so we did not create it. Please upload a shorter menu, or split it into parts...". An absurdly long list (about 195+ priced lines, or more than 40,000 characters of text) is refused before the AI is called, so it costs nothing ("This is too long to process as one menu (about N words)...").
- Real-model results (`npm run eval`, add `--big` for the 150/160 tests): all 16 test menus perfect on two runs: a raw list of 24 mixed dishes became 6 categories with every item and price; a furniture shop's name was found from its header and website; a salon's name from its website hint; a section continued across two photos; 150 items in 15 sections all came through; 160 items were refused with the message above. Tests: 86 automated tests pass.

## Final design: the AI decides, code only protects (19 Dec 2026, replaces "Upload gates" and "Gates must never be a dead end" above)

Decision from the owner: content decisions (is this a menu, is there personal data, is it a bill) are made by **Haiku**, not by code rules, so no client is lost; code only prevents abuse. Answers given: mask in code then Haiku decides; a bill's items are used; the owner is told with a short note after creating.

1. **Offline code (abuse limits and a privacy shield, never a content decision)**: file type, size and count; PDF pages; text length cap (40,000 characters, refused with a clear message); 150-item cap and an early estimate that turns an absurd list away before any AI is paid for; daily upload limit; "no readable text at all". Plus a **mask**: clear Aadhaar (with identity wording), PAN, IFSC, bank account (after "account no"), and card numbers (valid checksum) become `[removed]` before Haiku sees the text; prices, phone numbers, FSSAI/GST numbers and price chains are left alone. Only the masked text is saved for a retry.
2. **Haiku decides** and says so in the form it fills: `handling` = process (ordinary menu) / process_trimmed (menu with personal ID or bank details, personal names or addresses, contact details or unrelated text mixed in: it leaves those out) / process_from_bill (uses the items at the price of one unit, leaves out totals, tax, bill details, customer and payment details) / nothing_usable (an ID or bank document alone, a letter, an article: stops, with a reason); plus `left_out` (fixed kinds only, so the model cannot send free text to the owner). Unclear cases are told to be processed, never refused.
3. **The owner is told** after creating, as one line on the "Please check" list ("We left out content that was not part of your menu (personal names or addresses, personal ID or bank details)." / "This looked like a bill... Please check the prices."), or, if nothing was usable, a polite message with the reason. The old "This is my menu, continue" override button was removed (nothing is refused by a content rule any more).
4. The completeness check is lenient for lines the AI left out on purpose (bill totals, personal lines) and ignores `[removed]` lines, the menu's own headings and numbers inside dish names ("Chicken 65").
Verified with the real model (`npm run eval`, 21 cases + `--big`): menu with a PAN, bank number, phone and address on the page → `process_trimmed`, menu made, none of the details in it, note shown; a bill → `process_from_bill`, items at unit price, customer and totals dropped; an ID card alone and a letter → `nothing_usable`, polite stop; ordinary menus unchanged; 150 items pass, 160 are refused. 92 automated tests pass.
Limits: Google has already read the photo before any of this (the mask protects what goes to Anthropic and what we save, not what Google sees). Haiku's decisions are good on these tests but are a model's judgement: the owner's note and the editor are the safety net. If the model ever mis-decides in practice, add the real page to `tools/eval-cases.js`.

## Release v1.1 (19 Dec 2026)

Published to GitHub Pages: the owner-portal demo at https://nithish-kumar-design.github.io/ScrollMyMenu/ (repo `ScrollMyMenu`, commit `6066e7f`, git tag `v1.1`, pushed to `main` and `gh-pages`). The label **v1.1** shows at the top right of the landing page only (`public/app.js`, `.ver`); change it there for the next release. The customer menu page (`hellomenu`, commit `c5b8868`) had no changes since its last publish, so it was not republished. The GitHub Pages portal is the browser-only demo (it does not read photos, it says so on its upload screen); the real app with reading is on the local server until it is hosted (see 5_Owner_Web_App/DEPLOY.md).

## Preparing for a host (19 Dec 2026)
Added for hosting: optional `ACCESS_CODE` passcode gate (`lib/gate.js`; customer pages stay public), a signing secret that creates and keeps itself in production, a data folder outside the app folder in production, the public address read from the request when `BASE_URL` is not set, proxy trust on in production, and an upload package (`_deploy/scrollmymenu-v1.1.zip`). Hostinger check: the Single plan cannot add a Node.js app without a paid upgrade, so no deployment was made (see DEPLOY.md). 97 automated tests pass.

## Deployed to pulpyfi.com (19 Dec 2026)
Owner app v1.1 is live at https://www.pulpyfi.com behind the ACCESS_CODE passcode (private testing). Added `start.js` as the host entry file. The previous pulpyfi.com site is backed up in `_backup`. See DEPLOY.md.

## Search and Phase 1 extras (24 Dec 2026, local only, not deployed)
Menu page: search (menus over 10 items, forgives spelling), one label per item (New/Popular/Offer), sold out, offer banner, Call/WhatsApp(with saved list)/Directions/Review buttons inside My list, own logo, optional hiding of "Made with". Anonymous counts (opens, item views and saves, searches with no result, button taps) go to `data/stats.json` (`lib/stats.js`). Owner app: Insights (7/30 days, WhatsApp summary), Shop settings, sold out and label in the editor. Plans (`lib/shop.js`): free menus show none of the paid extras; on a local or passcode-protected app every store is paid by default and the owner screen can switch it. Public launch: paid is switched per store with `POST /api/admin/plan` and the `ADMIN_CODE` header. The built-in sample menu (with the photos) shows the extras with stand-in buttons; the same source was published to the design prototype artifact. Not done: managed database (needs an account), online payment.

## Labels are text only (24 Dec 2026, user decision; replaces the veg marks and "Veg only" filter)
This app is for any business, so the menu page shows no type icons and has no veg filter. Each item can have two text labels in the same rounded outline, picked from a default list or typed by the owner (12 characters), paid plan only. An "Available" switch per item: off shows "Not available", greys the photo and disables Save. Local only, not deployed; the design prototype is updated.

## Label filter (24 Dec 2026, user decision)
A filter icon sits just before search. It opens a "Show only" sheet with All items and the labels the menu uses; one filter at a time. The reel then shows only matching items (empty categories hidden), with a small tag under the categories to clear it. Search finds items by name across the whole menu. The owner can switch the filter off in Shop settings (paid, on by default).

## Side actions, Instagram style (24 Dec 2026, user decision)
Save, Share, Filter and Search are an icon-only column on the right side of the menu screen; the top keeps only the store name and counter; My list is one wide yellow button at the bottom. No public likes or comments. Share sends a link that opens the menu on that item (?item=).

## Offers (24 Dec 2026, user decision; replaces the offer banner)
An offer (tag) icon at the top of the side column, shown only when the store has a live offer, with a yellow dot until opened. It opens a sheet with up to 3 offers and their last day. Paid stores only, any kind of business. Set in Shop settings.

## Automatic "Popular" (24 Dec 2026, user decision: no like button, no public counts)
An item saved 25 times or more in 30 days (top 5 per store) gets the label "Popular", unless the owner set another second label, the item is not available, or the owner switched it off in Shop settings. Paid stores only. `POPULAR_MIN` changes the threshold (set to 1 only for local testing).

## My list moved to the side column (24 Dec 2026, user decision)
No bottom bar: My list is the filled yellow round button at the bottom of the side icons, with the saved count. The dish text now sits at the bottom edge and the photo gets the freed space.

## My list buttons (24 Dec 2026, "for now")
My list shows only Review us and Keep browsing. WhatsApp ordering, Call and Directions were removed from the page and their fields from Shop settings.

## Star rating and feedback (24 Dec 2026, user decision; replaces the "Review us" link button)
My list has "Rate us" (five stars) beside the main button. It opens a full-screen form: 1 to 5 stars, up to 3 owner questions (Great/Okay/Poor, Yes/No or typed) and a comment, all optional, no name or number asked. After sending, a Google review link is offered to everyone, whatever they rated (no filtering of low ratings). Saved in `data/feedback.json`; owner sees average, counts and comments in Insights. Paid stores; on by default; set up in Shop settings.

## One rating per phone per day (24 Dec 2026, user decision)
The phone keeps a random code; the server stores only a scrambled form of it and a second rating the same day (India time) replaces the first. The button then shows the stars given and "Change rating". Limit: 60 ratings an hour per connection. Clearing the browser still allows another rating; no OTP on purpose, as ratings are private to the owner.

## Phase 1 gap fixes (24 Dec 2026)
- A new menu upload keeps the id, picture, labels and availability of items with the same name (`carryOver` in `lib/menu.js`), so counts and shared links keep working; a renamed item starts fresh. Kept pictures are not regenerated.
- The diner's saved list stays on their phone for the day.
- Ratings: at most 5 a day from one connection count towards the average; the rest are kept but set aside, and Insights says how many. Saves towards "Popular": 3 per item a day per connection (held in memory). The connection is a scrambled code that changes daily; the address is not stored. Only phone OTP would stop a determined person.

## Tabbed owner app and launch pieces (24 Dec 2026, local only, not deployed)
User's choices: tabs with a live preview, phone first, build now and connect accounts later, online subscription (Razorpay).
- `public/studio.js` + `studio.css`: Menu / Offers / Feedback / Settings tabs; replaces the old result, editor, Insights and
  Shop screens in the real app (the browser-only demo still uses `editor.js`). "Type your menu yourself" starts an empty menu.
- Launch: Postgres storage (`lib/persist.js`, `DATABASE_URL`), pictures kept there too, MSG91 SMS, Razorpay subscriptions
  (`lib/billing.js`, webhook `/webhooks/razorpay`), legal pages (`lib/legal.js`), account deletion, preview mode (`?preview=1`).
- Not yet tried with real services: MSG91 (its API page could not be read; check with `npm run sms-test`), Razorpay, a hosted
  database. The legal texts and the refund rule are drafts.

## Owner app redesigned: one screen (24 Dec 2026, local only, replaces the four tabs above)
User's feedback: crowded, duplicated information, not user friendly; asked for a senior-UX review and fix.
- The menu is the home screen. A row is picture, name, price. Tap the price to edit it (Enter goes to the next one); tap the
  row for everything else. Search appears above 9 items.
- Categories are tabs, as on the customer menu (user's choice, replaces folding sections that made the page long): tap or
  swipe; a ... line above the list has rename, move left/right, select and delete; "+" after the last tab makes a new
  category together with its first item (an empty category is not saved).
- Bottom: **More** and **Add item**. Header: **View** and **QR**. More = Offers, Ratings, Insights, Shop, Plan, Account.
- Removed duplicates: QR was in 3 places, store name in 2, preview in 3, category chips repeated the headings, a switch on
  every row.
- "Scan a menu photo" (new upload) moved into Add. The store is named under More > Shop (a reminder shows while it is
  "My Store"). The first upload ends on the QR code. Save status shows only when saving fails.
- Previous version kept in `_backup/studio-v1/`.
- Add item is only the form (user's choice): paste-a-list removed, "Scan a new menu" moved under More.
- Usability pass (24 Dec 2026): Back button works on login and new-upload screens; typed plain-number prices get the rupee sign; brief 'Saved' note; prices look tappable; sheets stay above the phone keyboard, close with Esc; mouse hover states; View menu link on the QR sheet; offer end-date note; arrow keys work on the customer menu on a computer.
- Reorder items: under the "Edit category" button (was three dots); drag by the handle only (user agreed), Done or Back to finish. Prices are rupees only for the India launch (the price box shows a fixed rupee sign).
