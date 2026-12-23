# 08. Figma Make prompts used (condensed)

Figma Make output cannot be imported into Claude automatically. The flow was: run the prompt in Figma Make, share a screenshot or link, and rebuild the chosen variant in the Claude artifact.

## Prompt 1: three top-notch variants

> Redesign a reel-style restaurant menu for millions of users on any phone. Input is only categories, and under each category items with a square image, a title, a price (any currency) and a 1–3 line subtext. Make it feel like Instagram Reels: one item per screen, swipe up/down for items, sideways for categories, endless loop. Only two actions: Save (double-tap anywhere also saves, with a small animation) and My list. Show the restaurant name, position in the whole menu ("20 / 60") and the current category, with micro-interactions: item entrance, save feedback, category change, first-time swipe hint, image loading.
> Hard performance rules: one compressed square image per item (about 480 px, 40 KB or less), no separate background image (use the image's dominant colour or a tiny blurred thumbnail), lazy loading with a loading placeholder, one light font, simple vector icons, no heavy effects.
> Must never break: 320×568 up to tablets and foldables, landscape, notches, large text, right-to-left languages, Save and My list never move between items. Stress cases: very long title, no price, no subtext, no image, very long store name, a category with 1 item, a category with 30 items.
> Deliver 3 genuinely different variants with the main screen, My list sheet, saved moment, loading state, no-image state, small phone, normal phone and landscape, plus a comparison table (speed, data, readability, one-hand reach, delight) and a recommendation.

Result chosen: variant 02 "After Dark" (full-bleed photo, bottom pill buttons).

## Prompt 2: fix the issues found in "After Dark"

Keep the full-bleed photo, bottom Save / My list pills, header, hints, toast and edge states. Fix six things:
1. Bring back category navigation (slim strip of text chips, active one centred).
2. Give each item its own mood (tint the gradient and background with a dark version of the photo's dominant colour, taken from a stored value, no extra download).
3. Make small text readable (at least 13 px; description 15–16 px; tap targets at least 44 px).
4. Protect the photo from long titles (2 lines, photo at least 45% of the height even at 320×568).
5. Slim the bottom action band (44 px buttons, no divider, thumb zone).
6. Show the double-tap affordance (hint step and bookmark burst at the tap point).

## Tab-strip mock-ups (ChatGPT image generation)

Three prompts were used to see only the top strip (store name, count, tabs) over a bright soup photo: (1) one continuous dark fade from header into tabs with the active tab in yellow text and underline, (2) tabs on a solid dark bar, (3) tabs in a floating frosted-glass bar. Option 1 was chosen and built.
