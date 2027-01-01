# ADR 0001: Application stack and rendering

## Status

Accepted. [ADR 0005](0005-github-pages.md) retires Sites hosting as of 2027-01-01.

## Decision

Use TypeScript, React and Next-compatible app routing through `vinext`. Keep scientific transforms in framework-independent modules under `lib/`. React components render and orchestrate those modules. Run model, accessibility contract and rendered HTML tests with Node’s built-in runner (`node --test`).

## Rationale

- The application needs low-latency client interaction and Web Audio access.
- Prerendering keeps the learning surface readable before hydration.
- Pure TypeScript model modules can be tested against analytic signal fixtures.
- vinext supports both the local Worker-compatible build and the static export for GitHub Pages.

## Consequences

- Browser-only APIs require explicit client boundaries.
- Every browser capability needs a visible failure state.
- Check framework upgrades with `pnpm verify` for the build and tests, and `pnpm build:pages` for the static export.
