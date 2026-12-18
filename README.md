# Lightlock

Logic puzzle in a dark temple: place one seal in every zone so that the torchlight reaches every tile. Built for CrazyGames (HTML5, TypeScript + Vite, no backend).

## Run

```bash
nvm use            # Node 22 (see .nvmrc)
npm ci
npm run dev        # local adapter: http://localhost:5173
```

Local adapter switches: `?ads=1` simulates rewarded and midgame ads, `?ads=fail` simulates failing ads, `?locale=cs`, `?device=mobile|desktop`.

## Build

- `npm run build` – typecheck + local build in `dist/`.
- `npm run build:crazygames` – CrazyGames Basic Launch build (SDK, no ads) in `dist/crazygames/`, relative paths.
- `npm run build:crazygames:full` – the same with rewarded and midgame ads, for Full Launch.
- `npm run build:preview` – static preview in `preview-dist/` (open via any static server).
- `npm run levels` – regenerate `src/content/levels.json` from the campaign recipe (deterministic).

## Test

- `npm run lint`, `npm run typecheck`, `npm test` (node:test unit tests, including uniqueness of every shipped level and 45 daily puzzles).
- `npm run test:e2e` – Playwright, desktop 1366×768 and phone 390×844. Env: `E2E_PORT` (default 4401), `PW_CHROMIUM_PATH` to use a locally installed Chromium.
