# Receipt to Truth

**Documents, English · Português · Français:** [Project brief](receipt-to-truth-dec-2026.pdf) · [User manual](docs/receipt-to-truth-manual-dec-2026.pdf) · [Quick guide](docs/receipt-to-truth-quick-guide-dec-2026.pdf)

**An offline-first receipt ledger PWA with an idempotent Cloudflare Worker API.**

[![CI](https://github.com/lucianodias-eng-suncode/receipt-to-truth/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/lucianodias-eng-suncode/receipt-to-truth/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

> **MVP kit:** [download the zip](https://github.com/lucianodias-eng-suncode/receipt-to-truth/releases/latest/download/receipt-to-truth.zip) · **[User guide](docs/USER-GUIDE.md)**

## Overview

- **Problem:** Small expenses are typed with a weak connection, lost, or sent twice when the app retries.
- **Solution:** Receipts are queued on the device and sent with an idempotency key; the Worker validates and normalizes them and answers retries without processing them again.
- **Evidence:** Tests cover CORS, idempotent replay, key reuse, hostile bodies, the offline queue and storage failures.

## Architecture

```mermaid
sequenceDiagram
  participant U as PWA
  participant Q as Local queue
  participant W as Worker API
  U->>Q: save receipt + key
  Q->>W: POST with Idempotency-Key
  W-->>Q: 200 (or replay)
  Q->>Q: mark confirmed
```

## Quick start

Requires Node.js 22 or newer; a Cloudflare account only to publish.

```bash
node scripts/serve.mjs
```

## Languages

English (default) and French, picked from the browser language, which follows the system. The French text has not been reviewed by a native speaker.

## Tests

```bash
node --test
```

## Limits

- Records are a personal ledger, not tax or accounting documents.
- The API has no login and no rate limit: add both before exposing it publicly.
- Without a KV namespace, idempotency lasts only while the Worker instance lives; KV is eventually consistent.
- Receipts are typed by hand: there is no photo or OCR.
- Data stays in the browser; clearing site data deletes it, so export a backup.

## Verify the download

```bash
gh attestation verify receipt-to-truth.zip --repo lucianodias-eng-suncode/receipt-to-truth
```

## About

SUN CODE .dev Solutions. A free, technological and educational project, open to dialogue: contact@digitalprojects.dev. Provided as is, under the MIT license.

## Mobile check

Android (Chromium engine) and iPhone (WebKit engine), portrait and landscape, run in CI (`mobile.yml`). Engines and screens are emulated: physical phones are not tested.
