# Putting the owner app online

One Node server: login, menu reading, the owner app, and the menu pages the QR codes open. It needs **https**, and either a
**database** (recommended) or a disk that is never wiped. Run **one copy** of it (menus are held in memory).

## Go-live checklist (real stores)
| # | Do this | Settings |
|---|---|---|
| 1 | Domain with https | `BASE_URL=https://your-domain`, `NODE_ENV=production`, `TRUST_PROXY=1` |
| 2 | Database: create a free Postgres (Neon or Supabase, Mumbai region if offered) | `DATABASE_URL` |
| 3 | Real SMS: MSG91 (or Twilio) with DLT sender and template approved | `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` then `npm run sms-test -- 98XXXXXXXX` |
| 4 | Menu reading | `GOOGLE_VISION_API_KEY`, `ANTHROPIC_API_KEY` (set spend limits on both) |
| 5 | Razorpay: finish business verification, make a monthly and a yearly Plan, add the webhook | `RAZORPAY_*`, `PRICE_MONTHLY`, `PRICE_YEARLY` |
| 6 | Business details, then read the legal pages and have them checked | `BUSINESS_NAME`, `BUSINESS_ADDRESS`, `SUPPORT_EMAIL`, `SUPPORT_PHONE` |
| 7 | **Remove the test settings** | no `ACCESS_CODE`, no `TEST_MODE`, no `ALLOW_DEMO_SMS`, no `POPULAR_MIN` |
| 8 | Uptime monitor on `GET /healthz` (503 means the database is not answering) | |

The app refuses to start in production without real SMS (unless a passcode is set), and if `DATABASE_URL` is set but the
database cannot be reached it stops rather than start empty. On the first start with a new database, the data already in the
data folder is copied into it.

**Razorpay webhook:** `https://your-domain/webhooks/razorpay`, events `subscription.*`, with the same secret as
`RAZORPAY_WEBHOOK_SECRET`. Try a payment in Razorpay **test mode** first.

**Give a store the paid plan by hand** (a pilot, a refund, a friend): set `ADMIN_CODE`, then
```
curl -X POST https://your-domain/api/admin/plan -H "x-admin-code: YOUR_CODE" -H "Content-Type: application/json" -d '{"storeId":"abc12345","plan":"paid"}'
```
The store id is the end of its menu link (`/m/abc12345`). A live subscription always counts as paid.

## Releases and UAT
Order: this computer (dev), pulpyfi.com (UAT), then the cloud (production). Every release is a tag on `main`; the same
package goes to UAT and later to production, only the settings differ.
```
git tag v1.2 && git push origin main v1.2
cd store-app && node tools/make-package.js v1.2     # writes _deploy/scrollmymenu-v1.2.zip
```
UAT settings: `NODE_ENV=production` (keeps menus outside the app folder, so a redeploy does not wipe them),
`BASE_URL=https://www.pulpyfi.com`, `ACCESS_CODE`, `TEST_MODE=0`, `ADMIN_CODE`, and the two reading keys.
GitHub does the same for every tag (`.github/workflows/release.yml`): it tests the tagged code, builds the package and
attaches it to the release page. Download that file for UAT, and later use the same one for production.
To roll back, upload the previous release's package. Keep the old zips.

## Private test on a public address
Set `ACCESS_CODE`. Nobody can reach the app without it (menu pages, their photos, the legal pages and `/healthz` stay public),
the login code is shown on screen, every login starts clean and every store is paid. Never use these for real stores.

## Running it
```
npm install && npm start                      # the entry file is start.js
docker build -t scrollmymenu . && docker run -p 3000:3000 -v scrollmymenu-data:/data --env-file .env.production scrollmymenu
```

## Hostinger (current test copy)
Node.js web app on pulpyfi.com (Single plan, Express, Node 20, entry file `start.js`, build command **None**). Update: hPanel >
Websites > Reupload on the app card > Upload new files > Save and redeploy. The upload zip must not contain `.env`,
`node_modules`, `data` or the `build:static` script. Keys and passcodes are typed into hPanel by the owner. The app restarted
often there on 19 Dec 2026; use a database, and watch the runtime logs, before putting real stores on it.

## Backups
With a database, use the provider's backups (check how long they are kept). Without one, copy the whole data folder
(`db.json`, `stats.json`, `feedback.json`, `session.secret`, `media/`) somewhere else every day.
