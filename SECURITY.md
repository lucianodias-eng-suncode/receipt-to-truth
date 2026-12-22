# Security

## Reporting a vulnerability

Report it privately to contact@digitalprojects.dev. Please include the steps to reproduce, the affected commit and the impact you see. Do not open a public issue first. Reports are answered in good faith. There is no bug bounty program.

## Supported versions

Only the latest commit on `main` is maintained.

## Scope

In scope: The code in `apps/web/`, `workers/api/` and `scripts/`.

Out of scope (documented limits, not vulnerabilities):

- Records are a personal ledger, not tax or accounting documents.
- The API has no login and no rate limit: add both before exposing it publicly.
- Without a KV namespace, idempotency lasts only while the Worker instance lives; KV is eventually consistent.
- Receipts are typed by hand: there is no photo or OCR.
- Data stays in the browser; clearing site data deletes it, so export a backup.

## Design

Body limit of 4 KB, strict validation, hashed idempotency keys, CORS allow list, restrictive Content-Security-Policy and no third-party code.
