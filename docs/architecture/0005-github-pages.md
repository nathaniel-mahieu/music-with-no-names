# ADR 0005: GitHub Pages is the only host

## Status

Accepted on 2027-01-01. Sites hosting is retired. This supersedes the hosting assumption in [ADR 0001](0001-stack-and-rendering.md).

## Decision

Publish the [lab](https://nathaniel-mahieu.github.io/music-with-no-names/), [phone view](https://nathaniel-mahieu.github.io/music-with-no-names/sound-finder/) and [tablet kiosk](https://nathaniel-mahieu.github.io/music-with-no-names/sound-finder/kiosk/) together on GitHub Pages.

## Rationale

The app runs in the browser and keeps practice data on the device. One static export serves all three entry points under `/music-with-no-names/`. The kiosk caches its assets from that same origin for offline use.

## Consequences

- The [Pages workflow](../../.github/workflows/deploy-pages.yml) runs `pnpm build:pages` and deploys only `dist/client`. The [export script](../../scripts/prepare-github-pages.mjs) rewrites asset paths and prepares the kiosk service worker.
- At the time of this decision, pushes to `codex/ratio-lab-v0-1` trigger publication, including documentation changes. Moving the trigger to `main` is a separate step after the default branch changes.
- [`.openai/hosting.json`](../../.openai/hosting.json) remains as retired Sites metadata because [`vite.config.ts`](../../vite.config.ts) still reads its `d1` and `r2` fields. The [build plugin](../../build/sites-vite-plugin.ts) copies it to `dist/.openai`, outside the published directory.

## Notes

- 2027-01-01 (STU-186): the default branch is now `main`, and pushes to `main` trigger publication. GitHub reads the workflow from the pushed branch, and `codex/ratio-lab-v0-1` still has the old trigger, so a push there would still publish until that branch is deleted. Do not push to it.
