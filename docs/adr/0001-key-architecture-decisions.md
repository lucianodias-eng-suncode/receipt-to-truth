# ADR 0001: key architecture decisions

Status: accepted (December 2026)

## Context

Small expenses are typed with a weak connection, lost, or sent twice when the app retries.

## Decisions

- **Queue first.** The device is the source until the API confirms.
- **Idempotency keys.** Retries are safe.
- **No Background Sync dependency.** It is not available on every browser.

## Consequences

- Records are a personal ledger, not tax or accounting documents.
- The API has no login and no rate limit: add both before exposing it publicly.
- Without a KV namespace, idempotency lasts only while the Worker instance lives; KV is eventually consistent.
- Receipts are typed by hand: there is no photo or OCR.
- Data stays in the browser; clearing site data deletes it, so export a backup.
