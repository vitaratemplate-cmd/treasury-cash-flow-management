# AWS Lambda limits and library choices

The backend is one Lambda function behind an HTTP API in preview.

## Limits

| Limit | Value | Consequence |
|---|---|---|
| Runtime | Node.js 24, arm64, 512 MB | Libraries must run on arm64 Linux |
| Request time | 29 seconds | Finish all work inside the request |
| Request and response size | 6 MB | Paginate lists. CSV import is sent as text in the JSON body |
| Package size | 50 MB zipped, 250 MB unzipped | Base backend is about 18 MB unzipped |
| Environment variables | 4 KB in total | Keep `backend/.env` small |
| Disk | Read-only except `/tmp` | No files written by the app survive |
| Routing | Only `/api/*` reaches the backend | Health is `/api/health` |
| Instances | Many, cold-started, no shared memory | No in-memory state or caches |
| Connections | HTTP only, buffered | No WebSockets, SSE or streaming |
| Build | Built on x86, runs on arm64 | No native add-ons |
| Seed | Runs once in the build, 120 s | Keep it fast and idempotent |

## Libraries

| Need | Use | Avoid |
|---|---|---|
| Password hashing | `bcryptjs` | `bcrypt`, `argon2` |
| Auth | `jsonwebtoken`, Authorization header | memory sessions |
| Database | `mongoose` through `config/database.ts` | a second `mongoose.connect`, SQLite |
| Upload | `multer` `memoryStorage`, small files | `diskStorage`, `uploads/` |
| PDF / Excel | pure JS, in memory | `puppeteer`, `playwright` |
| Scheduling | work inside a request | `node-cron`, `agenda`, `bull`, Redis |
| Real time | polling | `socket.io`, `ws`, SSE |
| Logging | `console.log` | file transports |
| Dates | `Date`, `date-fns` | `moment` |
| Processes | none | `child_process`, ffmpeg |

## Code rules

- `app.ts` exports the app. `listen()` only in `server.ts`.
- No timers, intervals or background loops. The AI features (categorize, forecast, alerts, anomalies) run inside the request.
- Limit queries (`limit` at most 100) and select only the fields the screen needs.
- Do not log or return secrets.
