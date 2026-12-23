# ScrollMyMenu owner app

A store owner opens the app from an Instagram ad, logs in with a mobile number, uploads a photo or PDF of their menu, and within about a minute gets:

1. their menu as a swipeable reel page (the diner page),
2. a photo for every item,
3. a ready-to-print square QR sign (a PNG picture, 2000 x 2000 px), drawn in code from the menu link.

Later they will log in again to customise everything (not built yet).

## Try it now (demo mode, free, nothing is sent)

Double-click `start-app.bat` (Windows), or:

```
npm install
npm start          # http://localhost:3000
```

In demo mode: the login code is shown on screen instead of being sent by SMS, the menu "read" from your file is a sample café menu, and the item photos are simple drawn illustrations. Everything else is real: uploads and limits, the progress screens, the stored store, the QR code, the editable item list, and the customer page the QR opens (`/m/<id>`).
Set `DEMO_DELAY_MS=6000` to make the demo slow like the real thing so you can see the progress screens.

## The GitHub Pages demo (no server)

GitHub Pages can only host static files, so it cannot run this server. `node build-static.js` (or `npm run build:static`) builds `dist-static/`: the same portal screens with the server replaced by a small in-browser stand-in (`demo/mock-api.js`). The menu is packed into the link itself (`menu.html#...`), so nothing is stored anywhere and the QR code contains the whole menu; the QR therefore changes when the owner edits. It uses a sample café menu and drawn illustrations. It is a demo of the experience only.
Live at https://nithish-kumar-design.github.io/ScrollMyMenu/ . Publish: see `../1_Documentation/04-BUILD-AND-DEPLOY.md`.

## The flow

| Step | What happens |
|---|---|
| 1. Landing | Short pitch and **Get started**. Always shown first, whatever link the visitor used. |
| 2. Login | Fixed **+91 (India)** chip the owner cannot remove, then 10 digits only (spaces added as they type, pasted +91 or 0 prefixes tidied), then a 6-digit code (autofills from the SMS on phones). The main button sits in a bar pinned to the bottom and rides above the phone keyboard, so nobody has to close the keyboard (or press Back) to continue. A clear **Log out** button with an icon shows on every logged-in screen. |
| 3. Upload | **Phone:** only two buttons: **Upload photo or PDF** (primary, upload icon) and **Take a photo** (camera icon). **Computer:** a drag-and-drop area. Chosen files stay on the same screen as cards (thumbnail, name, size) you can tap to preview full screen (swipe or arrows between several), remove, or add to; the cards stay visible, marked Uploaded, on the next screen too. Either one PDF (up to 5 MB and 10 pages) or up to 5 photos (JPG, PNG, WebP; up to 25 MB each to choose, shrunk to well under 2 MB before sending), never both. Photos are made small in the browser first (grey, high contrast, 1600 px, about 30-200 KB) because only the letters matter. |
| 4. Creating | The menu's **text** is read (photos: text recognition in any language; PDFs: the text already inside the PDF, read in the browser so only the text, about 10 KB, is uploaded), organised into categories, items, descriptions and prices, the store page is created, then photos are made. The QR code is ready before the photos finish. **No picture is ever sent to the AI that organises the menu, and uploaded files are never stored.** A scanned PDF (a picture of a page, no text inside) is refused with a request for photos instead. |
| 5. Result | The QR sign, then **Download QR** (primary, download icon; a 2000 x 2000 px PNG), **Share QR** (secondary, share icon; shares the sign picture with the menu link underneath it as text, or just the link / copies it where files cannot be shared), **Edit my menu** (edit icon) and a quiet **Open my menu** link. No phone preview. Photos keep arriving after the QR is ready. Returning owners land here directly. |
| 6. Edit | A full page: store name, category chips to jump around, then each category with its items: photo (taken or chosen, cropped square in the browser), name, price (any text, letters and numbers), short description, move up/down, delete with a 5-second Undo. Saves by itself a moment after typing (status: Saved / Saving / Not saved, tap to retry); Back or Done saves first. Hints for too-long names, duplicate category names. |

## How it is built

```
public/            the owner screens (plain HTML, CSS, JS: no framework, mobile first)
  diner-template.html   the customer menu page (built from ../2_Source_Code_Edit_Here)
server.js          the web server and all routes
lib/auth.js        mobile-number login (one-time code), signed session cookie, rate limits
lib/sms.js         sends the code (demo log, or Twilio)
lib/textprep.js    removes blank, repeated, phone, web, tax and "follow us" lines from the text before it is paid for
lib/ocr.js         turns photos into text (Google Cloud Vision text detection) and PDFs into text (their own text layer); the only code that opens an upload
lib/extract.js     organises that text into categories/items/prices (Claude text model, text only, or a demo sample)
public/files.js    upload screen helpers: file kind, making photos small, full-screen preview
public/editor.js, saver.js, icons.js, phone.js, keyboard.js   the menu editor page, its autosave, icons, the +91 phone field and the keyboard-aware bottom bar
lib/menu.js        checks and tidies a whole edited menu (limits, blank items dropped, names de-duplicated, ids kept so photos stay)
public/sign.js     draws the QR sign (square yellow design with the ScrollMyMenu logo) from a menu link, in the browser; public/qrcode.js is the small QR library it uses (qrcode-generator, MIT)
lib/images.js      makes one 480 px photo per item (OpenAI image model, or a demo illustration) and finds its main colour
lib/jobs.js        the one-minute pipeline and its progress
lib/db.js          a small JSON-file database (replace with a real database before heavy use)
tools/make-sign-art.js   turns the sign's lettering into vector outlines (run only if the wording or style changes)
test/              automated tests (npm test)
data/              created at run time: db.json and the item photos (not committed)
```

Customer page: `/m/<id>` is the finished diner page with that store's data injected, so it needs no extra request and works well when scanned.

## Settings (environment variables, see `.env.example`)

| Setting | Effect |
|---|---|
| `ANTHROPIC_API_KEY` | Organises the menu text with Claude Haiku 5.5. The model is fixed in the code and cannot be changed by a setting. Without the key, a sample menu is used. |
| `OPENAI_API_KEY` | Makes real item photos (`gpt-image-1`, low quality by default, change with `IMAGE_MODEL` / `IMAGE_QUALITY`). Without it, drawn illustrations are used. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | Sends the login code by SMS. Without them the code is shown on screen (never in production). |
| `BASE_URL` | The public https address; the QR codes point to it. |
| `SESSION_SECRET` | Required when `NODE_ENV=production`. |
| `MAX_PDF_MB`, `MAX_PDF_PAGES`, `MAX_IMAGE_MB`, `MAX_FILES`, `MAX_TEXT_CHARS`, `MAX_ITEMS`, `MAX_IMAGES`, `UPLOADS_PER_DAY` | Limits (defaults 5, 10, 2, 5, 40000, 150, 30, 10). |

Run with a settings file: `node --env-file=.env server.js`.

## What has been verified

- `npm test`: 17 automated tests (phone numbers, file-type check by content, login incl. wrong/locked codes and tampered cookies, upload limits, the whole flow, owner isolation, edits, public page safety, menu tidying, and the exact request sent to the Claude API with the network stubbed).
- The full flow in a browser at phone and desktop sizes, including the progress screens, validation messages, edit and delete, returning to the result after reload.
- The QR sign (`public/sign.js`) is a perfect square, matches the approved design closely (a test compares it with the reference picture, 3 % average difference), scans (decoded with a real QR reader) for short and very long links, and the downloaded PNG decodes to the menu link in a browser.
- Hostile text in item names (script tags, quotes, HTML) is shown as plain text on the customer page and nowhere executes.

## What has NOT been verified (needs real keys and a real phone)

- The three live providers (Claude, OpenAI images, Twilio) were written to their public APIs and the Claude request shape is unit-tested, but none was called for real. Expect small fixes on the first live run.
- Real menu photos: reading accuracy, timing and cost. The one-minute target depends on the model; the menu appears after about 10–20 s and photos follow, so the page and QR code are ready well inside a minute.
- Real phones (camera upload, SMS autofill, iPhone Safari).
- Instagram login (needs a Meta app and review; not built).

## Before going live

1. A real database instead of `data/db.json`, and cloud file storage (for example S3 or R2) for photos instead of the local `data/media` folder.
2. Host it behind https on a domain (set `BASE_URL`, `SESSION_SECRET`, `NODE_ENV=production`, `TRUST_PROXY=1` behind a proxy).
3. Register an SMS sender and template (in India, DLT) and add the keys.
4. Add the keys, run a few real menus, check cost per store and timing.
5. Add a content security policy and monitoring, and decide how long uploaded menu files and unused stores are kept (the uploaded files are currently never saved to disk, only read in memory).

## The owner app (one screen)
After a menu exists the menu itself is the home screen (`public/studio.js`): tap a price to change it, tap an item for photo,
labels and availability. **Add item** is at the bottom. **More** holds Offers,
Ratings, Insights, Shop, Scan a new menu, Plan and Account. The header has **View** (as customers see it) and **QR**. Each thing is in one
place only. A menu can also be typed from scratch, without a photo.
The browser-only demo keeps the older simple screens. Going live: see DEPLOY.md.
