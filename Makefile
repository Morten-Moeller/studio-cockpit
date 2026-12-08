# Quality gates. The target names are the contract with CI (harness/quality-gates.md).
# Fill test, typecheck and lint. sast, deps, drift, check, setup and help come from harness/gates.mk.
# e2e is optional: it runs locally, and in CI with e2e_in_ci: true in harness/config.yml.
# precommit is optional: .githooks/pre-commit runs it on every commit when this file defines it.

include harness/gates.mk

.PHONY: test typecheck lint e2e dev format contracts

test: ## Unit and integration tests (Vitest in every package)
	@pnpm --silent test

typecheck: ## Static type check (tsc in every package) and the production build
	@pnpm --silent typecheck

lint: ## ESLint, Prettier and the check of the message keys
	@pnpm --silent lint

e2e: ## End-to-end tests against the production build on a free port (project-rules/testing.md)
	@pnpm --silent e2e

dev: ## Start the application with the Vite dev server
	@pnpm --silent dev

format: ## Format every file with Prettier
	@pnpm --silent format

contracts: ## Generate contracts/api/openapi.yaml from the Zod schemas in packages/schema (ADR 0002)
	@node scripts/generate-openapi.ts
