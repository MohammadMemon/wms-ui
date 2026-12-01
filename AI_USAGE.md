# AI Usage & Verification

## Tools Used

- **Antigravity coding agent (Gemini 4 Hydrogen)** for scaffolding, implementing the Django API, React UI, Playwright E2E suite, and documentation according to `PLAN.md` and `Design_Round.md`.

## Tasks Supported

- Designing and implementing the 5-model Django schema (`User`, `Pallet`, `StockMovement`, `Shuttle`, `DailyOccupancy`), RBAC permissions, atomic Load/Unload endpoints, and idempotent `seed_demo` command.
- Building the React + TypeScript frontend (`wms-ui`) with Vite, Tailwind CSS, hand-built Tailwind UI components, Recharts 7-day stacked bar chart, and 3-second polling with `AbortController`.
- Writing Django `APITestCase` unit/integration tests and Playwright Chromium E2E tests.

## Verification & Corrections

- Verified backend migrations, `seed_demo` idempotency, and all 9 Django `APITestCase` tests (`python manage.py test warehouse`).
- Verified TypeScript type-checking and Vite production bundling (`npm run build`).
- Executed the Playwright Chromium E2E suite (`npm test`) against live local API and UI servers with `EVAL_*` environment variables.

## Remaining Uncertainty

- Cloud hosting provisioning (Neon Postgres, Render, Vercel/Netlify) and live hosted smoke-testing are performed by the author at deployment time.
