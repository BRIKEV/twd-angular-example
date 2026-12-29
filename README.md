# TWD + Angular: a mini tutorial

A small todo app built with [Angular 21](https://angular.dev/) and tested with [TWD (Test While Developing)](https://twd.dev/). Use it to see what TWD gives you, one step at a time.

![TWD sidebar next to an Angular todo app: a test goes through a form in three steps to plan a todo, and then the twelve tests run and turn green](docs/twd-sidebar.gif)

Those are real tests, clicking through the real app in the browser. No backend is running: TWD mocks every request.

| Step | What you get |
|---|---|
| [1. Watch tests in the browser](#1-watch-tests-in-the-browser) | A sidebar next to your app that runs tests while you code |
| [2. Read a test](#2-read-a-test) | Mock the API, use the page, check the result |
| [3. Run them headlessly](#3-run-them-headlessly) | The same tests in the terminal, ready for CI |
| [4. Contract testing](#4-contract-testing) | Mocks that cannot drift from your OpenAPI spec |
| [5. Code coverage](#5-code-coverage) | Which lines your tests never reach |
| [6. Video of a test](#6-video-of-a-test) | A clip for whoever reviews your pull request |
| [7. All of it in CI](#7-all-of-it-in-ci) | Two short GitHub Actions workflows |

## Start

```sh
npm install
npm start
```

Open <http://localhost:4200>. The TWD sidebar is on the left.

You don't need an API to run the tests. To use the app by hand, run `npm run serve:dev` instead: it also starts a JSON Server on port 3001.

## 1. Watch tests in the browser

In the sidebar:

- Press **Run All**, or the play button next to one test.
- Set **Speed** to 300 or 600 ms to follow each step.
- Click through the log of a test to see every query, event and assertion.

Now edit [`src/twd-tests/todoList.twd.test.ts`](src/twd-tests/todoList.twd.test.ts) and save. The page reloads with your change, ready to run again.

### Setup in Angular

The Angular CLI does not load Vite plugins, so the `twd()` plugin is not an option. Three small pieces replace it.

**Start TWD in [`src/main.ts`](src/main.ts)**, before the app. Tests are listed by hand, because there is no `import.meta.glob`. A test file that is not in the list never runs:

```ts
if (typeof TWD_ENABLED !== 'undefined' && TWD_ENABLED) {
  const { initTWD } = await import('twd-js/bundled');
  const tests = {
    './twd-tests/home.twd.test.ts': () => import('./twd-tests/home.twd.test'),
    './twd-tests/todoList.twd.test.ts': () => import('./twd-tests/todoList.twd.test'),
    './twd-tests/planTodo.twd.test.ts': () => import('./twd-tests/planTodo.twd.test'),
  };
  initTWD(tests, { search: true, pace: true });
}
```

**Define `TWD_ENABLED` in [`angular.json`](angular.json)**: `"false"` by default and `"true"` in the `development` configuration. It is a constant, so the production build removes the whole block. With `isDevMode()`, a function call, the build cannot do that and `dist/` gets five more scripts that nobody loads.

**Keep the mock service worker in `public/`**. Create it with this command, and run it again when you update `twd-js`:

```sh
npx twd-js init public
```

The `production` configuration leaves `mock-sw.js` out of the build.

More: [Angular setup](https://twd.dev/frameworks#angular).

## 2. Read a test

Most tests have three parts: mock, act and check. This is a shorter version of one in `todoList.twd.test.ts`:

```ts
it("should delete a todo", async () => {
  // 1. Mock the API, always before the visit
  await twd.mockRequest("getTodoList", {
    method: "GET",
    url: "/api/todos",
    response: todoListMock,
    status: 200,
  });
  await twd.mockRequest("deleteTodo", {
    method: "DELETE",
    url: "/api/todos/1",
    response: {},
    status: 200,
  });

  // 2. Use the page as a person would
  await twd.visit("/todos");
  await userEvent.click(await screenDom.findByRole("button", { name: "Delete Learn TWD" }));

  // 3. Check what happened
  await twd.waitForRequest("deleteTodo");
});
```

The queries come from [Testing Library](https://testing-library.com/docs/queries/about/), so they find elements by role, label or text.

There is no `TestBed`, no fixture and no `detectChanges()`: Angular renders as it does for a user. It updates the page a moment after a signal changes, so look for the result with `findBy*`, which waits, and not with `getBy*`.

`twd.visit("/todos")` navigates with the Angular router. Each visit creates the component again, even when the path is the same, so its signals and forms start clean in every test.

### Testing a reactive form

The **Plan** page is a longer example: a form in three steps, made with Angular reactive forms. Each step is a form group and has to be valid before you can continue.

![Angular form wizard recorded by TWD: the title, checklist, date, priority and reminder are filled in, and the review step creates the todo](docs/plan-wizard.gif)

The tests in [`planTodo.twd.test.ts`](src/twd-tests/planTodo.twd.test.ts) never touch the `FormGroup`. They fill the fields by their label and check the messages, so they also cover the template:

```ts
await twd.visit("/plan");
await userEvent.click(await screenDom.findByRole("button", { name: "Continue" }));

expect(await screenDom.findAllByText("This field is required.")).to.have.length(2);
twd.should(await screenDom.findByLabelText("Title"), "be.focused");
```

One of them found a bug while this page was being written. The API answers 409 when a title is taken, and the page went back to the first step and called `setErrors()` on the title. The message never appeared: `formControlName` validates the control again when the step is rendered, and that removes the error. A validator now checks the taken titles instead.

More: [writing tests](https://twd.dev/writing-tests) and [API mocking](https://twd.dev/api-mocking).

## 3. Run them headlessly

```sh
npm run test:ci
```

[`twd-cli`](https://twd.dev/ci-execution) starts the dev server, runs the tests in headless Chrome and stops the server. It writes a report to `.twd/report/index.html`.

Some useful options:

```sh
# Only the tests whose name matches
npx twd-cli run --test "create a todo"

# Look for flaky tests: slow down the CPU and repeat
npx twd-cli run --cpu-throttle 6 --repeat 5
```

Lint the tests in seconds, without a browser:

```sh
npm run lint:twd
```

## 4. Contract testing

A mock can be wrong and the test still passes. To avoid that, `twd-cli` checks every mock against [`contracts/todos-3.0.json`](contracts/todos-3.0.json), the OpenAPI spec of the API.

Try it. In [`src/twd-tests/mocks/todoList.json`](src/twd-tests/mocks/todoList.json), add a field to the first todo that the API does not have:

```diff
  "id": "1",
+ "rocket": true,
  "title": "Learn TWD",
```

Run `npm run test:ci` again. The tests still pass, but the run now fails:

```
MOCK ✗ GET /todos (200) — mock "getTodoList" — in "Todo List Page > should display the todo list"
  → response[0].rocket: unexpected property "rocket"
```

The setup is in [`twd.config.json`](twd.config.json):

```json
"contracts": [
  {
    "source": "./contracts/todos-3.0.json",
    "baseUrl": "/api",
    "mode": "error",
    "strict": true
  }
]
```

You will also see warnings (⚠) for responses the spec does not describe, here the 500 errors that some tests simulate. They don't fail the run.

More: [contract testing](https://twd.dev/contract-testing).

## 5. Code coverage

`npm run test:ci` also collects coverage. Print it, or open it as a page:

```sh
npm run collect:coverage:text
npm run collect:coverage:html   # then open coverage/index.html
```

If `npm start` is still running, stop it first. `twd-cli` would use that server, which has no coverage turned on.

`ng serve` has no option to measure coverage, so this repo adds one. [`tools/coverage-dev-server`](tools/coverage-dev-server/index.js) is a small Angular CLI builder: it runs the normal dev server and passes the compiled app through Istanbul. `npm run start:ci` uses it and `npm start` does not. It relies on `executeDevServerBuilder`, which Angular marks as experimental, so check it when you update to a new major.

Look at the uncovered lines rather than the total. In `todos.component.ts` they show an error case with no test yet, a delete that fails: a good first one to write yourself.

More: [coverage](https://twd.dev/coverage).

## 6. Video of a test

```sh
npx twd-cli run --record --test "create a todo"
```

This needs [ffmpeg](https://ffmpeg.org/) 8 or later. You get one clip per test in `.twd/report/recordings/`, without the sidebar.

In a pull request, add the `record` label. The recording workflow then records the tests the branch added and comments a link to the videos. See it in [#3](https://github.com/BRIKEV/twd-angular-example/pull/3).

The size and speed of the clips are under `record` in `twd.config.json`.

More: [recording](https://twd.dev/recording).

## 7. All of it in CI

| Workflow | When it runs | What it does |
|---|---|---|
| [`ci.yml`](.github/workflows/ci.yml) | Pushes and pull requests to `main` | Lints and runs the tests, comments the contract report on the pull request and prints the coverage |
| [`twd-record.yml`](.github/workflows/twd-record.yml) | A pull request gets the `record` label | Records the tests the branch added and comments a link to the videos |

## Project structure

```
contracts/               # OpenAPI spec the mocks are checked against
public/mock-sw.js        # TWD service worker, only used in development
src/
├── api/                 # API client
├── app/                 # Routes, navigation, Home, Todos, Plan and Not found pages
├── main.ts              # Starts TWD in development, then the app
├── styles.css           # Tailwind theme
└── twd-tests/           # TWD tests and their mocks
tools/                   # Dev server with code coverage
twd.config.json          # twd-cli: dev server, contracts, coverage and recording
```

## Other commands

| Command | What it does |
|---|---|
| `npm run build` | Type-checks and builds for production, without TWD or its service worker |
| `npm test` | Runs the unit tests (`*.spec.ts`) with Vitest |
| `npm run serve` | Starts only the JSON Server |

`ng test` also picks up files ending in `.test.ts`, TWD tests included. The `include` option of the `test` target in `angular.json` limits it to `*.spec.ts`.

## Learn more

- [TWD documentation](https://twd.dev/)
- [Angular documentation](https://angular.dev/)
- The same idea in other frameworks: [VanJS](https://github.com/BRIKEV/twd-vanjs-example), [Vue](https://github.com/BRIKEV/twd-vue-example), [Solid](https://github.com/BRIKEV/twd-solid-example) and [Gea](https://github.com/BRIKEV/twd-gea-example)
