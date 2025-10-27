## 0.1.1

- Added Java-compatible response envelope toggle via `compatResponseEnvelope?: 'java' | 'node'` (default `java`).
- `POST /filter`: When `compatResponseEnvelope` is `java`, responses are wrapped as `{ data: { content, page, size, totalElements } }`.
- `POST /filter/cursor`: Java envelope `{ data: { content, next } }` replacing legacy `{ items, nextCursor, size }` (kept when `compatResponseEnvelope='node'`).
- `POST /filter` supports `includeIds` query params to promote items to the top of the first page, preserving order and avoiding duplicates.
- `GET /options/by-ids` and `POST /options/filter` remain unchanged (`{id,label}` contracts preserved).

