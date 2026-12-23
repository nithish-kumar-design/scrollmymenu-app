# Cravely: MVP plan

Version 2, 17 Dec 2026. Browse-only MVP: no ordering, no payments, no web portal. Matches the prototype as of this date.

## 1. What we are building

Two things only.

| Piece | Who uses it | Form |
|---|---|---|
| **Owner app** | Restaurant owner or manager | One mobile app (Android and iOS) |
| **Menu page** | Diners | A web page opened by scanning a QR code. Nothing to install |

**Promise to the owner:** photograph your menu, and a few minutes later you have a reel menu and a list menu, live, with a QR code to print.

**Promise to the diner:** swipe through the food, save what looks good to a list, and see roughly what it would cost.

Out of scope for v1: ordering, payments, likes, comments, reviews, a list view for diners, reordering categories by hand, per-dish hiding, table-specific QR codes, delivery, a web portal for owners, multiple branches, staff accounts, POS integration.

The prototype for all screens is in the Claude artifact "Cravely – Prototype" (diner, owner setup, owner manage, and a best case vs worst case comparison board). The product name is **Cravely**.

---

## 2. Owner journey

### 2.1 First-time setup (target: under 5 minutes, 3 steps)

| Step | Owner does | System does |
|---|---|---|
| 0. Sign up | Phone number + OTP, restaurant name | Creates the restaurant and its permanent link, for example `/your-restaurant` |
| 1. Add menu | **Take a photo**, or **upload an image**, or **upload a PDF**. Can add several pages | Uploads and pre-processes the pages (section 4) |
| 2. Build | Waits about a minute. Sees a 3-line progress list | Reads the pages, extracts dishes, prices and sections, builds both menus |
| 3. Check | Skims the dish list. Taps a dish only if something is wrong. Rows with low confidence are flagged ("Check price") | Shows dishes sorted so flagged rows come first |
| 4. Publish | Taps **Publish menu** | Menu goes live |
| 5. Share | Downloads the QR code or prints a table card | Generates a QR code and a printable card |

Rules for this flow:
- Nothing after step 1 is mandatory except tapping Publish. Names, prices and photos can all be fixed later.
- Photos are not required to publish. Dishes without a photo show a common plate illustration (section 5).
- Nothing needs configuring: there are no view or like settings to choose.

### 2.2 Managing the menu later

All of this lives in the same app, in four tabs.

| Tab | What the owner can do |
|---|---|
| **Menu** | Dishes grouped by category: rename or add categories, add, edit, move or delete dishes, set a dish's **Type** (Veg, Non-veg, Egg), add or change its photo. A nudge shows how many dishes still have no photo |
| **Insights** | Menu scans, share of scans that saved a dish, dishes per saved list, most saved dishes |
| **QR** | View, download or print the QR code. The link never changes when the menu changes, so printed cards stay valid |
| **Settings** | **Replace or update the menu** by photographing or uploading a new one |

Replace-menu rules (important to design well):
- A new photo or PDF produces a **comparison**: new dishes, removed dishes, changed prices. Nothing goes live until the owner confirms.
- Dishes the owner has already edited (own photo, renamed) are kept and matched to the new scan where possible.

---

## 3. Diner journey

There is one view: **reels**. No list view, no likes, no restaurant name or header. The screen is all about the dish.

1. Scan the table QR. The menu opens in the browser. No login, no install.
2. **Two directions, two meanings:**
   - **Swipe sideways** to move between categories (for example Starters, Mains, Rice, Drinks, Sweets). Category tabs at the top follow along, and tapping a tab jumps to that category. The tab row scrolls sideways when there are many categories (the prototype has 15).
   - **Swipe up and down** to move between the dishes inside the current category.
   - On a phone this is a finger swipe. On a computer it is the trackpad, Shift + mouse wheel, or click and drag.
3. Each dish screen, from top to bottom:
   - The **category tabs**.
   - The **dish picture**, exactly centred horizontally (see section 5).
   - Two actions on the right, directly under the picture, within easy thumb reach: **Save** (bookmark, adds the dish to the diner's list) and **My list** (clipboard, opens the list, with a count once something is saved).
   - At the bottom, left aligned and using the full width: the **Veg / Non-veg / Egg marker** (green, red, yellow) beside the **name**, then the **price** in yellow, then the **description** (at most two lines, only if there is one).
4. **My list** is a sheet that slides up: dish name, price, and an X to remove each dish, then an **Estimated total**, a "Back to the menu" button, and a small "Made with Cravely" line. Nothing is ordered or sent anywhere.

Why the total is shown: it lets the diner decide ("this much for this") and, since nothing is ordered, it cannot surprise anyone. If a dish later has sizes, the total uses the lowest price and says "from". If pilot owners report that diners keep asking where the order button is, that is the signal to add ordering.

The list is stored on the phone only (browser storage). The owner sees anonymous totals of saves per dish, with no diner identity. There is no diner data to protect in v1.

The screen must **fit every phone size** (small Androids to large iPhones). It uses the full width and height, scales the picture and text from the available space, and leaves room for the phone's bottom safe area. See section 7.

---

## 4. Menu ingestion pipeline (the core of the product)

### 4.1 Inputs
- Camera photo (most common), image from gallery, PDF (digital or scanned).
- One or more pages. The owner can add pages until they tap "Build".

### 4.2 Steps

1. **Capture help (in app).** Show a framing guide, detect blur and glare, and ask for a retake if the photo is unreadable. This single step prevents most bad scans.
2. **Upload.** Pages go to cloud storage. The app shows progress and keeps working if the connection drops (resume upload).
3. **Pre-process (server).** Rotate, de-skew, crop to the page, normalise brightness. PDFs: if there is selectable text, extract it directly; if it is a scan, treat each page as an image.
4. **Extract with a vision-language model.** Send the page images and ask for structured output (JSON) in a fixed schema. One call per page, or per few pages. Use a strong vision model for this (for example a current Claude vision model, or a comparable one) rather than classic OCR, because menus have columns, decorations, handwriting and mixed languages that plain OCR handles badly.
5. **Validate.** Check the output with rules:
   - price is a number, in a plausible range for that menu
   - no duplicate dish names in the same section
   - every section has at least one dish
   - prices of the same size or variant are consistent
6. **Score confidence.** Each dish gets a confidence flag. Low confidence examples: price unclear, name cut off, two prices on one line. These rows are shown first in the check step.
7. **Classify.** Assign a **diet type** (veg, non-veg or egg) if the menu shows one or the dish name makes it clear. Otherwise default to veg and let the owner correct it (flag low confidence).
8. **Save as a draft menu,** then show the check screen.

### 4.3 Output schema (what the model returns)

```json
{
  "language": "en",
  "currency": "INR",
  "sections": [
    {
      "name": "Mains",
      "dishes": [
        {
          "name": "Paneer Butter Masala",
          "description": "Tomato cream gravy with soft paneer cubes",
          "variants": [{ "label": "Full", "price": 320 }],
          "diet": "veg",
          "confidence": 0.93,
          "source": { "page": 1, "box": [x, y, w, h] }
        }
      ]
    }
  ]
}
```

Keep the page and box so the check screen can show "this is where we read it" next to a flagged dish.

### 4.3a How dishes get their categories (sections)

Only **name and price are required**. Section and description are bonuses.

1. **Menu has headings** ("Starters", "Main course", "Drinks"): keep them and their order. This is the common case and the most accurate.
2. **Menu has no headings** (a single list, or a chalkboard): the model assigns each dish to a section from a short fixed list (Starters, Mains, Breads, Rice, Drinks, Desserts, Other) based on the dish name. These guesses are marked **"Check section"** on the review screen.
3. **Too many or too few sections:** merge sections with a single dish into the nearest match, and keep the category count reasonable (the tab row scrolls, so 15 works, but fewer is easier to browse). Anything unclear goes in "Other", which the owner can empty later.
4. **Description is optional.** If the menu has none, leave it empty. Do not invent text that makes claims about the dish. Offer the owner an optional "suggest a short line" button later.

The owner's controls are the same on the review screen and in the Menu tab, and deliberately few:

| Want to | How |
|---|---|
| Rename a category | Tap the pencil next to its name, type, tap Done |
| Add a category | "Add a category" button at the bottom of the list |
| Add a dish | "Add a dish to <category>" button at the bottom of each category |
| Edit a dish | Tap it: name, price, optional description, Type (Veg, Non-veg, Egg), photo |
| Move a dish to another category | Open the dish and tap a different category chip (or "New category") |
| Delete a dish | Open the dish, tap Delete, tap again to confirm |
| Delete a category | Only when it is empty, so no dish is lost by accident |

Not in v1 (kept out on purpose): reordering categories by hand, hiding single dishes, drag and drop, bulk moves. Categories appear in the order of the menu, and new ones go at the end. Add reordering only if pilot owners ask for it.

The category order is also the sideways order diners see. The first category opens first.

### 4.4 Menu types to handle from day one
- Simple list with prices on the right.
- Two columns or multi-section pages.
- Dishes with sizes or variants (half/full, small/large). Show the lowest price on the reel and the variants as small text.
- Menus with no descriptions (most common). Description stays empty or is auto-written in one short line, which the owner can edit.
- Regional languages and mixed scripts. Test early with the languages your first restaurants use.
- Handwritten or chalkboard menus: lower accuracy, accept it and rely on the check step.

### 4.5 Accuracy targets and how to measure
- Collect 30 to 50 real menus from your area before launch. Hand-label them once.
- Measure per dish: name correct, price correct. Aim for at least 95 percent of prices correct on clean printed menus.
- The price is the field that matters most. A wrong price is worse than a missing one, so uncertain prices are flagged instead of guessed.

### 4.6 Cost and speed
- Cost is per menu, paid once at setup and again on replace. Estimate it with real menus in week 1 and set pricing with that number in hand.
- Target: build finishes in about a minute for a 2 to 4 page menu. Process pages in parallel.

---

## 5. Pictures

Decision: v1 has **no illustration library, no per-food icons and no AI-generated food images shown as if they were the dish.** Every dish is in one of two states.

| State | What the diner sees |
|---|---|
| **Has a photo** | The photo as a **rounded square** (1:1, about 24px corners), exactly centred, on a **blurred, darkened copy of the same photo** that fills the whole screen |
| **No photo** | One **common illustration** for every dish: a line drawing of a plate with a fork and knife, in white, centred in the same spot, on the category's flat colour |

Why a rounded square and a blurred backdrop:
- Owners' photos and AI images are usually square. A square crop loses nothing and works for round and non-round dishes (dosa, burger, glass), unlike a circle.
- Full-screen photos would need tall 9:16 pictures, which owners will not have, and would show every weak photo at full size. The blurred copy gives the same immersive feel from any photo.
- A mixed menu keeps the same layout whether or not a dish has a photo.

How the backdrop is made:
- When the owner adds a photo, the app creates a **tiny copy (about 32 pixels, about 1 KB)**. The page stretches and blurs it behind the photo and darkens it with a gradient, so name, price and buttons stay readable (white text on the darkened area measured at 7:1 or better on the prototype photos).
- It costs the diner's phone almost nothing, and the colours come from the image itself, so no colour logic or manual colour is needed.
- Dishes without a photo use a flat colour assigned to their category automatically (a small palette of dark tones, by category position).

Common illustration notes:
- One illustration means there is nothing to choose, no per-type library to maintain, and no wrong-looking icon. The scan does not need to guess a food type.
- Per-food-type icons were tried in the prototype (curry bowl, burger, pizza and so on) and dropped in favour of one common drawing. They can come back later if pilots show diners want them.
- The diner never sees "no photo" wording.

**Best case vs worst case** (both are in the prototype): with a photo, a dish has real food pull. With the plate illustration it is tidy and readable but says nothing about how the dish looks. Photos still win clearly, so adding photos is the most important thing to nudge after publishing.

Owner flow:
- Every dish without a photo shows a dashed square with a camera icon and "Add photo", in the review list and in the Menu tab. Diners never see this prompt.
- Tap it: camera opens with a square guide ("Shoot from above. The photo is cropped to a square."), then a crop step to position the dish, then Save. "Choose from gallery" is the alternative.
- After publishing, offer a short walkthrough: "N dishes have no photo. Add them now?" that goes dish by dish with the camera open.
- Compress photos on the phone before upload.

Test images generated for the prototype (AI, top-down, dark table) looked convincing but are not this restaurant's food. They are for design testing only. An AI image shown as the real dish risks a diner getting something different from what they saw. If AI images are ever offered, make them an opt-in owner button, labelled as an illustration, never the default.

Option for later: a **cover photo per category**. The owner adds 4 or 5 photos instead of 50, and a dish without its own photo shows its category cover, blurred and darkened behind the plate illustration.

Image files per dish: one square crop served at the reel size, plus the 32px backdrop copy.

---

## 6. Architecture

```
Owner app  --->  API  --->  Database + file storage
                  |
                  +--->  Job queue  --->  Menu extraction worker  --->  Vision model
                  |
                  +--->  Menu publisher  --->  CDN (menu JSON + images)
                                                    ^
Diner browser  -------------------------------------+
```

Components:
- **Owner app:** one cross-platform app (Flutter or React Native, choose what you already know). Phone OTP login.
- **Backend:** a managed backend (Firebase or Supabase) is the fastest start: auth, database, storage, serverless functions. Move to your own services only if you outgrow it.
- **Extraction worker:** a background job. Upload finishes, a job starts, the app shows progress, and a notification or screen update arrives when the draft is ready.
- **Publisher:** when the owner taps Publish, write a **static menu JSON** and optimised images to a CDN. The diner page reads only that. Result: the diner page is fast and cheap, and keeps working even if your backend is down.
- **Diner page:** a small web app, served from the same domain as the QR link. See section 7.
- **Analytics:** simple event log (scan, save, category change), summed per day per restaurant.

### 6.1 Data model (v1)

| Table | Key fields |
|---|---|
| `restaurant` | id, owner_id, name, slug, currency, created_at |
| `menu_version` | id, restaurant_id, status (draft, live, archived), source_pages, created_at, published_at |
| `section` | id, menu_version_id, name, sort_order |
| `dish` | id, section_id, name, description, price, variants, diet (veg, nonveg, egg), photo_url, backdrop_url (32px copy), confidence, sort_order |
| `scan_job` | id, restaurant_id, pages, status, error, started_at, finished_at |
| `event` | restaurant_id, type (scan, save, unsave), dish_id, day, count (aggregated) |

Keeping `menu_version` separate from the live menu is what makes "replace menu, compare, then confirm" safe.

---

## 7. Diner web page requirements

- Loads in about 2 to 3 seconds on a weak mobile connection. Menu JSON is small, images are resized to the reel size, the backdrop copy is about 1 KB, and below-the-fold dishes load lazily.
- **Sideways swipe with snap between categories, vertical swipe with snap between dishes inside a category** (one dish per screen). Nested swiping is the riskiest part of the page on real phones, so test it first. A known pitfall: the vertical scroll area must not block sideways scrolling from reaching the category pager (use "contain" for vertical overscroll only).
- **Fits all phones.** Fluid layout, no fixed pixel frame: the page uses the full width and height, sizes the picture from the space available (it never overlaps the buttons or the text), scales the name and price with the width, and respects the bottom safe area (home bar). This relies on modern CSS (container query units, dynamic viewport height), which means about **iOS 16 and Android Chrome 105 and later**. Check the share of your diners on older browsers and add a simpler fallback layout if it matters. Prototype checks passed at 360×640, 390×844 and 430×932.
- Test on **real phones**: older Android, iPhone Safari, and an in-app browser (many people scan from the camera and it opens inside another app).
- The picture is **exactly centred** horizontally; the Save and My list buttons sit below it on the right.
- Respect "reduce motion". The slight float animation on the picture is optional.
- Mouse support on computers: trackpad, Shift + wheel, and click and drag to switch categories. Tapping a button must still work after a drag. Test both with a mouse and with a finger.
- My list is stored locally on the phone. Saves are sent as simple anonymous counts. No login.
- Works if the owner's menu changes between visits: always reads the latest published JSON.
- QR link is permanent: `your-domain/<slug>`. The slug is chosen at sign-up and never changes.
- Printable QR card: QR and one line ("Scan to see the menu"). The diner screen itself shows no restaurant name.

---

## 8. Security and abuse

Because there is no ordering and no diner login, the risk surface is small.
- Owner login by phone OTP. Rate limit OTP requests.
- Only the owner can edit their restaurant. Enforce on the backend, not just in the app.
- Uploaded files: check type and size, scan for malware, strip metadata.
- Diner page is read-only and cached. There is nothing to submit.
- Keep a way to take a restaurant's page down quickly (yours and theirs).

---

## 9. Schedule (about 8 weeks, one or two developers)

| Weeks | Work | Done when |
|---|---|---|
| 1 | Collect 30+ real menus. Prototype extraction on them. Measure price accuracy and cost per menu | You know if extraction is good enough, and what it costs |
| 2 | Backend setup, auth, database, storage. Diner page v0 reading a hand-made menu JSON | A hand-made menu shows in reels on real phones, swiping works both ways |
| 3 to 4 | Owner app: sign-up, capture or upload, build progress, check screen, publish | An owner can go from photo to live menu |
| 5 | Owner app: Menu tab (add, edit, move, delete, photo), QR download and print card | Everything in the "manage later" tab works except replace |
| 6 | Replace-menu with comparison. Insights tab. Event tracking | Menu can be updated safely. Basic numbers appear |
| 7 | Hardening: bad photos, slow networks, large PDFs, errors, languages. Real-phone testing of the diner page | No crash on the 30 test menus, diner page fast on slow 4G |
| 8 | Pilot with 5 restaurants. Be present on day one at each | 5 live menus with real diners |

If extraction accuracy in week 1 is poor, stop and fix it before building anything else. Everything depends on it.

---

## 10. How we will know it works (pilot, 4 to 6 weeks)

| Question | Measure | Rough pass mark (set before the pilot) |
|---|---|---|
| Can an owner set up fast? | Time from first photo to Publish | Under 5 minutes for most owners |
| Is the scan good enough? | Share of dishes the owner had to correct | Under 1 in 10 |
| Do diners scan? | Scans per table per day | Agree a number with each owner |
| Do diners use the swipe? | Dishes viewed per scan, categories visited per scan | Agree a number before the pilot |
| Do diners use My list? | Share of scans that saved a dish, dishes per list | Agree a number before the pilot |
| Do photos matter? | Saves per dish view, with photo vs plate illustration | Photo dishes clearly ahead, or the plain illustration is enough |
| Does it help the restaurant? | Owner and waiter feedback, "do customers decide faster or ask fewer questions" | Owners say yes without being led |
| Will they pay? | Ask for a commitment after the trial | At least some of the 5 say yes at your price |

Write the pass marks down before the pilot starts, so you cannot talk yourself into a pass afterwards.

---

## 11. Pricing (to decide after week 1)

- Free for the first pilot restaurants in exchange for feedback.
- After that, a simple monthly price per restaurant. Decide it from the real per-menu cost and what owners say they would pay, not from guesses now.
- Possible paid extras later: photo service, extra QR designs, multiple branches, ordering.

---

## 12. Risks and what to do about them

| Risk | What to do |
|---|---|
| Wrong prices from the scan | Flag uncertain prices, never guess, review screen sorts flagged rows first, measure on 30+ menus |
| Bad photos from owners | In-app framing guide, blur and glare check, retake prompt, multi-page capture |
| Dishes without photos look plain | Nudge owners to add photos right after publishing, make "Add photo" a one-tap camera flow, add category cover photos if needed |
| Looks like "just another QR menu" | Position around diners choosing faster and owners seeing what is saved. Show the "most saved dishes" insight in the pilot |
| Diner page breaks on some phones | Test early on real devices, keep the page light. The fluid layout needs modern browsers (iOS 16+, Chrome 105+), so measure how many diners are older and add a fallback if needed |
| Owners do not update the menu | Make Replace menu a two-minute flow. Remind them when prices usually change |
| Acquiring owners is slow and costly | Do the first 10 in person. Ads come after you have proof and a script that works |
| Language and script coverage | Pick the first languages from the first restaurants, test those, add more later |

---

## 13. Decisions needed from you

1. First city and languages for the pilot.
2. Which framework you will build the owner app in.
3. Whether to use one QR for the whole restaurant (simple, recommended for v1) or one per table (needed later for ordering).
4. Domain for Cravely, because the QR link depends on it. Check availability of the name and the domain, and the trademark, before printing anything.
5. Who will personally sign up the first 5 restaurants.

---

## 14. What comes after the MVP, in order

1. Photo help: bulk photo capture, photographer partnerships.
2. Table QR codes and **dine-in ordering with staff confirmation** (only when several pilot owners ask for it).
3. Online payment.
4. Takeaway as a separate flow.
5. Web portal, multiple branches, staff accounts.
