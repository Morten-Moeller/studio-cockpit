# studio-cockpit

A cockpit for freelance photographers: orders, a briefing form, a dashboard and photo upload. It
is a tech demo of frontend work that runs on phone, tablet, desktop and wide screens. There is no
server backend: the application sends HTTP requests to an API that MSW answers in the browser,
and the data is in the IndexedDB of the browser. No data leaves the browser. The plan is in
`docs/roadmap.md`.

## Setup

Requirements: Node.js 26 (`.nvmrc`) and pnpm 12.

```bash
git clone git@github.com:Morten-Moeller/studio-cockpit.git
cd studio-cockpit
pnpm install
make dev
```

`make dev` starts the application on `http://localhost:5173`. No database and no account are
needed.

| I want to | Do |
|---|---|
| start the application | `make dev` |
| run every quality gate | `make check` |
| run the end-to-end tests | `pnpm --filter @studio-cockpit/web exec playwright install chromium` once, then `make e2e` |
| format the code | `make format` |
| list every target | `make help` |

## Working in this repository

This repository uses the AI Development Harness. Start with `AGENTS.md` and `harness/README.md`.

| I want to | Do |
|---|---|
| propose a change | `/spec <topic>` in Claude Code, then a person approves the spec |
| implement an approved spec | `/implement <spec-id>` |
| record a decision | `/adr <title>` |
| check a pull request | `/review <PR>`, `/verify <PR>` |

## Structure

```text
apps/web/           the application: React, React Router, TanStack Query
packages/schema/    Zod schemas, the contract between application and mock API
packages/mock-api/  MSW handlers and IndexedDB access
scripts/            checks and tools for the gates
docs/               roadmap, domain, specs, ADRs, architecture
contracts/          API, event and schema contracts
project-rules/      stack rules for frontend, backend, testing
harness/            workflow, policies, quality gates (harness-owned)
```

Harness version: see `HARNESS_VERSION`. Update with `harness/scripts/update.sh`.
