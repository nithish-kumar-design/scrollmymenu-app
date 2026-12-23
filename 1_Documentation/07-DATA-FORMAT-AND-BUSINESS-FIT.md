# 07. Data format and business fit

## Data a store provides

```json
{
  "name": "Your Store Name",
  "categories": [
    {
      "name": "Starters",
      "items": [
        {
          "title": "Paneer Tikka",
          "price": "₹260",
          "subtext": "Charred paneer with mint chutney",
          "image": "img/pt.jpg",
          "color": "#5A2A1F"
        }
      ]
    }
  ]
}
```

| Field | Required | Notes |
|---|---|---|
| `name` (store) | yes | Shown in the header, clipped to 24 characters. |
| category `name` | yes | Shown as a tab. Order is the swipe order. |
| `title` | yes | Max 2 lines on screen. About 34 characters is safe. |
| `price` | no | Free text, shown exactly as typed. Max 1 line. Hidden if empty. |
| `subtext` | no | Max 2 lines on screen. About 70 characters is safe. Hidden if empty. |
| `image` | no | One square photo, compressed (about 480 px, about 40 KB). Without it the screen shows the initials on a coloured background. |
| `color` | no | Dominant colour of the image, as `#RRGGBB`. The owner app should compute it at upload. It tints the fade and background. |

The sample data lives in the `STORE` object at the top of the script in `2_Source_Code_Edit_Here/Main.dc.html`.

## Which of the 278 business types fit

The brief: every business has a name, categories, and items with name, price, image and optional description. The screen supports exactly that.

**Fits well (about 200 types, roughly 80%)**: food and beverage, salons and spas, gyms and studios, car and bike services, clothing / shoe / gift / decor shops, rentals, home services, classes and coaching, pet care, event services.

**Fits, with a limit**
- Hotels, resorts, homestays, holiday packages: one photo per room type or package; the 2-line description can't hold dates or capacity.
- Real estate, dealerships, jewellery, electronics, industrial equipment: need specs and several photos.
- Clinics, lawyers, accountants, consultants: work as a list of services with "from ₹…" prices, usually without images, and no booking.

**Does not fit well**
- Huge catalogues (supermarkets, grocery, hardware, fabrics, mobile accessories, pharmacies): too slow one item at a time.
- Live information (cinema showtimes, EV charger availability, ticket slots).
- Items with choices (sizes, colours, add-ons): only a short note on the price line, e.g. "S ₹199 / L ₹299".

## Suggested additions if needed

Store-level Call / WhatsApp / Book button; compact list view for large catalogues; up to 3 photos per item.
