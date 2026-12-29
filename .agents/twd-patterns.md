# TWD Project Patterns

## Project Configuration

- **Framework**: Angular 21 (Angular CLI, `@angular/build`, non-Vite)
- **Base path**: /
- **Dev server port**: 4200
- **App URL**: http://localhost:4200
- **Dev command**: npm run serve:dev (`npm start` for the app alone: the tests need no API)
- **Default branch**: main
- **Entry point**: src/main.ts (manual `initTWD` block behind the `TWD_ENABLED` define)
- **Public folder**: public (`mock-sw.js` lives here: run `npx twd-js init public` after upgrading `twd-js`)
- **Type-check command**: npx tsc --noEmit -p tsconfig.app.json
- **Test lint**: npm run lint:twd
- **Closing run**: full suite

New test files must be registered in the `tests` map in `src/main.ts`: there is no
Vite glob, so a `*.twd.test.ts` file that is not listed there never runs.

### Runner Commands

twd-cli drives its own headless browser and starts the app with `npm run start:ci -- --port 4200` (`webServer` in `twd.config.json`), the dev server with code coverage on. A dev server that is already up is used and left running. No API is needed: the tests mock every request.

```bash
# Run all tests
npm run test:ci

# Run specific tests by name (matches "suite > test", case-insensitive; repeatable)
npx twd-cli run --test "should display the todo list"
npx twd-cli run --test "should create" --test "should delete"

# Only the tests this branch added or changed
npx twd-cli run --changed-since origin/main

# Record a run to video (one clip per matched test, needs ffmpeg)
npx twd-cli run --record --test "should display the todo list"

# Look for flaky tests
npx twd-cli run --cpu-throttle 6 --repeat 5
```

Every run writes `.twd/report/`: `run.json` (the result), `summary.md` and `index.html`. The folder is replaced on each run.

## Standard Imports

```typescript
import { twd, userEvent, screenDom, expect } from "twd-js";
import { describe, it, beforeEach, afterEach } from "twd-js/runner";
```

## Visit Paths

```typescript
await twd.visit("/");
await twd.visit("/todos");
await twd.visit("/plan");
```

## Standard beforeEach / afterEach

```typescript
beforeEach(() => {
  twd.clearRequestMockRules();
});
```

The app has no store: each page keeps its state in signals of its component. `twd.visit()` always creates the component again, even when the path is the same, so there is nothing else to reset.

The todos page loads the list again after a create or a delete. Mock `GET /api/todos` with the new list before the click, and check the result with `findBy*` or `twd.waitFor`, never `getAllBy*`.

The plan page is a reactive form in three steps. Fill the fields by label, move with the "Continue" button and wait for the heading of the next step before using its fields. Its date must not be in the past: use one far in the future.

## API Service Types

Service/API types are located in: `src/api`

Read files in this folder to understand endpoint URLs and response shapes when writing mock data.
The axios client points at `http://localhost:3001/api` (json-server, `npm run serve`).

## Contract Validation

`twd.config.json` validates mocks under `/api` against `contracts/todos-3.0.json` in strict `error` mode: a mock response that does not match the spec fails the run. The statuses are those of json-server: 201 for a create, 200 with `{}` for a delete. `data/unique-titles.js` adds the 409 for a repeated title.

## CSS

Tailwind CSS 4. The theme and the shared classes (`btn`, `panel`, `field`, `alert`) are in `src/styles.css`.
