# Receipt to Truth: user guide

For anyone who wants to note expenses quickly, even without a connection.

## Get the kit

1. Download [receipt-to-truth.zip](https://github.com/lucianodias-eng-suncode/receipt-to-truth/releases/latest/download/receipt-to-truth.zip) and unzip it.
2. You need Node.js 22 or newer; a Cloudflare account only to publish.

## Run it on your computer

Open a terminal in the unzipped folder:
```bash
node scripts/serve.mjs
```
Open http://127.0.0.1:8080.

## Use it

Type the store, total and currency and press `Add receipt`. Entries show `pending` until confirmed; `Retry queue` sends them again.
`Export backup (JSON)` saves a copy of your data.

## Publish (optional)

Deploy the API, then set its address in `apps/web/config.js` and in the Content-Security-Policy of `index.html`, and set `ALLOWED_ORIGINS`.
```bash
cd workers/api
npx wrangler deploy
```
Publish `apps/web` on Cloudflare Pages. Add login and rate limiting first if others can reach it.

## Help

Open an issue at https://github.com/lucianodias-eng-suncode/receipt-to-truth/issues or write to contact@digitalprojects.dev. Do not send personal data.
