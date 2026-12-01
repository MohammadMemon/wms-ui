# WMS UI (`wms-ui`)

React + TypeScript frontend for the 5×5 Warehouse Management System.

## Related Links

- **UI Repository**: [github.com/MohammadMemon/wms-ui](https://github.com/MohammadMemon/wms-ui)
- **API Repository**: [github.com/MohammadMemon/wms-api](https://github.com/MohammadMemon/wms-api) ([API Setup README](https://github.com/MohammadMemon/wms-api/blob/main/README.md))
- **Design Document**: [`DESIGN.md`](./DESIGN.md)
- **AI Usage**: [`AI_USAGE.md`](./AI_USAGE.md)
- **Hosted UI**: [https://wms-ui-steel.vercel.app/](https://wms-ui-steel.vercel.app/) (Login: [https://wms-ui-steel.vercel.app/login](https://wms-ui-steel.vercel.app/login))
- **Hosted API**: [https://wms-api-as9o.onrender.com](https://wms-api-as9o.onrender.com) (Health: [https://wms-api-as9o.onrender.com/health/](https://wms-api-as9o.onrender.com/health/))

## Supported Runtime

- Node.js 20+ (verified on Node v22.14.0, npm 11.7.0)

## Local Setup

1. **Backend (`wms-api`)** — see [wms-api README](https://github.com/MohammadMemon/wms-api/blob/main/README.md) for Python setup (`3.11+`):

```bash
python manage.py migrate --noinput
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload
```

2. **Frontend (`wms-ui`)**:

```bash
npm install
npm start
```

Production build:

```bash
npm run build
```

## Environment Variables

- `HOST`: dev server bind host (default `127.0.0.1`)
- `PORT`: dev server port (default `5173`)
- `VITE_API_BASE_URL` / `API_BASE_URL` / `REACT_APP_API_BASE_URL`: backend API base URL (default `http://127.0.0.1:8000`)
- `UI_BASE_URL` / `BASE_URL`: target UI URL for Playwright tests (default `http://127.0.0.1:5173`)
- `PLAYWRIGHT_JSON_OUTPUT_FILE`: path for full Playwright JSON report (default `playwright-report.json`)
- `EVAL_ADMIN_USERNAME` / `EVAL_ADMIN_PASSWORD`
- `EVAL_AUDITOR_USERNAME` / `EVAL_AUDITOR_PASSWORD`
- `EVAL_TECHNICIAN_USERNAME` / `EVAL_TECHNICIAN_PASSWORD`

## Demo Usernames

- Admin: `demo_admin`
- Auditor: `demo_auditor`
- Technician: `demo_technician`

## End-to-End Tests

Start the API (`wms-api`) and UI (`npm start`), then run:

```bash
npm test
```

Latest recorded local run (Chromium, against freshly seeded Django API + Vite dev server using `EVAL_*` variables): **10 passed (35.4s; repeat run 10 passed in 35.0s)** — covering RBAC per role, dynamic Load/Unload + cleanup, ≤5s multi-session sync across two browser contexts, Shuttle & Auditor Dashboard rendering, Admin user CRUD, 409 conflict & A1 rejection, Auditor 403 enforcement, 401 auto-logout on token revocation, pallet Shift, and 375px mobile layout. Backend unit/API suite (`python manage.py test warehouse`): **9 passed**.

## Known Limitations

- Multi-session map sync uses 3-second polling rather than WebSockets.
- Hosted free-tier API instances (Render) may experience cold-start delays (~30–50s) if restarted, though an UptimeRobot monitor pings `/health/` every 5 minutes to prevent idle sleep.
- DRF auth tokens are stored in `localStorage` (subject to XSS risk if scripts were injected), do not expire automatically, and are shared per user across concurrent sessions (logging out in one session revokes the token for all sessions of that user).
- Login endpoint has no rate-limiting/throttling configured.
