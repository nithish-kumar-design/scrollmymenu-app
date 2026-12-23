# Putting the owner app online

The owner app is a Node server (login, uploads, reading menus, the menu pages the QR codes open). GitHub Pages cannot run it; it needs a host that runs Node or Docker with a **persistent disk** (menus and photos are saved on disk) and **https**.

## What you need
1. A host that runs Docker or Node 22 with a small persistent disk (for example Render, Railway, Fly.io, or any VPS). Mount the disk at `/data` (or set `DATA_DIR`).
2. A domain with https (for example `scrollmymenu.com`). The QR codes point to it, and phone sharing only works on https.
3. An SMS provider for the login code (Twilio is built in; India needs DLT registration for the sender and template).
4. The two API keys: Google Cloud Vision (reads photos) and Anthropic (Claude Haiku 5.5 organises the text).

## Settings (environment variables)
| Name | Value |
|---|---|
| `NODE_ENV` | `production` |
| `BASE_URL` | `https://your-domain` (must be https) |
| `SESSION_SECRET` | a long random string (`openssl rand -hex 32`) |
| `TRUST_PROXY` | `1` when behind the host's proxy |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | your SMS sender |
| `GOOGLE_VISION_API_KEY` | key restricted to the Cloud Vision API (and to the server's IP once it is fixed) |
| `ANTHROPIC_API_KEY` | key with a monthly spend limit set in the Anthropic Console |
| `OPENAI_API_KEY` | optional: generated item photos (without it, simple drawn pictures are used) |

The app **refuses to start in production** if real SMS is not set up (the demo login shows the code on screen) or if `BASE_URL` is not https.

## Run with Docker
```
docker build -t scrollmymenu .
docker run -p 3000:3000 -v scrollmymenu-data:/data --env-file .env.production scrollmymenu
```
Health check: `GET /healthz`.

## After it is live
- Open the site on a phone, log in with a real number, upload a menu, check the QR, Share (the phone's own share sheet) and Edit.
- Back up the `/data` folder (it holds `db.json`, its `.bak`, and the photos).
- Set a Google Cloud budget alert and the Anthropic spend limit.
- Restrict the Google key to the server's IP address.

## Private test on a public address (no real SMS yet)
Set `ACCESS_CODE` to a passcode you choose. Then nobody can reach the app, its files or its API without entering it (the customer menu pages `/m/...`, their photos and `/healthz` stay public, because QR codes open them), and the on-screen login code is allowed in production. Give the passcode only to people you trust: anyone who has it can use your Google and Anthropic credit (each owner is limited to 10 uploads a day).

## What a host start needs (v1.1)
Only these settings: `NODE_ENV=production`, `GOOGLE_VISION_API_KEY`, `ANTHROPIC_API_KEY`, and either real SMS (`TWILIO_*`) or `ACCESS_CODE`. The rest is automatic: the signing secret is made once and kept in the data folder, the public address is taken from each request unless `BASE_URL` is set, `TRUST_PROXY` is on in production, and the data folder defaults to `~/scrollmymenu-data` (outside the app folder, so a new deployment never erases menus; override with `DATA_DIR`). Upload package: `D:\reel based menu startup\_deploy\scrollmymenu-v1.1.zip` (no secrets inside).

## Hostinger (checked 19 Dec 2026)
The account has a **Single Web Hosting** plan whose one website slot is used by pulpyfi.com. Adding a Node.js web app asked for an upgrade to Premium Web Hosting (about 9,906 rupees for 48 months, or 249 rupees a month on a 12-month term), so nothing was deployed and nothing was bought. Before paying, confirm in Hostinger that the plan includes Node.js web apps. The existing pulpyfi.com site must not be used as a deploy target: a deploy overwrites the whole target website. pulpyfi.com's DNS is not at Hostinger (the page offers a domain transfer), so a subdomain such as menu.pulpyfi.com needs a DNS record added where the domain is registered; Hostinger's free temporary address works without that.

## Live on Hostinger (19 Dec 2026)
Deployed as a Node.js web app on pulpyfi.com (Single plan, Express, Node 20, entry file `start.js`, build command None). Settings: NODE_ENV, GOOGLE_VISION_API_KEY, ANTHROPIC_API_KEY, ACCESS_CODE (typed by the owner in hPanel). The old PHP site was backed up first (`_backup/pulpyfi-site-backup-2026-12-19.zip`) and deleted, including its DNS zone. To update: hPanel > Websites > Reupload on the app card > Upload new files > Save and redeploy. Hostinger loads the entry file, so it must call listen() itself: that is why `start.js` exists (server.js only listens when run directly). The zip has no `build:static` script (demo only). Checked: https://www.pulpyfi.com/healthz returns ok, the home page shows the passcode screen.
