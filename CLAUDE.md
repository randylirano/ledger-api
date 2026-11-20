# CLAUDE.md

Read docs/SPEC.md fully before writing code. The acceptance criteria in it are the definition of done. Run `bun run verify` after every task and never mark a task complete with it failing. Do not substitute an ORM, change the schema, or weaken a test's parameters without asking.

## Repo conventions

- **Package manager: bun** (not pnpm, despite the spec). Runtime: Node 24 LTS (`nvm use`). Scripts run under Node via `bun run <script>`.
- `bun run verify` = lint (eslint + `tsc --noEmit`) + `test` + `test:race`. Docker must be running: tests use Testcontainers (`postgres:17-alpine`), one container per Jest run, started in `test/helpers/global-setup.ts`, which also applies migrations.
- `process.env` is read only in `src/config/env.ts` (Zod). Add new vars there and to `.env.example`.
- DB access: inject the pool with `@InjectPool()` from `src/db/pool.ts`; hand-written SQL in `<feature>.repository.ts`. `src/db/tx.ts` (`withTransaction`) is build-plan step 4.
- node-postgres returns `bigint` columns as strings: convert at the repository edge, never through `Number` for money.
- Migrations: SQL files in `src/migrations`, created with `bun run migrate:create <name>`.
- Integration tests boot the real app with `createTestApp()` from `test/helpers/app.ts`.
