# Ledger API

[![CI](https://github.com/randylirano/ledger-api/actions/workflows/ci.yml/badge.svg)](https://github.com/randylirano/ledger-api/actions/workflows/ci.yml)

A double-entry ledger API (NestJS, PostgreSQL) that enforces balance invariants under concurrent transfers and is property-tested against overdraft and deadlock races.

> Work in progress.

## Quick start

Requires Node 24 (`nvm use`), [bun](https://bun.sh), and Docker.

```bash
bun install
cp .env.example .env
bun run db:up        # Postgres 17 on :5432
bun run migrate
bun run dev          # http://localhost:3000/healthz, docs at /docs
```

Whole stack in one command: `docker compose up --build`.

## Scripts

| Script                                                                         | What it does                                                      |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| `bun run dev`                                                                  | Watch mode                                                        |
| `bun run migrate` / `migrate:down` / `migrate:create <name>` / `migrate:cycle` | node-pg-migrate (SQL migrations in `src/migrations`)              |
| `bun run test`                                                                 | Unit + integration tests against a real Postgres (Testcontainers) |
| `bun run test:race`                                                            | Concurrency/property tests                                        |
| `bun run lint`                                                                 | ESLint + type check                                               |
| `bun run verify`                                                               | lint + test + test:race: the gate for every change                |

## Design decisions

_TODO: minor units, no ORM, isolation level, lock ordering, idempotency semantics._

## Benchmarks

_TODO: see [bench/results.md](bench/results.md)._

## Out of scope

Currency conversion, auth beyond one static API key, any UI other than the demo page.
