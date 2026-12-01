# AI Usage & Verification

## Tools Used

- **Antigravity coding agent** for scaffolding, implementing the Django API, React UI, Playwright E2E suite, and documentation.

## Tasks Supported

- Designing and implementing the 5-model Django schema (`User`, `Pallet`, `StockMovement`, `Shuttle`, `DailyOccupancy`), RBAC permissions, atomic Load/Unload endpoints, and idempotent `seed_demo` command.
- Building the React + TypeScript frontend (`wms-ui`) with Vite, Tailwind CSS, hand-built Tailwind UI components, Recharts 7-day stacked bar chart, and 3-second polling with `AbortController`.
- Writing Django `APITestCase` unit/integration tests and Playwright Chromium E2E tests.

## Verification & Corrections

- Verified backend migrations (`python manage.py makemigrations --check --dry-run` — no changes), `seed_demo` idempotency (with and without `EVAL_*` variables on a fresh SQLite DB), and all 9 Django `APITestCase` tests (`python manage.py test warehouse`).
- Verified TypeScript type-checking and Vite production bundling (`npm run build`).
- Executed the Playwright Chromium E2E suite (`npm test`) twice consecutively against freshly seeded local API and UI servers using `EVAL_*` environment variables (`10 passed` in both runs).
- Conducted a pre-deployment audit against `Design_Round.md` and updated `README.md`, `DESIGN.md`, and `AI_USAGE.md` with the live hosted URLs, repository links, and honest security/concurrency limitations.

## Remaining Uncertainty

- Live hosted endpoints ([wms-ui-steel.vercel.app](https://wms-ui-steel.vercel.app/) and [wms-api-as9o.onrender.com](https://wms-api-as9o.onrender.com)) are deployed on free-tier Vercel + Render + Neon Postgres; an UptimeRobot monitor pings `/health/` every 5 minutes to prevent Render idle sleep, though cold-start latency (~30–50s) can still occur after a restart.
