# WMS UI (`wms-ui`)

React + TypeScript frontend for the 5×5 Warehouse Management System.

## Related Links

- **API Repository**: `../wms-api` ([`wms-api/README.md`](../wms-api/README.md))
- **Design Document**: [`DESIGN.md`](./DESIGN.md)
- **AI Usage**: [`AI_USAGE.md`](./AI_USAGE.md)
- **Hosted UI / API**: *(Add hosted URLs after deploying to Vercel/Netlify and Render)*

## Supported Runtime

- Node.js 20+ (verified on Node v22.14.0, npm 11.7.0)

## Local Setup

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

*(Passwords are supplied via `EVAL_*` environment variables locally or in the submission form; never committed to the repository.)*

## End-to-End Tests

Start the API (`wms-api`) and UI (`npm start`), then run:

```bash
npm test
```

Latest recorded local run (Chromium, against live Django API + Vite dev server): **10 passed (49.5s; repeat run 10 passed in 50.8s)** — covering RBAC per role, dynamic Load/Unload + cleanup, ≤5s multi-session sync across two browser contexts, Shuttle & Auditor Dashboard rendering, Admin user CRUD, 409 conflict & A1 rejection, Auditor 403 enforcement, 401 auto-logout on token revocation, pallet Shift, and 375px mobile layout.

## Known Limitations

- Multi-session map sync uses 3-second polling rather than WebSockets.
- Hosted free-tier API instances (Render) may experience cold-start delays after inactivity.
