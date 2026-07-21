# rex

Base project to clone for every new project. AdonisJS 7 API backend + PostgreSQL,
with the boring stuff (auth, RBAC, transactions, background jobs) already wired
up so a new project starts from a working foundation instead of scaffolding.

A SvelteKit frontend (`frontend/`) is included too, wired to the backend via
generated types (Tuyau) - see `frontend/src/lib` for its conventions
(services, `.svelte.ts` state files, common components).

Backend and frontend live in one pnpm workspace, orchestrated by Turborepo -
one `pnpm install` and one `pnpm dev` is all you need.

## Stack

- **Backend**: AdonisJS 7 (`backend/`), TypeScript, VineJS validators
- **Frontend**: SvelteKit / Svelte 5 (`frontend/`), Tailwind v4, Paraglide i18n
- **Database**: PostgreSQL, Lucid ORM
- **Jobs**: `@adonisjs/queue` (database-backed by default, see [Background jobs](#background-jobs))
- **Tests**: Japa, functional tests run against the real DB inside a rolled-back transaction
- **Monorepo**: pnpm workspaces + Turborepo (`turbo.json`)

## Setup

Requires Node 22+, [pnpm](https://pnpm.io/installation), and a running PostgreSQL instance.

```bash
pnpm install
cp backend/.env.example backend/.env
(cd backend && node ace generate:key)   # writes APP_KEY into backend/.env
```

Fill in `backend/.env`: `DB_*` (must point at an existing database),
`QUEUE_DRIVER` (`database` unless you've set up Redis), `ADMIN_EMAIL`/
`ADMIN_PASSWORD` (the seeded superuser's login). Copy `frontend/.env.example`
to `frontend/.env` too if `PUBLIC_API_URL` needs to change.

```bash
pnpm dev
```

That's the only command you need. Turborepo runs the backend's `db:setup`
task first (migrations, then seeders), then starts the API server, the queue
worker, and the frontend dev server in parallel - API on
`http://localhost:3333`, frontend on `http://localhost:5173`.

Log in with `ADMIN_EMAIL`/`ADMIN_PASSWORD` via `POST /api/v1/auth/login` (or
through the frontend's login page) to get a bearer token - the seeded user
has every permission.

**After adding a new controller and wiring it into `start/routes.ts`**, run
`pnpm --filter backend test` or `pnpm dev` at least once before running
`node ace migration:run` or other one-off ace commands directly. The
generated controller registry (`.adonisjs/server/controllers.ts`, used by
`#generated/controllers` in routes) only regenerates on commands that fully
boot the app (`test`, `serve`) - other ace commands can crash on a route
referencing a controller the registry doesn't know about yet.

### Other commands

Turborepo fans these out to whichever workspace package defines them:

```bash
pnpm build       # production build, both packages
pnpm lint        # eslint + prettier --check, both packages
pnpm check       # svelte-check (frontend) + tsc --noEmit (backend)
pnpm test        # backend Japa tests
```

Scope any command to one package with `--filter`, e.g. `pnpm --filter backend
db:setup` to just (re)run migrations + seeders, or run ace commands directly
with `pnpm --filter backend exec node ace <command>`.

### Tests

```bash
pnpm --filter backend test
```

Every test runs inside its own DB transaction (`tests/bootstrap.ts`, via
`testUtils.db().withGlobalTransaction()`), rolled back after the test. This
runs against your normal dev database - no separate test DB, and nothing a
test writes is ever left behind. It composes correctly with the app's own
per-request transaction (nested via savepoint), so functional tests that hit
real HTTP routes work exactly like production requests.

## Architecture

```
Request → Controller → Manager → Model
                     ↳ Transformer (response shape)
                     ↳ Validator (input shape)
```

**Controllers hold no business logic.** They validate nothing themselves,
touch no models directly - they instantiate a manager, call one of its
methods, and serialize the result. See `app/controllers/roles_controller.ts`
for the reference shape (all 5 CRUD methods, ~30 lines total).

**Managers** (`app/managers/`) extend `BaseManager<Model, CreateValidator,
UpdateValidator>` (`app/managers/base_manager.ts`), which gives every manager
`create`, `get`, `update`, `delete`, `list` for free:

```ts
export default class RoleManager extends BaseManager<
  typeof Role,
  typeof createRoleValidator,
  typeof updateRoleValidator
> {
  protected model = Role
  protected createValidator = createRoleValidator
  protected updateValidator = updateRoleValidator
}
```

Add manager-specific logic (extra methods, scoped queries) directly on the
subclass - see `UserManager.signup`/`.login`/`.logout` for an example of a
manager method that isn't part of the generic CRUD shape.

**Models** (`app/models/`) declare two field arrays as the single source of
truth for what a client can write vs. read - never repeat a key list
elsewhere:

```ts
export const ROLE_CREATE_FIELDS = ['name', 'slug'] as const
export const ROLE_READ_FIELDS = ['id', 'name', 'slug', 'createdAt', 'updatedAt'] as const

export type RoleCreateInput = Pick<Role, (typeof ROLE_CREATE_FIELDS)[number]>
export type RoleRead = Pick<Role, (typeof ROLE_READ_FIELDS)[number]>
```

**Transformers** (`app/transformers/`) extend `BaseTransformer<Model>` and
pick from the model's own `*_READ_FIELDS` array - never hardcode the key list
in the transformer itself.

**Validators** (`app/validators/`) are plain VineJS, one file per entity.

## Auth & permissions

Token-based only (`@adonisjs/auth` access tokens guard) - no session/cookie
auth, since this is a pure JSON API for SPA/mobile clients. Gate a route with
`middleware.auth()` for "must be logged in", and add
`middleware.permission({ permissions: ['slug.here'] })` for "must hold this
permission":

```ts
router
  .group(() => {
    router.get('/', [controllers.Roles, 'index'])
    // ...
  })
  .prefix('roles')
  .use([middleware.auth(), middleware.permission({ permissions: ['roles.manage'] })])
```

RBAC is many-to-many: a `User` has `roles`, a `Role` has `permissions`.
`user.hasPermission('slug')` / `user.hasRole('slug')` are available on any
`User` instance. `database/seeders/role_permission_seeder.ts` is the source
of truth for which permissions exist - add new ones there.

## Transactions

Every HTTP request is wrapped in a single DB transaction automatically
(`app/middleware/transaction_middleware.ts`, first in the router middleware
stack) - committed on success, rolled back on any error or a `>=400`
response. `BaseManager` picks it up transparently via
`app/services/transaction_service.ts`; you never pass a transaction around by
hand. Outside a request (seeders, ace commands, scripts) a manager call
throws unless you wrap it yourself with
`transactionService.runWithTrx(await db.transaction(), callback)`.

## Background jobs

`@adonisjs/queue`, `database` driver by default (no Redis required to start).
Jobs extend `BaseJob` (`app/jobs/base_job.ts`), not `Job` directly - it
tracks every run in the `job_runs` table (status, attempt count, payload,
timing, error) automatically, so a job's own code only ever implements
`perform()`:

```ts
export default class SendWelcomeEmail extends BaseJob<Payload> {
  async perform() {
    // business logic only - no bookkeeping
  }
}
```

`node ace make:job` scaffolds a job extending `Job` directly - change that to
`BaseJob` and rename `execute()` to `perform()`.

`pnpm dev` already runs the worker alongside the API server and frontend
(`backend`'s `worker` script, `node ace queue:work`) - no separate process to
start by hand. `app/jobs/ping_job.ts` is a minimal reference example.

## Directory layout

```
backend/app/
  controllers/   thin HTTP handlers, one per resource
  managers/      business logic, extend BaseManager
  models/        Lucid models + CREATE/READ field arrays
  transformers/  response serialization, extend BaseTransformer
  validators/    VineJS input validation
  middleware/
  jobs/          extend BaseJob
  services/      cross-cutting singletons (transaction_service, ...)
backend/database/
  migrations/
  seeders/
```
