# WMS Design Document

## Interpretation of the Brief

The warehouse is modeled as a 5×5 grid (`A1`–`E5`) with `A1` reserved as a transient transfer point and the remaining 24 cells (`A2`–`E5`) acting as single-pallet storage locations. Operations complete immediately in the database without hardware simulation, while enforcing role-based access control on both the API and UI.

## Architecture & Data Relationships

- **Backend (`wms-api`)**: Django + Django REST Framework using `TokenAuthentication` (`Authorization: Token <key>`).
- **Frontend (`wms-ui`)**: React + TypeScript (Vite), Tailwind CSS, hand-built Tailwind UI components, and Recharts.
- **Core Models**:
  - `User` (`AbstractUser` + `role`: `admin` | `auditor` | `technician`).
  - `Pallet`: active stock (`pallet_number`, `barcode`, `item_name`, `quantity`, `location`, `loaded_at`). `pallet_number`, `barcode`, and `location` are each `unique=True`.
  - `StockMovement`: append-only audit log (`load` | `unload` | `shift`, `performed_by` with `on_delete=SET_NULL`).
  - `Shuttle`: DB-backed shuttle status (`identifier`, `status`, `battery_percentage`).
  - `DailyOccupancy`: past-day end-of-day snapshots (`date`, `occupied_count`, `capacity`).

## Key Workflows & Permissions

| Workflow | Allowed Roles | Backend Behaviour |
| --- | --- | --- |
| Warehouse Map (`GET /api/warehouse/`) | All | Returns 25 grid slots + shuttle summary. UI polls every 3s with `AbortController` and request-id guard. |
| Load (`POST /api/pallets/load/`) | Technician, Admin | Normalizes location (`b2` → `B2`), rejects `A1`, validates `1 <= quantity <= 100000`. Runs in `transaction.atomic()`, catches `IntegrityError` → `409 Conflict`, writes `StockMovement`. |
| Unload (`POST /api/pallets/unload/`) | Technician, Admin | Runs in `transaction.atomic()` with `select_for_update()`, records `StockMovement`, deletes active `Pallet` row. |
| Shift (`POST /api/pallets/shift/`) | Technician, Admin | Moves an active `Pallet` from one storage slot to another free storage slot inside `transaction.atomic()`, catching `IntegrityError` → `409 Conflict`, and records `shift` with `from_location` in `StockMovement`. |
| Shuttle (`GET /api/shuttle/`) | All | Read-only DB-backed shuttle card. |
| Auditor Dashboard (`GET /api/auditor/dashboard/`) | Auditor, Admin | Live counts, 7-day stacked series, active pallets, recent `StockMovement` log. |
| User Management (`/api/users/`) | Admin | Create, change role, reset password (deletes target `Token`), hard-delete user (blocks self-deletion and deleting/demoting last admin). |

## Historical Chart Definition

- **Past 6 days (`today - 6` through `today - 1`)**: Read from `DailyOccupancy` end-of-day snapshots. Missing days carry forward the most recent prior snapshot (or `0` if none exists). Load/unload operations never mutate `DailyOccupancy`.
- **Today**: Computed live from `Pallet.objects.count()`, with `free = 24 - occupied`.

## Validation & Failure-Handling Decisions

- **Atomic Load & Conflict Handling (`409`)**: `POST /api/pallets/load/` normalizes `location` (`strip().upper()`), rejects `A1` and out-of-range locations, enforces `1 <= quantity <= 100000`, and executes inside `transaction.atomic()`. Database `IntegrityError` on `location`, `pallet_number`, or `barcode` returns `409 Conflict` with an inline alert inside the Load dialog.
- **Atomic Unload (`404`)**: `POST /api/pallets/unload/` locks the active `Pallet` row with `select_for_update()`, records a `StockMovement` entry, and deletes the row. Unloading an empty slot returns `404 Not Found`.
- **Stale Dialog Prevention**: The Map page tracks `selectedLocation` rather than a static pallet snapshot, so if another session unloads a slot while the details modal is open, the modal closes cleanly on the next poll.
- **Session & Token Invalidation**: Logging out (`POST /api/auth/logout/`), changing a user's role, or resetting a user's password deletes their DRF `Token`, immediately invalidating active sessions (`401` triggers client logout).
- **Last-Admin & Self-Delete Guards**: Admins cannot delete their own account or delete/demote the last remaining `admin` user.

## Trade-offs & Deferred Work

- **Polling vs WebSockets**: 3-second polling (paused when `document.hidden`) satisfies the ≤5-second multi-session sync requirement with zero broker infrastructure; WebSockets/SSE can replace it if sub-second push is needed later.
- **Token Auth**: DRF `TokenAuthentication` is simple and stateless-friendly for evaluation, but tokens are stored in `localStorage` (XSS exposure), do not expire automatically, and are shared per user across concurrent sessions (logging out in one browser revokes the token for all sessions of that user). Login throttling is also deferred.
- **SQLite vs Postgres Concurrency**: `select_for_update()` is a no-op on SQLite (which serializes writes at the database level) and acquires row-level locks on PostgreSQL; unique constraints + `IntegrityError` → `409 Conflict` protect against concurrent duplicate loads or shifts on both engines.
- **User Role Changes**: Self-deletion and deleting/demoting the last admin are blocked. Role updates via `PATCH /api/users/<id>/` revoke the user's token but do not sync `is_staff`/`is_superuser` (access control is enforced via `User.role` in DRF permissions), and an admin can demote themselves if another admin exists.
- **Mobile**: Responsive grid, scrollable tables (`overflow-x-auto`), and wrapping navigation verified at `375×812` in Playwright; no native offline queue.
