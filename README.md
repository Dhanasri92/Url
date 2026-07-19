# URL Shortener Service

A REST API + minimal demo UI for shortening URLs, built with Node.js, Express, and SQLite (`better-sqlite3` — no external DB server needed).

## Setup

```bash
npm install
npm start
```

Server runs at `http://localhost:3000`. Open that URL in a browser for the demo UI, or hit the API directly.

## Data model

Each short URL row: `short_code`, `original_url`, `created_at`, `updated_at`, `clicks`, `last_accessed_at`.

## API

### 1. Create a short URL
`POST /api/urls`
```json
{ "url": "https://example.com/some/long/path", "customCode": "my-code" }
```
`customCode` is optional (3–32 chars, letters/numbers/`-`/`_`). If omitted, a random 7-char code is generated.

**201 Created**
```json
{
  "shortCode": "my-code",
  "shortUrl": "http://localhost:3000/my-code",
  "originalUrl": "https://example.com/some/long/path",
  "createdAt": "2026-07-17 10:00:00",
  "updatedAt": "2026-07-17 10:00:00",
  "clicks": 0,
  "lastAccessedAt": null
}
```

### 2. Retrieve the original URL
- **Redirect (browser use):** `GET /:shortCode` → `302` redirect to the original URL, and increments `clicks`.
- **Info (API use, no redirect):** `GET /api/urls/:shortCode` → returns the JSON object above without incrementing clicks.

### 3. Update a short URL
`PUT /api/urls/:shortCode`
```json
{ "url": "https://new-destination.com", "newCode": "new-code" }
```
Both fields optional — send either or both.

### 4. Delete a short URL
`DELETE /api/urls/:shortCode` → `204 No Content`

### 5. Get stats
`GET /api/urls/:shortCode/stats`
```json
{
  "shortCode": "my-code",
  "originalUrl": "https://example.com/...",
  "clicks": 42,
  "createdAt": "...",
  "updatedAt": "...",
  "lastAccessedAt": "..."
}
```

### Bonus: list all
`GET /api/urls` → array of all short URLs (used by the demo UI).

## Notes / next steps
- Collision-safe: random codes are checked against the DB and regenerated on the rare clash.
- Validation: rejects non-http(s) URLs and malformed custom codes; returns `409` on duplicate codes.
- For production: add rate limiting, auth for management endpoints, an expiry field (TTL), and swap SQLite for MySQL/Postgres if you need multi-instance scaling (schema translates directly).
