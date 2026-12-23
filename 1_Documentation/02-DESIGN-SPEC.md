# 02. Design spec: the diner screen (final)

One item per screen, full height of the phone. Portrait is the main layout; landscape has its own.

## Layout, top to bottom (portrait)

1. **Photo**: full width, starting at the very top of the screen. Height is about 61% of the screen on a tall phone (never more than 72%). The photo fades into the item's colour at the bottom. Items without a photo show a large ring with the item's initials on a coloured background.
2. **Header text, over the photo's top fade**: store name on the left (maximum 24 characters, then "…"), position "7 / 60" on the right. A soft dark gradient sits behind it.
3. **Category tabs, under the header text, also over the photo**: plain text tabs. The active tab is bold yellow with a short underline; the others are white. The tab strip scrolls sideways and keeps the active tab centred. Tapping a tab jumps to that category.
4. **Text block (three parameters only), bottom-aligned, fixed height**:
   - **Title**: bold, 26.5 px (scales 22–28 px with screen width), **maximum 2 lines**, then "…".
   - **Price**: bold yellow, 24 px, **maximum 1 line**, then "…". Shown exactly as typed. Hidden if empty.
   - **Description**: 15 px, **maximum 2 lines**, then "…". Hidden if empty.
   Every item uses the same sizes; text never shrinks to fit.
5. **Two buttons, fixed at the bottom**: **Save** (turns yellow and says "Saved") and **My list** (white, with a count badge). They never move between items.

The very first item also shows one small bouncing chevron above its title. No other item shows any swipe cue.

## Behaviour

- **Vertical**: one item per swipe (native scrolling with snap). At the last item of a category the next swipe slides into the next category's first item; at the first item, swiping back goes to the previous category's last item.
- **Sideways**: one category per swipe. From the first category, swiping back goes to the last; from the last, going forward goes to the first. The menu is endless in both directions.
- **Double-tap anywhere** on an item saves it, with a bookmark burst where the finger landed.
- **Mouse wheel / trackpad**: one item per flick, and the same wrap-around.
- **Keyboard**: arrow keys, Page Up/Down.
- **Entrance**: title, price and description rise in each time an item comes into view.
- **First visit hint**: a 3-step overlay (swipe up, swipe sideways, double-tap). Only a real swipe, wheel turn or key press dismisses it (a plain touch does not). It shows on up to 3 visits, until the person swipes.
- **My list sheet**: list of saved items with prices as typed, remove button per item, Undo, Clear, "Keep browsing". Empty state: "Your list is empty". No total.
- **The browser's own address bar stays put**: the page itself never scrolls; each category scrolls inside the screen.

## Landscape phones

The photo becomes a rounded square card on the left; title, price, description and the two buttons sit on the right. The tabs sit in a solid dark row above.

## Colours and type

- Background `#0F0E0C`; each item is tinted with a dark version of its own colour.
- Accent (price, active tab, Saved button, count badge): `#FFD24A`.
- Fonts: Bricolage Grotesque (titles, store name) and DM Sans (everything else), loaded from Google Fonts.

## Safe areas

Notch and home-bar spacing is capped (top 44 px, bottom 28 px, sides 40 px) so no device can reserve too much empty space.

## Performance rules

- One compressed square photo per item (480 px, about 40 KB).
- Photos load lazily: only the first 8 (about 340 KB) on opening; the rest as you scroll. A failed photo retries up to 6 times and shows a pulsing placeholder while loading.
- The page is one 49 KB file plus the photos. No framework.
