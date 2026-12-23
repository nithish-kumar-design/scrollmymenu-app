# 01. Product

## The idea

A "reel based menu" for any business. The owner lists categories and items; customers scan a QR code and browse the items one full screen at a time, swiping like Instagram reels.

## Two pieces

| Piece | Who uses it | Status |
|---|---|---|
| **Owner app** | The business owner or manager. Take a photo or PDF of the menu, scan it, check the items, publish, get a QR code. Manage later. | **Not built.** |
| **Diner menu page** | The customer. Scan the QR code, a mobile web page opens. | **Built and live.** |

## What the customer can do (and only this)

- Swipe **up/down** to move between items, **sideways** to move between categories.
- **Save** an item (button, or double-tap anywhere on the item).
- Open **My list** to see the saved items with their prices, remove them, undo, or clear.

## Out of scope on purpose

No ordering, no payments, no likes, no list/reel toggle, no per-item options, no estimated total (prices are free text, so they can't be added up).

## Every business uses one standard

Business name, then categories, then under each category a list of items. An item has:

1. **Title** (required)
2. **Price** (any text: "₹30", "$30", "RS 30", "From 499", "Ask us"; optional)
3. **Description** (optional)
4. **Image** (optional, square)

There is no per-business colour or layout. The accent colour is always Cravely yellow `#FFD24A`.

## Scale and goals

- Must work on thousands of phone sizes, in any region, and stay fast on weak networks.
- One compressed photo (about 40 KB) per item; the same image also tints the screen, so there is no separate background image.
- Fully responsive: safe areas (notches), landscape, large text, right-to-left languages.

## Who it fits

About 200 of the 278 business types in the brief fit well. See `07-DATA-FORMAT-AND-BUSINESS-FIT.md`.
