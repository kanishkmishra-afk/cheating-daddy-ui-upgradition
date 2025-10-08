<!-- Copilot instructions for working on the "cheating-daddy" Electron app -->
# Guidance for AI coding agents

These instructions contain concise, actionable guidance to help AI coding agents be productive in this repository.

1) Big-picture architecture (quick)
- This is an Electron app. Entry point: `src/index.js` (see `package.json` `main`).
- UI and app components live under `src/components/` and views under `src/components/views/`.
- App logic, utilities and platform integrations sit in `src/` (e.g. `audioUtils.js`, `preload.js`, `utils/*`).
- Tests run with Vitest and the test entry glob is `src/__tests__/**/*.test.js` (see `vitest.config.js`). The Electron API is mocked via `src/__mocks__/electron.js`.

2) Developer workflows & commands (explicit)
- Install deps: `npm install`.
- Start app in development (Electron Forge): `npm start` (runs `electron-forge start`).
- Package / make: `npm run package` / `npm run make` / `npm run publish` (uses Electron Forge makers).
- Tests: `npm test` runs `vitest run` (watch mode not configured). Vitest uses `node` environment and aliases `electron` to `src/__mocks__/electron.js`.

3) Project-specific conventions and patterns
- JavaScript, not TypeScript: many files are plain JS; comments in `AGENTS.md` mention migrating to TypeScript — do not add TS-only patterns unless converting files consistently.
- Prettier rules in `.prettierrc`: four‑space indent, single quotes, print width 150. Run `npx prettier --write .` before edits.
- No linting configured; `npm run lint` is a no-op.
- IPC & context isolation: follow existing pattern in `preload.js` and other modules — validate data crossing renderer<->main boundaries.
- Audio processing helpers are centralized in `src/audioUtils.js`; prefer adding tests that exercise audio logic via the existing mocks.

4) Tests and mocks — how to add safe changes
- Tests use Node environment; they import modules directly from `src/`.
- When a test needs Electron APIs, rely on `src/__mocks__/electron.js` (Vitest `resolve.alias` mapping in `vitest.config.js`).
- Keep tests fast and deterministic: avoid spawning real Electron processes in unit tests — use the mocks or small integration helpers.

5) Files and locations to reference for examples
- App startup and platform wiring: `src/index.js`, `preload.js`, `src/window.js`.
- UI components and views: `src/components/app/CheatingDaddyApp.js`, `src/components/views/*.js`.
- Audio capture and processing: `src/audioUtils.js` and `src/assets/SystemAudioDump` (macOS helper reference).
- Test examples: `src/__tests__/audioUtils.test.js`, `src/__tests__/audioUtils.e2e.test.js`.
- Mock electron: `src/__mocks__/electron.js` and Vitest config `vitest.config.js`.

6) Integration points & external dependencies
- Google Gemini client: `@google/genai` is a direct dependency; look at `src/utils/gemini.js` for usage patterns and credential handling.
- Electron Forge for packaging/build: uses makers configured via devDependencies in `package.json` and `forge.config.js` at repo root.
- System audio helpers are referenced but platform-specific (macOS helper under `src/assets/SystemAudioDump`).

7) Safety and privacy notes (from `AGENTS.md` and README)
- The app captures screen and audio. Be conservative when changing storage or data-transmission code. Preserve privacy-by-design comments in `AGENTS.md`.

8) Typical editing tasks and examples (explicit)
- Add a new UI view: create `src/components/views/NewView.js`, export from `src/components/index.js`, and add routing in `src/components/app/CheatingDaddyApp.js`.
- Add a unit test for `audioUtils`: add `src/__tests__/audioUtils.new.test.js` and import the functions; use the `electron` mock when needed.
- Change a build script: edit `package.json` scripts and update `forge.config.js` if packaging behavior must change.

9) When to ask the human maintainer
- If work requires adding new native modules, signing/entitlements (`entitlements.plist` exists), or CI packaging changes, ask for permission before proceeding.

10) Where to look for design intent
- `AGENTS.md` contains project goals, migration notes to TypeScript/React, and audio/LLM plans. Use it as the canonical source for architectural decisions.

If anything in these instructions is unclear or you'd like more examples (tests, UI component template, or packaging notes), say which area and I'll expand the file.
